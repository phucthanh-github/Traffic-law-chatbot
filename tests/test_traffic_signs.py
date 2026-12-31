import io
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from api import app
from ai_service.signs.routes import MAX_BYTES, SIGN_NAMES, load_model


def sign_image(centers=(), fmt="JPEG"):
    image = Image.new("RGB", (640, 480), "skyblue")
    draw = ImageDraw.Draw(image)
    for x in centers:
        draw.rectangle((x - 8, 220, x + 8, 480), "white")
        draw.ellipse((x - 55, 165, x + 55, 275), "#d8121a", "white", 4)
        draw.rectangle((x - 40, 211, x + 40, 229), "white")
    data = io.BytesIO()
    image.save(data, fmt)
    return data.getvalue()


class TrafficSignTests(unittest.TestCase):
    client = TestClient(app)

    def upload(self, data, mime="image/jpeg"):
        return self.client.post("/chat/signs", content=data, headers={"Content-Type": mime})

    def test_invalid_files(self):
        self.assertEqual(self.upload(b"bad").status_code, 400)
        self.assertEqual(self.upload(b"bad", "text/plain").status_code, 415)
        self.assertEqual(self.upload(sign_image(), "image/png").status_code, 400)
        self.assertEqual(self.upload(bytes(MAX_BYTES + 1)).status_code, 413)
        with patch("ai_service.signs.routes.MAX_PIXELS", 100):
            self.assertEqual(self.upload(sign_image()).status_code, 413)

    @patch("ai_service.signs.routes.load_model", side_effect=FileNotFoundError)
    def test_missing_weights(self, _model):
        with self.assertLogs(level="ERROR"):
            self.assertEqual(self.upload(sign_image()).status_code, 503)

    def test_model_labels(self):
        self.assertEqual(set(load_model().names.values()), SIGN_NAMES.keys() | {"P-245a"})

    def test_blank_image(self):
        self.assertEqual(self.upload(sign_image(fmt="WEBP"), "image/webp").json(), {"detections": []})

    def test_no_entry(self):
        result = self.upload(sign_image([320]))
        self.assertEqual(result.status_code, 200)
        sign = result.json()["detections"][0]
        self.assertEqual(sign["label"], "P-102")
        self.assertEqual(sign["name"], "Cấm đi ngược chiều")
        self.assertGreaterEqual(sign["confidence"], 0.5)
        x1, y1, x2, y2 = sign["box"]
        self.assertTrue(0 <= x1 < 0.5 < x2 <= 1)
        self.assertTrue(0 <= y1 < 0.46 < y2 <= 1)

    def test_multiple_signs(self):
        result = self.upload(sign_image([160, 480], "PNG"), "image/png")
        self.assertEqual([s["label"] for s in result.json()["detections"]], ["P-102", "P-102"])
