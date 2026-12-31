import { useEffect, useRef } from "react";
import { chatUrl } from "./api-url";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export type Detection = {
  label: string;
  name: string | null;
  confidence: number;
  box: [number, number, number, number];
};

export async function recognizeSigns(file: File, signal?: AbortSignal): Promise<Detection[]> {
  const response = await fetch(`${chatUrl}/signs`, {
    method: "POST",
    body: file,
    signal,
  });
  if (response.status === 413) throw new Error("Ảnh quá lớn. Hãy giảm kích thước ảnh.");
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Không thể nhận diện ảnh.");
  return data.detections;
}

export function describeSigns(signs: Detection[]): string {
  if (!signs.length) {
    return "Mình chưa nhận diện được biển báo nào trong ảnh. Bạn thử chụp gần hơn, đủ sáng và lấy trọn biển nhé.";
  }
  const lines = signs.map(({ name, label, confidence }, index) => {
    const number = signs.length > 1 ? `${index + 1}. ` : "";
    const score = Math.round(confidence * 100);
    return `${number}${name ?? "Chưa xác minh được tên biển"} (${label}) · Độ tin cậy ${score}%`;
  });
  if (signs.some(({ label }) => ["P-106b", "P-115", "P-117", "P-127"].includes(label))) {
    lines.push("Mình chỉ nhận diện loại biển. Bạn hãy kiểm tra trực tiếp con số ghi trên biển.");
  }
  return lines.join("\n");
}

export function SignImage({ file, signs, preview = false }: {
  file: File;
  signs?: Detection[];
  preview?: boolean;
}) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="relative w-fit max-w-full overflow-hidden rounded-lg bg-black/20">
      {/* Blob URLs are local to the browser and cannot use server optimization. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} alt={preview ? "Ảnh xem trước" : "Ảnh biển báo đã gửi"}
        className={preview ? "size-16 object-contain" : "block w-auto max-w-full max-h-72"} />
      {signs?.map(({ box: [x1, y1, x2, y2], label }, i) => (
        <div key={i} title={label} className="absolute border-2 border-amber-300"
          style={{
            left: `${100 * x1}%`, top: `${100 * y1}%`,
            width: `${100 * (x2 - x1)}%`, height: `${100 * (y2 - y1)}%`,
          }}>
          {signs.length > 1 && (
            <span className="absolute top-0 left-0 bg-amber-300 text-xs font-bold text-black px-1">{i + 1}</span>
          )}
        </div>
      ))}
    </div>
  );
}
