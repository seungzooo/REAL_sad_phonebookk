import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '전화번호부',
  description: '암호화 전화번호 관리 시스템',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
