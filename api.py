import json
import logging
import os
import sys

if sys.stdout.encoding != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')
if sys.stderr.encoding != 'utf-8':
    sys.stderr.reconfigure(encoding='utf-8')

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from pydantic import BaseModel
from traffic_signs import router as signs_router
import groq
from fastapi.responses import StreamingResponse
import uvicorn

app = FastAPI()
app.include_router(signs_router)


@app.get("/chat/health")
def health():
    return {"status": "ok"}


class ChatRequest(BaseModel):
    question: str
    chat_history: list = []


MODEL = "openai/gpt-oss-120b"


def groq_error_message(error: groq.GroqError) -> str:
    if isinstance(error, groq.AuthenticationError):
        return "Khóa Groq không hợp lệ. Vui lòng kiểm tra GROQ_API_KEY."
    if isinstance(error, groq.RateLimitError):
        return "Đã đạt giới hạn yêu cầu của Groq. Vui lòng thử lại sau."
    if isinstance(error, groq.APIConnectionError):
        return "Không kết nối được với Groq. Vui lòng thử lại."
    return "Groq chưa thể trả lời câu hỏi này. Vui lòng thử lại."


def condense_question(client: groq.Groq, question: str, chat_history: list) -> str:
    try:
        history_str = "Không có lịch sử trò chuyện trước đó."
        if chat_history:
            history_parts = []
            for msg in chat_history[-4:]:
                role = "User" if msg["role"] == "user" else "Assistant"
                history_parts.append(f"{role}: {msg['content']}")
            history_str = "\n".join(history_parts)
            
        system_prompt = """Bạn là trợ lý tối ưu hóa câu hỏi tra cứu luật giao thông đường bộ Việt Nam. 
Nhiệm vụ của bạn là dựa vào lịch sử trò chuyện (nếu có) và câu hỏi mới của người dùng để viết lại thành một câu hỏi độc lập (standalone question) bằng tiếng Việt để phục vụ tra cứu thông tin trong văn bản pháp luật.

ĐẶC BIỆT: Hãy chuẩn hóa các từ ngữ dân dã, thông thường của người dùng sang thuật ngữ pháp lý chính thức được dùng trong tài liệu luật:
- "xe máy" (dân dã) -> "xe mô tô hoặc xe gắn máy" (Lưu ý: TRÁNH nhầm với "xe máy chuyên dùng" như máy xúc, xe lu, máy kéo)
- "xe con", "xe du lịch", "xe ca" -> "xe ô tô"
- "xe bốn bánh", "xe điện du lịch" -> "xe chở người bốn bánh có gắn động cơ hoặc xe chở hàng bốn bánh có gắn động cơ"
- "vượt đèn đỏ", "vượt đèn vàng", "đi đèn đỏ" -> "không chấp hành hiệu lệnh của đèn tín hiệu giao thông"
- "đi ngược chiều", "chạy ngược chiều" -> "đi ngược chiều của đường một chiều hoặc đi ngược chiều trên đường có biển Cấm đi ngược chiều"
- "nồng độ cồn", "say rượu", "uống rượu bia" -> "điều khiển xe trên đường mà trong máu hoặc hơi thở có nồng độ cồn"
- "lạng lách", "đánh võng" -> "điều khiển xe lạng lách, đánh võng"
- "không đội mũ bảo hiểm" -> "không đội mũ bảo hiểm cho người đi mô tô, xe máy hoặc đội mũ bảo hiểm không cài quai đúng quy cách"
- "chạy quá tốc độ", "bắn tốc độ" -> "điều khiển xe chạy quá tốc độ quy định"
- "đi vào đường cấm", "đường ngược chiều" -> "đi vào đường có biển báo hiệu có nội dung cấm đi vào đối với loại phương tiện đang điều khiển"

YÊU CẦU: Chỉ trả về duy nhất nội dung câu hỏi độc lập đã được chuẩn hóa thuật ngữ pháp lý, không thêm lời dẫn, không giải thích gì thêm."""

        user_content = f"""Lịch sử trò chuyện:
{history_str}

Câu hỏi mới của người dùng: {question}

Câu hỏi độc lập đã chuẩn hóa:"""

        response = client.chat.completions.create(
            model=MODEL,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_content}
            ],
            max_completion_tokens=512,
            reasoning_effort="low",
            include_reasoning=False,
            temperature=0.1,
        )
        choice = response.choices[0]
        if choice.finish_reason == "stop" and choice.message.content:
            return choice.message.content.strip() or question
    except (groq.AuthenticationError, groq.RateLimitError, groq.PermissionDeniedError):
        raise
    except groq.APIError:
        # A failed rewrite can still be answered using the original query.
        pass
    return question


def event(kind, content=None):
    data = {"type": kind}
    if content is not None:
        data["content"] = content
    return f"data: {json.dumps(data)}\n\n"


@app.post("/chat")
async def chat(request: ChatRequest):
    # Run blocking retrieval and streaming in FastAPI's thread pool.
    def event_generator():
        api_key = os.getenv("GROQ_API_KEY", "").strip()
        if not api_key:
            yield event("error", "Chưa cấu hình GROQ_API_KEY trong tệp .env của máy chủ.")
            return
        try:
            from retriever import retrieve

            question = request.question
            chat_history = request.chat_history[-4:]
            with groq.Groq(api_key=api_key, timeout=45, max_retries=1) as client:
                query = condense_question(client, question, chat_history)
                context_str = "\n\n".join(retrieve(query))
                yield from stream_answer(client, question, chat_history, context_str)
        except groq.GroqError as error:
            yield event("error", groq_error_message(error))
        except Exception as error:
            logging.error("Chat processing failed (%s)", type(error).__name__)
            yield event("error", "Không thể tra cứu tài liệu hoặc tạo câu trả lời. Vui lòng thử lại.")

    return StreamingResponse(event_generator(), media_type="text/event-stream")


def stream_answer(client: groq.Groq, question: str, chat_history: list, context_str: str):
    system_prompt = f"""Bạn là trợ lý AI chuyên nghiệp về Luật Giao thông đường bộ Việt Nam.
Nhiệm vụ của bạn là trả lời câu hỏi của người dùng một cách chính xác, rõ ràng và mạch lạc dựa trên ngữ cảnh được cung cấp bên dưới.

Yêu cầu khi trả lời:
1. Chỉ sử dụng thông tin từ ngữ cảnh để trả lời. Không tự bịa đặt thông tin.
2. Trích dẫn rõ ràng cơ sở pháp lý (ví dụ: tên Điều, tên Chương, tên Luật như Luật Đường bộ số 35/2024/QH15 hoặc Nghị định số 168/2024/NĐ-CP) từ phần "Nguồn:" của tài liệu tham khảo.
3. Nếu không tìm thấy câu trả lời trong ngữ cảnh hoặc thông tin không đủ, hãy trả lời trung thực là bạn không có đủ thông tin dựa trên cơ sở pháp lý được cung cấp và đề xuất người dùng hỏi chi tiết hơn hoặc tra cứu thêm.
4. Trình bày câu trả lời đẹp mắt, phân cấp rõ ràng (sử dụng bullet points nếu cần).

Ngữ cảnh tài liệu:
{context_str}"""

    messages = [{"role": "system", "content": system_prompt}]
    for msg in chat_history:
        if msg["role"] in ("user", "assistant"):
            messages.append({"role": msg["role"], "content": msg["content"]})
    messages.append({"role": "user", "content": question})

    with client.chat.completions.create(
        model=MODEL,
        messages=messages,
        max_completion_tokens=3072,
        reasoning_effort="low",
        include_reasoning=False,
        stream=True,
    ) as stream:
        received = False
        for chunk in stream:
            if not chunk.choices:
                continue
            choice = chunk.choices[0]
            if choice.delta.content:
                received = True
                yield event("token", choice.delta.content)
            if choice.finish_reason == "length":
                yield event("error", "Câu trả lời vượt giới hạn. Vui lòng hỏi cụ thể hơn.")
                return
    if received:
        yield event("done")
    else:
        yield event("error", "Groq chưa trả về nội dung. Vui lòng thử lại.")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("AI_PORT", "8000")))
