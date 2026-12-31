"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp, Check, CircleHelp, Copy, ImagePlus, Moon, Plus, ShieldCheck,
  Square, Sun, X,
} from "lucide-react";
import { Suggestions } from "./suggestions";
import { chatUrl } from "./api-url";
import { describeSigns, IMAGE_TYPES, recognizeSigns, SignImage, type Detection } from "./traffic-signs";

type Message = {
  role: "user" | "assistant";
  content: string;
  photo?: File;
  signs?: Detection[];
  error?: boolean;
};

async function streamChat(question: string, messages: Message[], signal: AbortSignal, append: (text: string) => void) {
  const chatHistory = messages
    .filter((msg) => !msg.error && msg.content.trim())
    .map(({ role, content }) => ({ role, content }));
  const response = await fetch(chatUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, chatHistory }),
    signal,
  });
  if (!response.ok || !response.body) throw new Error("Không nhận được phản hồi từ máy chủ.");

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("Kết nối bị gián đoạn. Hãy gửi lại câu hỏi.");
      buffer += value;
      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        if (!frame.startsWith("data:")) continue;
        const data = JSON.parse(frame.slice(5));
        if (data.type === "token") append(data.content);
        if (data.type === "done") return;
        if (data.type === "error") throw new Error(data.content);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

// Keep model output as React text, including while Markdown is still streaming.
function Answer({ text }: { text: string }) {
  return (
    <div className="answer">
      {text.split("\n").map((line, index) => {
        const heading = /^#{1,6}\s+/.test(line);
        const content = line.replace(/^#{1,6}\s+/, "").replace(/^[-*]\s+/, "• ");
        const parts = content.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
          i % 2 ? <strong key={i}>{part.slice(2, -2)}</strong> : part
        );
        return heading ? <h3 key={index}>{parts}</h3> : <p key={index}>{parts}</p>;
      })}
    </div>
  );
}

function CopyAnswer({ text }: { text: string }) {
  const [status, setStatus] = useState("");
  return (
    <button className="copy" onClick={async () => {
      try {
        await navigator.clipboard.writeText(text);
        setStatus("Đã sao chép");
      } catch {
        setStatus("Không thể sao chép");
      }
      setTimeout(() => setStatus(""), 2200);
    }}>
      {status === "Đã sao chép" ? <Check size={14} /> : <Copy size={14} />}
      {status || "Sao chép"}
    </button>
  );
}

export default function Home() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [photo, setPhoto] = useState<File>();
  const [photoError, setPhotoError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dark, setDark] = useState(false);
  const [dialog, setDialog] = useState<"reset" | "help">("help");
  const modal = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const question = useRef<HTMLTextAreaElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const autoScroll = useRef(true);
  const request = useRef<AbortController | null>(null);
  const started = messages.length > 0;

  useEffect(() => {
    const element = thread.current;
    if (element && autoScroll.current) element.scrollTop = element.scrollHeight;
  }, [messages, loading, photo]);

  useEffect(() => () => request.current?.abort(), []);

  function selectPhoto(file?: File) {
    setPhotoError("");
    setPhoto(undefined);
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      setPhotoError("Vui lòng chọn ảnh JPEG, PNG hoặc WebP.");
    } else if (!file.size || file.size > 5 * 1024 * 1024) {
      setPhotoError("Ảnh phải có dữ liệu và không vượt quá 5 MB.");
    } else {
      setPhoto(file);
    }
  }

  function reset() {
    request.current?.abort();
    request.current = null;
    setMessages([]);
    setLoading(false);
    setInput("");
    selectPhoto();
    modal.current?.close();
    question.current?.focus();
  }

  function showDialog(kind: "help" | "reset") {
    setDialog(kind);
    modal.current?.showModal();
  }

  async function sendMessage(suggestion?: string) {
    const text = photo ? "Đây là biển báo gì?" : (suggestion ?? input).trim();
    if (!text || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    autoScroll.current = true;
    setMessages([...messages, { role: "user", content: text, photo }, { role: "assistant", content: "" }]);
    if (!photo && !suggestion) setInput("");
    selectPhoto();
    setLoading(true);

    function updateReply(content: string, error = false, signs?: Detection[]) {
      if (request.current !== controller) return;
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated.length - 1;
        if (signs) updated[last - 1] = { ...updated[last - 1], signs };
        updated[last] = { role: "assistant", content: error ? content : updated[last].content + content, error };
        return updated;
      });
    }

    try {
      if (photo) {
        const signs = await recognizeSigns(photo, controller.signal);
        updateReply(describeSigns(signs), false, signs);
      } else {
        await streamChat(text, messages, controller.signal, updateReply);
      }
    } catch (error) {
      if (controller.signal.aborted) {
        updateReply("Đã dừng yêu cầu.", true);
      } else {
        updateReply(error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
          ? error.message : "Không kết nối được với máy chủ. Vui lòng thử lại.", true);
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }

  return (
    <div className={`app ${dark ? "night" : ""} ${started ? "chatting" : ""}`}>
      <header className="topbar">
        <div className="brand">
          <Image src="/road.svg" alt="" width={41} height={41} />
          <strong>Navi <span>AI</span></strong>
          <span className="tagline">Trợ lý luật giao thông</span>
        </div>
        <div className="actions">
          <button className="new-chat" aria-label="Trò chuyện mới"
            onClick={() => started || input || photo ? showDialog("reset") : reset()}>
            <Plus size={19} /><span>Trò chuyện mới</span>
          </button>
          <button className="icon" aria-label={dark ? "Chế độ sáng" : "Chế độ tối"}
            title={dark ? "Chế độ sáng" : "Chế độ tối"} onClick={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button className="icon" aria-label="Hướng dẫn sử dụng" title="Hướng dẫn sử dụng"
            onClick={() => showDialog("help")}><CircleHelp /></button>
        </div>
      </header>

      <main>
        {!started ? (
          <section className="welcome">
            <div className="mascot">
              <Image src="/navi.webp" width={220} height={220} alt="Robot giao thông Navi đang vẫy tay" priority unoptimized />
            </div>
            <h1>Xin chào, mình là <span>Navi!</span></h1>
            <p>Mình có thể giúp bạn tra cứu luật giao thông và nhận diện biển báo.</p>
          </section>
        ) : (
          <div className="thread" role="log" aria-label="Cuộc trò chuyện" ref={thread}
            onScroll={({ currentTarget: el }) => {
              autoScroll.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}>
            {messages.map((message, index) => {
              const pending = loading && index === messages.length - 1;
              return (
                <article key={index} className={message.role}>
                  {message.role === "assistant" && (
                    <Image src="/navi.webp" width={46} height={46} alt="Navi" unoptimized />
                  )}
                  <div className="message">
                    {message.photo && <SignImage file={message.photo} signs={message.signs} />}
                    {pending && !message.content ? (
                      <p className="pending">
                        {messages.at(-2)?.photo ? "Đang nhận diện biển báo" : "Đang tra cứu điều luật"}
                        <span>…</span>
                      </p>
                    ) : message.role === "assistant" && !message.error ? (
                      <Answer text={message.content} />
                    ) : <p className={message.error ? "error" : ""}>{message.content}</p>}
                    {message.role === "assistant" && !message.error && !pending && <CopyAnswer text={message.content} />}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="workspace">
          <form className="composer" onSubmit={(e) => { e.preventDefault(); void sendMessage(); }}>
            {photo ? (
              <div className="preview">
                <SignImage file={photo} preview />
                <div><strong>{photo.name}</strong><p>Gửi ảnh để nhận diện biển báo. Bạn có thể hỏi luật sau đó.</p></div>
                <button type="button" className="icon" aria-label="Bỏ ảnh" onClick={() => selectPhoto()}><X /></button>
              </div>
            ) : (
              <textarea ref={question} rows={2} value={input} aria-label="Câu hỏi"
                placeholder={started ? "Hỏi thêm về luật giao thông…" : "Bạn muốn hỏi gì về luật giao thông?"}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void sendMessage();
                  }
                }} />
            )}
            {photoError && <p className="error" role="alert">{photoError}</p>}
            <div className="tools">
              <input type="file" ref={fileInput} hidden accept={IMAGE_TYPES.join(",")}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) selectPhoto(file);
                  e.target.value = "";
                }} />
              <button type="button" className="attach" onClick={() => fileInput.current?.click()} disabled={loading}
                title="JPEG, PNG hoặc WebP, tối đa 5 MB" aria-label={photo ? "Đổi ảnh biển báo" : "Chọn ảnh biển báo"}>
                <ImagePlus size={19} /> {photo ? "Đổi ảnh" : "Ảnh biển báo"}
              </button>
              {loading ? (
                <button type="button" className="send" aria-label="Dừng trả lời" title="Dừng trả lời"
                  onClick={() => request.current?.abort()}><Square size={15} fill="currentColor" /></button>
              ) : (
                <button type="submit" className="send" aria-label="Gửi" title="Gửi" disabled={!photo && !input.trim()}>
                  <ArrowUp size={24} strokeWidth={2.4} />
                </button>
              )}
            </div>
          </form>
          {!started && !photo && <Suggestions onAsk={sendMessage} />}
        </div>
      </main>
      <footer><ShieldCheck size={16} /> Thông tin chỉ mang tính tham khảo. Hãy kiểm tra văn bản pháp luật hiện hành.</footer>

      <dialog ref={modal} aria-labelledby="dialog-title">
        <button type="button" className="icon close" aria-label="Đóng" onClick={() => modal.current?.close()}><X /></button>
        {dialog === "help" ? (
          <>
            <h2 id="dialog-title">Trò chuyện cùng Navi</h2>
            <h3>Tra cứu luật</h3>
            <p>Nhập câu hỏi hoặc chọn một gợi ý để gửi ngay. Nêu rõ loại xe và tình huống để Navi tìm đúng điều khoản. Nhấn Shift + Enter để xuống dòng.</p>
            <h3>Nhận diện biển báo</h3>
            <p>Chọn “Ảnh biển báo” rồi gửi một ảnh tĩnh JPEG, PNG hoặc WebP tối đa 5 MB và 16 triệu điểm ảnh. Navi chỉ nhận diện loại biển. Hãy kiểm tra trực tiếp các con số trên biển.</p>
            <h3>Lịch sử trò chuyện</h3>
            <p>Tin nhắn chỉ được giữ trên giao diện đến khi bạn tải lại trang hoặc bắt đầu cuộc trò chuyện mới.</p>
          </>
        ) : (
          <>
            <h2 id="dialog-title">Trò chuyện mới?</h2>
            <p>Tin nhắn, ảnh và nội dung đang soạn trong cuộc trò chuyện này sẽ bị xóa.</p>
            <div className="confirm">
              <button onClick={() => modal.current?.close()}>Hủy</button>
              <button onClick={reset}>Bắt đầu mới</button>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
