import type { Metadata } from "next";
import { Nunito } from "next/font/google";
import "./globals.css";

const nunito = Nunito({
  variable: "--font-nunito",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Thamie Vocab — THAMIEMAVIS ECOSYSTEM",
  description:
    "Học gốc từ tiếng Anh và từ ghép Oxford 3000 theo phương pháp Mavis: âm thanh bựa, tách mảnh Lego và câu chuyện ngữ cảnh.",
  icons: {
    icon: "/images/thamiemavis-logo.png?v=2",
    shortcut: "/images/thamiemavis-logo.png?v=2",
    apple: "/images/thamiemavis-logo.png?v=2",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${nunito.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#FFFBF5] text-[#3E2723] font-sans selection:bg-[#E5A93C]/30">
        {children}
      </body>
    </html>
  );
}
