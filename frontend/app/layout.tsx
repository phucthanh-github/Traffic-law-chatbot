import type { Metadata } from "next";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Navi AI · Trợ lý luật giao thông Việt Nam",
  description: "Tra cứu luật giao thông đường bộ Việt Nam và nhận diện biển báo từ ảnh cùng Navi.",
  icons: { icon: "/road.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
