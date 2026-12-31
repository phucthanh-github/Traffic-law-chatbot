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
