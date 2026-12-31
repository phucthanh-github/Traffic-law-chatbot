import { useEffect, useRef } from "react";
import type { Detection } from "../lib/traffic-signs";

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
