"""CPU inference for the dynamic YOLO26 export used on Render."""

import ast

import numpy as np
import onnxruntime as ort
from PIL import Image


class SignDetector:
    def __init__(self, path):
        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.enable_cpu_mem_arena = False
        self.session = ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
        self.names = ast.literal_eval(self.session.get_modelmeta().custom_metadata_map["names"])

    def detect(self, image, threshold, names):
        size = 1024
        scale = size / max(image.size)
        width, height = (max(1, round(d * scale)) for d in image.size)
        # Match Ultralytics rectangular inference (model stride 32).
        pad_w, pad_h = (-width) % 32, (-height) % 32
        left, top = pad_w // 2, pad_h // 2
        padded = Image.new("RGB", (width + pad_w, height + pad_h), (114, 114, 114))
        padded.paste(image.resize((width, height), Image.Resampling.BILINEAR), (left, top))
        tensor = np.asarray(padded, dtype=np.float32).transpose(2, 0, 1)[None] / 255
        predictions = self.session.run(None, {"images": tensor})[0][0].T
        classes = predictions[:, 4:].argmax(axis=1)
        scores = predictions[:, 4:].max(axis=1)
        centers, half_sizes = predictions[:, :2], predictions[:, 2:4] / 2
        lo, hi = centers - half_sizes, centers + half_sizes
        areas = (hi - lo).prod(axis=1)
        order = np.flatnonzero(scores >= threshold)
        order = order[scores[order].argsort()[::-1]]
        detections = []
        # Class-aware non-maximum suppression, matching the default YOLO IoU of 0.7.
        while order.size and len(detections) < 20:
            index, order = order[0], order[1:]
            label = self.names[int(classes[index])]
            box = (np.array([lo[index], hi[index]]) - [left, top]) / [width, height]
            detections.append({
                "label": label, "name": names.get(label),
                "confidence": round(float(scores[index]), 4),
                "box": box.clip(0, 1).flatten().tolist(),
            })
            overlap = np.minimum(hi[index], hi[order]) - np.maximum(lo[index], lo[order])
            intersection = overlap.clip(min=0).prod(axis=1)
            union = areas[index] + areas[order] - intersection
            order = order[(classes[order] != classes[index]) | (intersection <= 0.7 * union)]
        return detections
