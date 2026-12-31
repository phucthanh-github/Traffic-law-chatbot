"""Resource locations shared by the local and Docker entry points."""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LAW_DIR = ROOT / "data" / "laws"
SNAPSHOT = ROOT / "data" / "chroma_db_pdf_v4" / "chroma.sqlite3"
MODEL_DIR = ROOT / "models" / "yolov26-traffic-sign"
