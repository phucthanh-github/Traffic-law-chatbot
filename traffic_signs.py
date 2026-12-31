"""Local YOLO26 inference for the traffic sign chat attachment."""

import logging
import os
import shutil
import tarfile
from functools import lru_cache
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Lock

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from PIL import Image, ImageOps
from PIL.Image import open as open_image

router = APIRouter()
MODEL_DIR = Path(__file__).resolve().parent / "yolov26-traffic-sign"
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 16_000_000
FORMATS = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}
CONFIDENCE = 0.5
_inference_lock = Lock()

# Keys are dataset labels, not necessarily official sign numbers.
# Vietnamese descriptions based on QCVN 41:2024/BGTVT, appendices B–F.
SIGN_NAMES = {
    "DP-135": "Hết tất cả các lệnh cấm",
    "P-102": "Cấm đi ngược chiều",
    "P-103a": "Cấm ô tô",
    "P-103b": "Cấm ô tô rẽ phải",
    "P-103c": "Cấm ô tô rẽ trái",
    "P-104": "Cấm xe mô tô",
    "P-106a": "Cấm ô tô tải",
    "P-106b": "Cấm ô tô tải có khối lượng chuyên chở vượt mức ghi trên biển",
    "P-107a": "Cấm ô tô khách",
    "P-112": "Cấm người đi bộ",
    "P-115": "Giới hạn tổng trọng lượng xe",
    "P-117": "Giới hạn chiều cao xe",
    "P-123a": "Cấm rẽ trái",
    "P-123b": "Cấm rẽ phải",
    "P-124a": "Cấm quay đầu xe",
    "P-124b": "Cấm ô tô quay đầu",
    "P-124c": "Cấm rẽ trái và quay đầu xe",
    "P-127": "Tốc độ tối đa cho phép",
    "P-128": "Cấm vượt",
    "P-130": "Cấm dừng và đỗ xe",
    "P-131a": "Cấm đỗ xe",
    "P-137": "Cấm rẽ cả trái lẫn phải",
    # P-245a and W-245a are separate classes. No verified meaning for P-245a.
    "R-301c": "Bắt buộc rẽ trái",
    "R-301d": "Bắt buộc rẽ phải",
    "R-301e": "Bắt buộc rẽ trái",
    "R-302a": "Đi vòng chướng ngại vật về bên phải",
    "R-302b": "Đi vòng chướng ngại vật về bên trái",
    "R-303": "Đi theo vòng xuyến",
    "R-407a": "Đường một chiều",
    "R-409": "Vị trí quay đầu xe",
    "R-425": "Bệnh viện",
    "R-434": "Bến xe",
    "S-509a": "Biển phụ giải thích biển chính",
    "W-201a": "Khúc cua nguy hiểm bên trái",
    "W-201b": "Khúc cua nguy hiểm bên phải",
    "W-202a": "Nhiều khúc cua nguy hiểm, khúc đầu tiên sang trái",
    "W-202b": "Nhiều khúc cua nguy hiểm, khúc đầu tiên sang phải",
    "W-203b": "Đường hẹp lại bên trái",
    "W-203c": "Đường hẹp lại bên phải",
    "W-205a": "Giao nhau với đường cùng cấp",
    "W-205b": "Giao nhau với đường cùng cấp",
    "W-205d": "Giao nhau với đường cùng cấp",
    "W-207a": "Giao với đường không ưu tiên",
    "W-207b": "Giao với đường không ưu tiên",
    "W-207c": "Giao với đường không ưu tiên",
    "W-208": "Giao với đường ưu tiên",
    "W-209": "Nút giao có đèn tín hiệu",
    "W-210": "Giao với đường sắt có rào chắn",
    "W-219": "Đoạn dốc xuống nguy hiểm",
    "W-224": "Nơi người đi bộ qua đường",
    "W-225": "Chú ý trẻ em",
    "W-227": "Công trường",
    "W-233": "Nguy hiểm khác",
    "W-235": "Sắp đến đường đôi",
    "W-245a": "Đi chậm",
}


@lru_cache(maxsize=1)
def load_model():
    if os.getenv("SIGN_RUNTIME") == "onnx":
        from onnx_detector import SignDetector
        return SignDetector(MODEL_DIR / "best.onnx")

    os.environ["YOLO_AUTOINSTALL"] = "False"
    from ultralytics import YOLO

    weights = MODEL_DIR / "best.pt"
    if weights.is_file():
        return YOLO(weights, task="detect")

    # The supplied extensionless TAR contains best.pt. Only copy that member.
    with tarfile.open(MODEL_DIR / "yolov26-traffic-sign") as archive, TemporaryDirectory() as tmp:
        member = archive.getmember("best.pt")
        if not member.isfile():
            raise ValueError("Expected a regular best.pt file")
        path = Path(tmp) / "best.pt"
        with archive.extractfile(member) as src, path.open("wb") as dst:
            shutil.copyfileobj(src, dst)
        return YOLO(path, task="detect")


def detect_signs(data: bytearray, image_format: str) -> list[dict]:
    # Serialize decoding and prediction to bound memory and protect YOLO's shared predictor.
    with _inference_lock:
        try:
            # Use Pillow directly, before Ultralytics patches Image.open to probe HEIF.
            with open_image(BytesIO(data), formats=[image_format]) as image:
                if image.width * image.height > MAX_PIXELS:
                    raise HTTPException(413, "Ảnh vượt quá 16 triệu điểm ảnh. Hãy giảm độ phân giải.")
                if getattr(image, "is_animated", False):
                    raise HTTPException(400, "Vui lòng gửi ảnh tĩnh.")
                rgb = ImageOps.exif_transpose(image).convert("RGB")
        except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
            raise HTTPException(400, "Ảnh bị hỏng hoặc không đúng định dạng.") from exc

        try:
            model = load_model()
            if os.getenv("SIGN_RUNTIME") == "onnx":
                return model.detect(rgb, CONFIDENCE, SIGN_NAMES)
            result = model.predict(rgb, conf=CONFIDENCE, max_det=20, verbose=False, save=False)[0]
            detections = []
            for box in result.boxes.cpu():
                label = result.names[int(box.cls.item())]
                detections.append({
                    "label": label,
                    "name": SIGN_NAMES.get(label),
                    "confidence": round(box.conf.item(), 4),
                    "box": box.xyxyn[0].tolist(),
                })
            return detections
        except Exception as exc:
            logging.exception("Traffic sign detection failed")
            raise HTTPException(503, "Tạm thời không thể nhận diện biển báo. Vui lòng thử lại.") from exc


@router.post("/chat/signs")
async def recognize_signs(request: Request):
    mime = request.headers.get("content-type", "").split(";")[0].lower()
    if mime not in FORMATS:
        raise HTTPException(415, "Vui lòng gửi ảnh JPEG, PNG hoặc WebP.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "Ảnh vượt quá 5 MB.")
        data.extend(chunk)
    return {"detections": await run_in_threadpool(detect_signs, data, FORMATS[mime])}
