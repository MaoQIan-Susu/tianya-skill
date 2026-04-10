import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "tianya-skill",
  description: "MVP console for training, draft confirmation, and safe execution"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
