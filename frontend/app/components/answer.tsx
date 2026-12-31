import { useState } from "react";
import { Check, Copy } from "lucide-react";

// Keep model output as React text, including while Markdown is still streaming.
export function Answer({ text }: { text: string }) {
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

export function CopyAnswer({ text }: { text: string }) {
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
