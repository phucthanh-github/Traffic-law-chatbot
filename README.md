<p align="center">
  <img src="frontend/public/navi.webp" width="128" alt="Robot giao thông Navi">
</p>

# Navi AI · Trợ lý luật giao thông Việt Nam

**[Mở Navi AI để dùng thử ngay](https://navi-traffic-law.vercel.app/)** · [Cài đặt trên máy](#cai-dat)

Navi trả lời câu hỏi về giao thông đường bộ Việt Nam bằng tiếng Việt, kèm nguồn để bạn đối chiếu. Bạn cũng có thể gửi ảnh để nhận diện một hoặc nhiều biển báo.

## Dùng thử trên trình duyệt

Bản trực tuyến không yêu cầu cài đặt, đăng nhập hay nhập khóa API.

1. Mở **[navi-traffic-law.vercel.app](https://navi-traffic-law.vercel.app/)**.
2. **Hỏi luật** bằng cách chọn một câu gợi ý hoặc nhập “Đi xe máy vượt đèn đỏ bị phạt bao nhiêu?” rồi nhấn **Enter**. Hỏi tiếp “Còn ô tô thì sao?” để thử khả năng theo dõi ngữ cảnh.
3. **Nhận diện biển báo** bằng cách chọn **Ảnh biển báo**, kiểm tra ảnh xem trước rồi nhấn **Gửi**. Dùng ảnh tĩnh JPEG, PNG hoặc WebP, tối đa 5 MiB và 16 triệu điểm ảnh. Nếu muốn hỏi về biển vừa nhận diện, hãy gửi câu hỏi ở lượt tiếp theo.

Lần đầu mở sau một thời gian không sử dụng, máy chủ có thể cần thời gian khởi động. Nếu phải chờ lâu, hãy [kiểm tra trạng thái API](https://navi-traffic-law-api.onrender.com/chat/health) rồi thử lại khi thấy `{"status":"ok"}`.

> **Lưu ý** — Navi có thể trả lời sai hoặc thiếu thông tin. Hãy đối chiếu với văn bản đang có hiệu lực. Mô hình nhận diện loại biển và không đọc các con số trên biển như tốc độ, tải trọng hoặc chiều cao.

<a id="cai-dat"></a>

## Cài đặt trên máy

Cần [Git](https://git-scm.com/downloads), [Python](https://www.python.org/downloads/) 3.10 trở lên (khuyến nghị 3.11) và [Node.js](https://nodejs.org/en/download) 22 hoặc 24 kèm npm. Các lệnh bên dưới chạy từ thư mục gốc của dự án.

### 1. Tải mã nguồn

```sh
git clone https://github.com/phucthanh-github/Traffic-law-chatbot.git
cd Traffic-law-chatbot
```

Bạn cũng có thể [tải bản ZIP](https://github.com/phucthanh-github/Traffic-law-chatbot/archive/refs/heads/main.zip), giải nén rồi mở terminal trong thư mục chứa `api.py`. Dữ liệu luật và mô hình nhận diện đã đi kèm dự án.

### 2. Cài thư viện

**Windows (PowerShell)**

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
```

**macOS hoặc Linux**

```sh
python3 -m venv venv
./venv/bin/python -m pip install -r requirements.txt
```

**Trên cả ba hệ điều hành**, cài thư viện cho hai ứng dụng Node.js. Mỗi ứng dụng có tệp `package-lock.json` riêng.

```sh
npm --prefix backend ci
npm --prefix frontend ci
```

### 3. Cấu hình hỏi đáp

Nếu chỉ muốn nhận diện biển báo, bạn có thể bỏ qua bước này. Để hỏi luật, hãy [tạo khóa trên Groq Console](https://console.groq.com/keys), tạo tệp `.env` cạnh `api.py` và thay giá trị mẫu bằng khóa của bạn.

```dotenv
GROQ_API_KEY=thay_bang_khoa_cua_ban
```

Giữ khóa trong `.env` ở thư mục gốc. Không đưa khóa vào frontend, mã nguồn hoặc Git. Khi đổi khóa, hãy khởi động lại FastAPI.

Khi chạy trên máy, tính năng hỏi đáp vẫn cần Internet. Máy chủ gửi câu hỏi, tối đa bốn tin nhắn văn bản gần nhất và các đoạn luật liên quan đến Groq. Ảnh được xử lý trên máy chạy FastAPI. Phần mô tả kết quả nhận diện có thể xuất hiện trong lịch sử văn bản ở lượt hỏi sau.

### 4. Khởi động ba dịch vụ

Mở **ba cửa sổ terminal** trong thư mục chứa `api.py`. Ở cửa sổ 1, chọn lệnh FastAPI phù hợp với hệ điều hành. Giữ cả ba cửa sổ mở trong lúc sử dụng.

| Cửa sổ | Lệnh | Địa chỉ mặc định |
| --- | --- | --- |
| 1 · FastAPI trên Windows | `.\venv\Scripts\python.exe api.py` | `http://localhost:8000` |
| 1 · FastAPI trên macOS/Linux | `./venv/bin/python api.py` | `http://localhost:8000` |
| 2 · NestJS | `npm --prefix backend run start:dev` | `http://localhost:4000` |
| 3 · Next.js | `npm --prefix frontend run dev` | [http://localhost:3000](http://localhost:3000) |

Khi [API trên máy](http://localhost:4000/chat/health) trả về `{"status":"ok"}`, mở **[http://localhost:3000](http://localhost:3000)** để sử dụng. Nếu Next.js chọn cổng khác, dùng địa chỉ hiển thị trong cửa sổ 3.

Nhấn **Ctrl+C** trong từng cửa sổ để dừng. Những lần sau, chỉ cần lặp lại bước 4 nếu các thư viện không thay đổi.

### Xử lý sự cố

| Hiện tượng | Cách xử lý |
| --- | --- |
| Cổng 8000 đang được sử dụng | Trước khi khởi động, đặt `$env:AI_PORT = "18000"` trong cả cửa sổ 1 và 2 trên PowerShell. Trên macOS/Linux, dùng `export AI_PORT=18000` trong cả hai cửa sổ. |
| Cổng 4000 đang được sử dụng | Đặt `PORT` của NestJS thành `4001` trong cửa sổ 2. Tạo `frontend/.env.local` với dòng `NEXT_PUBLIC_API_URL=http://localhost:4001`, rồi khởi động lại NestJS và Next.js. |
| API trả về `ok` nhưng chat báo thiếu khóa | Kiểm tra tên tệp `.env`, biến `GROQ_API_KEY` và kết nối Internet. Kiểm tra trạng thái API chỉ xác nhận NestJS kết nối được với FastAPI. |
| Gửi ảnh lần đầu chậm hoặc báo lỗi | Mô hình được nạp khi nhận ảnh đầu tiên. Kiểm tra định dạng, kích thước ảnh và tệp `models/yolov26-traffic-sign/yolov26-traffic-sign` trong bản tải về. |

## Tài liệu cho người phát triển

### Cấu trúc dự án

```text
Traffic-law-chatbot/
├── frontend/app/           Giao diện Next.js
│   ├── components/         Gợi ý, câu trả lời và ảnh có khung nhận diện
│   └── lib/                Gọi API, đọc luồng chat và xử lý kết quả nhận diện
├── backend/src/chat/       NestJS chuyển tiếp yêu cầu đến FastAPI
├── ai_service/             Mã Python, đường dẫn tài nguyên đặt tại paths.py
│   ├── chat/               Hỏi đáp qua Groq và tra cứu luật bằng TF-IDF
│   └── signs/              Nhận diện biển báo bằng PyTorch hoặc ONNX
├── data/
│   ├── laws/               Ba văn bản luật dạng PDF
│   └── chroma_db_pdf_v4/   Bản dữ liệu tra cứu có sẵn
├── models/                 Trọng số nhận diện biển báo
├── tests/                  Kiểm thử dịch vụ Python
├── api.py                  Khởi động FastAPI khi chạy trên máy
└── app.py                  Khởi động FastAPI với PORT mặc định 7860
```

Kiểm thử NestJS nằm cạnh mã dịch vụ và trong `backend/test/`. Hai tệp `Dockerfile` và `Dockerfile.render` dùng thư mục gốc làm ngữ cảnh build.

<details>
<summary>Kiến trúc, dữ liệu và giới hạn nhận diện</summary>

- **Hỏi đáp** đi từ Next.js qua NestJS đến FastAPI bằng `POST /chat`. [GPT-OSS 120B trên Groq](https://console.groq.com/docs/model/openai/gpt-oss-120b) viết lại câu hỏi để tra cứu và trả lời theo luồng SSE.
- **Tra cứu** dùng TF-IDF trên văn bản đọc từ `data/chroma_db_pdf_v4/chroma.sqlite3` ở chế độ chỉ đọc. Nếu không lấy được văn bản, hệ thống tách nội dung từ ba tệp PDF trong `data/laws/`. Chỉ mục nằm trong RAM. Mỗi truy vấn chọn tối đa bốn đoạn khớp và bổ sung đoạn liền trước cùng điều nếu có.
- **Nhận diện** nhận dữ liệu nhị phân của một ảnh qua `POST /chat/signs` với `Content-Type` tương ứng. Mỗi phần tử `detections` có `label`, `name` (có thể là `null`), `confidence` và `box` chuẩn hóa theo thứ tự trái, trên, phải, dưới. Mảng rỗng nghĩa là không có kết quả đạt ngưỡng 0,50.
- **Mô hình** YOLO26 có 56 nhãn. Chế độ PyTorch ưu tiên `models/yolov26-traffic-sign/best.pt` từ nguồn tin cậy, sau đó tìm tệp TAR không đuôi cùng tên thư mục.
- **Nhãn** thuộc bộ dữ liệu. Mô tả tham khảo [QCVN 41:2024/BGTVT, phụ lục B–F](https://datafiles.chinhphu.vn/cpp/files/vbpq/2024/11/51-bgtvt-kem.pdf). Nhóm `R-4xx` được diễn giải theo nhóm `I.4xx`, riêng `R-434` giữ tên chung. `P-245a` chưa được xác minh và khác `W-245a`.

</details>

<details>
<summary>Kiểm thử và triển khai</summary>

Từ thư mục gốc, chạy kiểm thử Python bằng môi trường ảo đã tạo. Thay `.\venv\Scripts\python.exe` bằng `./venv/bin/python` trên macOS hoặc Linux. Kiểm thử chat giả lập Groq, còn kiểm thử ảnh dùng mô hình thật.

```powershell
.\venv\Scripts\python.exe -m unittest discover -s tests -v
npm --prefix backend test -- --runInBand
npm --prefix backend run test:e2e -- --runInBand
npm --prefix frontend run lint
npm --prefix frontend run build
```

- **Vercel** dựng ứng dụng Next.js từ `frontend/`. Đặt `NEXT_PUBLIC_API_URL` bằng địa chỉ HTTPS của dịch vụ Render, bỏ phần `/chat`. Dựng lại frontend khi đổi địa chỉ.
- **Render** dùng `Dockerfile.render` ở thư mục gốc cho một dịch vụ web chạy NestJS và FastAPI. Đặt `GROQ_API_KEY` trong môi trường máy chủ và `FRONTEND_ORIGIN` bằng địa chỉ HTTPS của frontend, bỏ dấu `/` cuối. NestJS lắng nghe trên `PORT` và gọi FastAPI nội bộ. Đường dẫn kiểm tra trạng thái là `/chat/health`.
- **ONNX** chạy trên CPU với `SIGN_RUNTIME=onnx` và `onnxruntime==1.23.2`. Khi thay trọng số, xuất lại `models/yolov26-traffic-sign/best.onnx` bằng Ultralytics với `format=onnx imgsz=1024 dynamic=True opset=17 simplify=False` rồi chạy lại kiểm thử ảnh.

</details>
