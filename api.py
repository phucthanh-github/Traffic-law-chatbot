"""FastAPI entry point for local development and Uvicorn."""

import os
import sys

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI

from ai_service.chat.routes import router as chat_router
from ai_service.paths import ROOT
from ai_service.signs.routes import router as signs_router

for stream in (sys.stdout, sys.stderr):
    if getattr(stream, "encoding", None) != "utf-8" and hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8")

load_dotenv(ROOT / ".env")

app = FastAPI()
app.include_router(chat_router)
app.include_router(signs_router)


@app.get("/chat/health")
def health():
    return {"status": "ok"}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("AI_PORT", "8000")))
