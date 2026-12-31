# Traffic Law Chatbot

Traffic Law Chatbot is an AI-powered application designed to query and answer questions about **Vietnamese Road Traffic Laws** using **Retrieval-Augmented Generation (RAG)** technology. The system automatically retrieves and ranks relevant information from official legal documents before generating detailed and accurate responses for users.

## 🎯 Key Features

- **Traffic sign recognition**: Select **Ảnh biển báo**, preview a photo, and press **Gửi**. The chat shows detected signs with Vietnamese names, dataset labels, confidence scores, and numbered boxes for multiple signs.
- **Legal search** uses a local TF-IDF index over Vietnamese legal excerpts, including source and article references.
- **Chat** uses [GPT-OSS 120B on Groq](https://console.groq.com/docs/model/openai/gpt-oss-120b) for query rewriting and streamed responses.
- **Modern Interface**: Smooth real-time chat experience (streaming responses) provided by a complete web application built with a NestJS backend and Next.js frontend.

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 22 or 24
- npm or yarn

### Installation and Running

#### 1. Prepare Python Environment & Start the AI Service

```bash
cd D:\Traffic-law-chatbot
python -m venv venv
.\venv\Scripts\Activate.ps1  # Windows PowerShell
pip install -r requirements.txt
```

Create a `.env` file in the root directory:
```env
GROQ_API_KEY=your_groq_api_key_here
```

Start the FastAPI AI Service:
```bash
python api.py
```
The service will run at `http://localhost:8000`. Keep the key in the server environment or the project root `.env`. Restart FastAPI after changing the key. Image recognition runs locally and works without a Groq key.

#### 2. Start the Backend (NestJS)

```bash
cd D:\Traffic-law-chatbot\backend
npm install
npm run start:dev
```
The backend gateway will run at `http://localhost:4000`.
If port 8000 is occupied, run `$env:AI_PORT = "18000"` in both the Python and NestJS PowerShell sessions before starting them.

#### 3. Start the Frontend (Next.js)

```bash
cd D:\Traffic-law-chatbot\frontend
npm install
npm run dev
```
The user interface will run at `http://localhost:3000`.

## Deploy Navi AI

- Render uses a single Docker web service built from `Dockerfile.render` at the repository root. Set `GROQ_API_KEY` as a server secret and `FRONTEND_ORIGIN` to the exact HTTPS origin of the frontend. NestJS listens on `PORT` and calls FastAPI over loopback. Use `/chat/health` as the health check.
- Vercel builds the Next.js app in `frontend/`. Set `NEXT_PUBLIC_API_URL` to the HTTPS origin of the Render service without `/chat`, then deploy. Only the public URL belongs in the browser bundle.
- The Render image uses ONNX Runtime on CPU instead of PyTorch. If replacing the supplied model, export `best.pt` with Ultralytics using `format=onnx imgsz=1024 dynamic=True opset=17 simplify=False`. Test the export with `onnxruntime==1.23.2` installed and `SIGN_RUNTIME=onnx` set before running the Python tests.

## Traffic sign photos

- Keep the supplied TAR at `yolov26-traffic-sign/yolov26-traffic-sign` or put a trusted `best.pt` in that folder. The standalone weights take precedence. FastAPI loads the model on the first photo and reuses it for subsequent requests. Include one of these files when deploying.
- The browser sends one still JPEG, PNG or WebP as the binary body of `POST /chat/signs` through NestJS. Set the matching image Content-Type. Limits are 5 MiB and 16 million pixels. The response contains `detections` with a label, nullable name, confidence and normalized [left, top, right, bottom] box for each match. An empty array means no detection passed the 0.50 threshold.
- Photo messages identify signs only. Ask about laws in a subsequent text message. Only the textual chat history is sent to the language model. No OCR is performed on speed, weight or height limits.
- The checkpoint has 56 labels. Descriptions use [QCVN 41:2024/BGTVT, appendices B–F](https://datafiles.chinhphu.vn/cpp/files/vbpq/2024/11/51-bgtvt-kem.pdf) as a reference. Labels are dataset identifiers. The R-4xx labels are interpreted as corresponding I.4xx signs. R-434 is kept generic. P-245a has no verified mapping and is distinct from W-245a. Check these assumptions against the training annotations before relying on results.
- Run `python -m unittest -v test_traffic_signs` from the project root with the checkpoint present. In `backend`, run `npm test -- --runInBand` and `npm run test:e2e -- --runInBand`.

## 📚 Tech Stack

### AI Service (Python)
- **FastAPI**: Provides high-performance, real-time chat streaming endpoints.
- **Groq Python SDK** calls `openai/gpt-oss-120b` from the server.
- **scikit-learn** ranks text locally using word and word-pair TF-IDF scores.
- **Ultralytics** runs the supplied YOLO26 traffic sign detector.

### Backend Gateway (Node.js)
- **NestJS**: Manages API gateway routing and forwards data streams from the FastAPI AI service to the Next.js frontend.

### Frontend (Next.js)
- **Next.js & React**: Powers the interactive web chat interface, rendering streamed responses in real time using Server-Sent Events (SSE).
- **Tailwind CSS**: Modern UI layout with premium dark mode styling.

## 🔄 RAG Workflow

1. **Question Input**: The user sends a question from the Next.js frontend.
2. FastAPI sends the question and up to four recent text messages to Groq to create a standalone search query.
3. On first use, the service reads the text from the bundled Chroma SQLite snapshot in read-only mode. If unavailable, it splits the local PDFs into passages. The search index stays in memory. The existing embedding vectors are unused.
4. Local search selects up to four matching excerpts and includes the preceding excerpt from the same article when available.
5. Groq receives the selected passages, recent text history and question, then streams the answer over the existing chat endpoint.

Run `python -m unittest -v test_chat test_traffic_signs` to test the chat integration with a mocked Groq client and the image endpoint with the real checkpoint.
