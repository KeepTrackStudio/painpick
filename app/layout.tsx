import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://painpick.vercel.app'),
  title: {
    default: 'PainPick KR | 한국 시장 불편함 데이터 & 1인 개발 아이템 발굴',
    template: '%s | PainPick KR',
  },
  description: '직장인, 자영업자, 온라인 셀러의 실제 불만 데이터를 자동 수집·분석해 검증할 만한 SaaS 아이디어와 해결책을 제공합니다.',
  openGraph: {
    siteName: 'PainPick KR',
    title: 'PainPick KR | 한국 시장 불편함 데이터 & 1인 개발 아이템 발굴',
    description: '실제 시장에서 반복되는 불편함 데이터와 1인 개발 아이템 인사이트',
    url: 'https://painpick.vercel.app',
    type: 'website',
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
