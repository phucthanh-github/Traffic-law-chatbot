import { chatUrl } from "./api-url";
import type { Detection } from "./traffic-signs";

export type Message = {
  role: "user" | "assistant";
  content: string;
  photo?: File;
  signs?: Detection[];
  error?: boolean;
};

export async function streamChat(question: string, messages: Message[], signal: AbortSignal, append: (text: string) => void) {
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
