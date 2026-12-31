import { ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";

const topics = [
  {
    id: "signal",
    questions: ["Vượt đèn đỏ bị phạt bao nhiêu?", "Đèn vàng có được đi tiếp không?", "Rẽ phải khi đèn đỏ có được phép?"],
    icon: <>
      <rect x="17" y="2" width="26" height="57" rx="9" fill="url(#signal)" />
      {["#ff5043", "#ffbc14", "#1bd681"].map((color, index) =>
        <g key={color} transform={`translate(30 ${14 + 16.5 * index})`}>
          <circle r="7.3" fill="#101e38" /><circle r="6" fill={color} />
          <ellipse cx="-1.6" cy="-2.8" rx="3.2" ry="1.8" fill="#fff" opacity=".42" />
        </g>
      )}
    </>,
    colors: ["#607997", "#17273d"],
  },
  {
    id: "helmet",
    questions: ["Mức phạt khi không đội mũ bảo hiểm?", "Trẻ em mấy tuổi phải đội mũ bảo hiểm?", "Xe máy được chở tối đa mấy người?"],
    icon: <>
      <path d="M8 43Q13 4 43 18L58 31Q60 35 56 35L18 40Z" fill="#173480"/>
      <path d="M4 36C3 1 48 -2 54 28L34 31L25 50L9 46Q4 45 4 36" fill="url(#helmet)"/>
      <path d="M7 32Q7 11 26 9Q16 12 14 31" fill="white" opacity=".35"/>
      <path d="M26 48L35 31L53 28L57 47L52 51L30 46" fill="#80c9fa" opacity=".75" />
      <path d="M42 32L50 45L43 44L37 34" fill="#fff" opacity=".85" />
      <path d="M7 43L23 48L33 31L54 27" fill="none" stroke="#132d64" strokeWidth="5" strokeLinecap="round" />
      <circle cx="30" cy="34" r="6" fill="#19386a"/><circle cx="30" cy="34" r="3" fill="#98b3de"/>
    </>,
    colors: ["#56baff", "#1158ea"],
  },
  {
    id: "license",
    questions: ["Bằng lái hạng B được lái xe gì?", "Bằng lái xe có bao nhiêu điểm?", "Bao nhiêu tuổi được thi bằng A1?"],
    icon: <>
      <rect x="2" y="10" width="56" height="41" rx="6" fill="url(#license)"/>
      <path stroke="#b67420" strokeWidth="3" strokeLinecap="round" d="M32 26h18M32 33h18M32 40h10"/>
      <rect x="8" y="22" width="19" height="22" rx="3" fill="#fff4c9"/>
      <circle fill="#b67420" cx="17.5" cy="29" r="4.5"/>
      <path fill="#b67420" d="M10 42q1-15 15 0" />
      <path stroke="white" strokeWidth="3" strokeLinecap="round" d="M10 16h39" opacity=".75"/>
    </>,
    colors: ["#ffe496", "#ffaf22"],
  },
  {
    id: "speed",
    questions: ["Tốc độ tối đa trong khu dân cư?", "Ô tô chạy quá tốc độ bị phạt thế nào?", "Trên cao tốc cần giữ khoảng cách bao xa?"],
    icon: <>
      <circle cx="30" cy="30" r="27" fill="url(#speed)"/>
      <circle cx="30" cy="30" r="20.5" fill="#fff"/>
      <text x="30" y="39" textAnchor="middle" fontWeight="bold" fontFamily="Arial" fontSize="26" fill="#17263c">60</text>
    </>,
    colors: ["#ff6052", "#e41423"],
  },
];

export function Suggestions({ onAsk }: { onAsk: (question: string) => void }) {
  const [group, setGroup] = useState(0);
  return (
    <section className="suggestions" aria-label="Câu hỏi gợi ý">
      <div className="suggestions-heading">
        <h2><Sparkles size={19} /> Câu hỏi gợi ý</h2>
        <button onClick={() => setGroup((group + 1) % topics[0].questions.length)}>
          <RefreshCw size={15} /> Đổi gợi ý
        </button>
      </div>
      <div className="topics">
        {topics.map(({ id, icon, colors, questions }) => (
          <button key={id} onClick={() => onAsk(questions[group])}>
            <svg aria-hidden="true" viewBox="0 0 60 60" width="42" height="42">
              <defs>
                <linearGradient id={id} x2=".5" y2="1">
                  <stop stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} />
                </linearGradient>
              </defs>
              <g transform={id === "speed" ? undefined : "rotate(-9 30 30)"}>{icon}</g>
            </svg>
            <ArrowUpRight size={17} aria-hidden="true" />
            {questions[group]}
          </button>
        ))}
      </div>
    </section>
  );
}
