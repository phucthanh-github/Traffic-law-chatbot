# Navi AI · Traffic Law Chatbot

- Ứng dụng tiếng Việt có hai chức năng độc lập là hỏi đáp luật giao thông đường bộ dựa trên tài liệu (RAG) và nhận diện biển báo trong ảnh bằng YOLO26.
- Luồng cục bộ đi từ Next.js 16 / React 19 (`3000`) qua NestJS 11 (`4000`) đến FastAPI (`8000`). Trình duyệt gọi NestJS cho cả hai chức năng.

## Bắt đầu sửa ở đâu?

| Công việc | Tệp cần đọc |
| --- | --- |
| Màn hình chào, hội thoại, hộp thoại, đọc SSE và hủy yêu cầu | `frontend/app/page.tsx` |
| Câu hỏi gợi ý theo chủ đề và biểu tượng SVG | `frontend/app/suggestions.tsx` |
| Gửi ảnh, mô tả kết quả, vẽ khung | `frontend/app/traffic-signs.tsx` |
| Tiêu đề trang, ngôn ngữ `vi`, phông Be Vietnam Pro từ `@fontsource/be-vietnam-pro` | `frontend/app/layout.tsx` |
| Tailwind CSS 4, biến màu, bố cục sáng/tối, chuyển động và màn hình nhỏ | `frontend/app/globals.css` |
| Robot Navi, nền đường phố và logo | `frontend/public/navi.webp`, `frontend/public/boulevard.webp`, `frontend/public/road.svg` |
| Nhận request, chuyển tiếp đến Python, xử lý lỗi | `backend/src/app.controller.ts`, `backend/src/app.service.ts` |
| Giới hạn ảnh, cổng và CORS | `backend/src/app.module.ts`, `backend/src/main.ts` |
| Prompt, Groq và sự kiện trả lời | `api.py` |
| Đọc nguồn luật, tách điều và xếp hạng đoạn trích | `retriever.py` |
| Kiểm tra ảnh, nạp mô hình và ánh xạ nhãn | `traffic_signs.py` |

## Giao diện Navi AI

- Giữ chủ đề robot giao thông, tông xanh dương và nội dung tiếng Việt. Dùng `lucide-react` cho nút thao tác. Chỉnh màu qua biến CSS ở `.app` và `.app.night`. Tôn trọng `prefers-reduced-motion`.
- Trước tin nhắn đầu tiên, `Suggestions` hiện khi chưa chọn ảnh. “Đổi gợi ý” chuyển đồng thời cả 4 chủ đề, nên giữ số câu trong mỗi mảng `questions` bằng nhau. Chọn một thẻ sẽ gửi câu hỏi ngay.
- Khi có tin nhắn, `.chatting` thay màn hình chào bằng vùng cuộn `.thread`. Giữ ô nhập trong tầm nhìn và chỉ tự cuộn khi người dùng ở gần cuối. Enter gửi, Shift + Enter xuống dòng. Giữ kiểm tra `isComposing` khi gõ tiếng Việt.
- Lịch sử, bản nháp, ảnh và chế độ sáng/tối nằm trong React state, mất khi tải lại trang. “Trò chuyện mới” yêu cầu xác nhận nếu có nội dung, sau đó hủy yêu cầu đang chạy và xóa hội thoại, giữ nguyên giao diện sáng/tối.
- `sendMessage()` dùng `AbortController` cho cả văn bản và ảnh. Nút dừng hủy yêu cầu phía trình duyệt. Giữ kiểm tra `request.current` để phản hồi cũ không ghi vào hội thoại mới.
- `Answer` hiển thị tiêu đề, chữ đậm và gạch đầu dòng bằng React, không chèn HTML từ mô hình. `CopyAnswer` sao chép văn bản gốc sau khi nhận đủ câu trả lời.

## Hỏi đáp · `POST /chat`

- UI gửi JSON `{question, chatHistory}`. NestJS đổi `chatHistory` thành `chat_history`. FastAPI lấy tối đa 4 tin gần nhất, mỗi tin có `role` (`user` hoặc `assistant`) và `content`.
- Trong `api.py`, Groq (`openai/gpt-oss-120b`) viết lại câu hỏi để tìm kiếm. `stream_answer` dùng câu hỏi gốc, lịch sử và các đoạn tìm được. Giữ yêu cầu trích dẫn từ `[Nguồn: …]` và nêu rõ khi thiếu căn cứ.
- `load_documents()` ưu tiên văn bản trong `chroma_db_pdf_v4/chroma.sqlite3` ở chế độ chỉ đọc. Tránh mở bằng Chroma client vì có thể làm thay đổi dữ liệu. Các vector lưu sẵn không tham gia tìm kiếm.
- Khi không đọc được đoạn nào từ SQLite, `parse_pdfs()` mới đọc 3 PDF ở thư mục gốc (Luật 35/2024, Luật 36/2024, Nghị định 168/2024). Chỉ sửa PDF sẽ không tác động nếu SQLite vẫn trả về dữ liệu.
- `build_index()` lưu chỉ mục TF-IDF trong RAM. Khởi động lại FastAPI sau khi đổi nguồn. `retrieve()` lấy tối đa 4 đoạn có điểm dương, bổ sung đoạn liền trước cùng điều rồi loại trùng.
- NestJS chuyển tiếp nguyên luồng SSE (`text/event-stream`). Mỗi sự kiện có dạng `data: {"type":"token","content":"…"}\n\n`. Thành công kết thúc bằng `done`, lỗi có thể đến qua `error` dù HTTP trả 200. Giữ bộ đệm cho sự kiện bị chia giữa các lần đọc.

## Nhận diện · `POST /chat/signs`

- Gửi trực tiếp byte của một ảnh tĩnh JPEG, PNG hoặc WebP với `Content-Type` tương ứng. Giới hạn 5 MiB và 16 triệu pixel. Khi thay đổi giới hạn, kiểm tra cả UI, middleware `express.raw` và FastAPI.
- YOLO chạy cục bộ, nạp một lần khi nhận ảnh đầu tiên. Trong `yolov26-traffic-sign/`, ưu tiên `best.pt` từ nguồn tin cậy, sau đó mới tìm tệp TAR không đuôi `yolov26-traffic-sign` chứa `best.pt`.
- JSON trả về `detections` gồm tối đa 20 kết quả với ngưỡng 0,50. Mỗi kết quả có `label`, `name` có thể là `null`, `confidence` và `box` chuẩn hóa 0–1 theo thứ tự trái, trên, phải, dưới. Mảng rỗng là kết quả hợp lệ.
- Nhãn thuộc bộ dữ liệu. Giữ `P-245a` chưa xác minh tách biệt với `W-245a`. Xem mục “Traffic sign photos” trong `README.md` trước khi đổi `SIGN_NAMES`. Mô hình không đọc con số trên biển.
- Lượt có ảnh chỉ gọi nhận diện, không cần khóa Groq. Chọn ảnh thay ô nhập bằng bản xem trước. Bỏ hoặc gửi ảnh phải giữ bản nháp cho lượt hỏi luật tiếp theo. `streamChat()` chỉ gửi lịch sử dạng chữ, gồm mô tả kết quả nhận diện, bỏ qua tin rỗng và tin đánh dấu lỗi.

## Cài đặt và chạy bằng PowerShell

- Dùng Python 3.10+ với pip và npm theo hai `package-lock.json` riêng. Đã kiểm thử với Python 3.11 và Node.js 24. Mốc Node.js 18 trong README thấp hơn yêu cầu của Next.js và Nest CLI.
- Đặt `GROQ_API_KEY` trong môi trường máy chủ hoặc `.env` ở gốc rồi khởi động lại FastAPI. Giữ khóa ngoài frontend, Git và log. `Dockerfile` dùng `COPY . .`, cần loại `.env` khỏi ngữ cảnh build.
- Mở ba cửa sổ tại thư mục gốc, mỗi dòng dịch vụ chạy ở một cửa sổ riêng. Chỉ cần cài phụ thuộc khi thiết lập hoặc khi chúng thay đổi.

| Dịch vụ | Cài đặt từ thư mục gốc | Khởi chạy từ thư mục gốc |
| --- | --- | --- |
| FastAPI | `python -m venv venv` rồi `.\venv\Scripts\python.exe -m pip install -r requirements.txt` | `.\venv\Scripts\python.exe api.py` |
| NestJS | `npm --prefix backend ci` | `npm --prefix backend run start:dev` |
| Next.js | `npm --prefix frontend ci` | `npm --prefix frontend run dev` |

- Để đổi cổng AI, đặt cùng `$env:AI_PORT` trong hai cửa sổ FastAPI và NestJS. Nếu cổng 8000 đã bận, có thể dùng `$env:AI_PORT = "18000"`. `frontend/app/api-url.ts` đọc `NEXT_PUBLIC_API_URL` khi build, mặc định `http://localhost:4000`.
- Vercel dùng thư mục `frontend/`. Render chạy `Dockerfile.render` ở gốc, NestJS nghe `PORT` và chỉ cho phép CORS từ `FRONTEND_ORIGIN` khi biến này được đặt. FastAPI chỉ nghe nội bộ. Kiểm tra cả hai bằng `GET /chat/health`.
- Render dùng `SIGN_RUNTIME=onnx` với `onnx_detector.py` và `yolov26-traffic-sign/best.onnx`. Khi đổi trọng số, xuất lại ONNX động ở kích thước 1024 và chạy `test_traffic_signs` với cả hai chế độ.
- Nếu đang chạy `next start`, dựng lại bằng `npm --prefix frontend run build` rồi khởi động lại bằng `npm --prefix frontend run start` để tránh phục vụ HTML cũ trỏ đến CSS/JS đã thay đổi.
- `app.py` dùng `PORT` mặc định 7860. `Dockerfile` chỉ chạy `uvicorn api:app` trên cổng cố định 7860.

## Kiểm tra theo phần đã sửa

| Thư mục | Lệnh | Phạm vi |
| --- | --- | --- |
| Gốc | `.\venv\Scripts\python.exe -m unittest -v test_chat` | Groq giả lập, truy xuất dữ liệu thật |
| Gốc | `.\venv\Scripts\python.exe -m unittest -v test_traffic_signs` | Kiểm tra ảnh và suy luận với trọng số thật |
| `backend/` | `npm test -- --runInBand src/app.controller.spec.ts` | Chuyển tiếp ảnh và lỗi dịch vụ |
| `backend/` | `npm run test:e2e -- --runInBand` | HTTP, giới hạn ảnh và SSE với dịch vụ giả lập |
| `frontend/` | `npm run lint -- app/page.tsx app/suggestions.tsx app/traffic-signs.tsx app/layout.tsx` | ESLint cho các tệp TSX |
| `frontend/` | `npm run build` | Kiểm tra TypeScript và dựng bản production |

- Khi sửa UI, kiểm tra sáng/tối trên điện thoại và máy tính, nhất là hai phía mốc 760 px. Thử đổi gợi ý, gửi câu hỏi, cuộn khi đang nhận câu trả lời dài, dừng, sao chép và hủy/xác nhận trò chuyện mới.
- Thử soạn câu hỏi rồi chọn, bỏ và gửi ảnh. Kiểm tra bản nháp, khung nhận diện, lỗi ảnh sai định dạng và lịch sử của câu hỏi tiếp theo. Phân biệt kiểm thử SSE giả lập với gọi Groq thật.

## Ghi nhận đóng góp

- Khi tạo commit có nội dung do AI viết, thêm dòng `Co-Authored-By: Tên mô hình <email ghi nhận của agent>` với thông tin của agent thực hiện.
