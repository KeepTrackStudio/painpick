import Link from 'next/link';

/** 블로그 목록/글 페이지 공통 상단 내비게이션과 푸터 */
export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#191817]">
      <header className="sticky top-0 z-20 border-b border-[#E4E1D8] bg-[#FAF9F6]/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#191817] text-base font-bold text-white">
              P
            </span>
            <span className="text-base font-bold tracking-tight">
              PainPick <span className="text-xs font-medium text-[#A03A17]">KR</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-[#45423A] transition hover:bg-[#F1EEE6] hover:text-[#191817]"
            >
              실시간 보드
            </Link>
            <Link
              href="/blog"
              className="rounded-lg bg-[#F7E8E0] px-3 py-1.5 text-[#A03A17] transition hover:bg-[#F7E8E0]"
            >
              인사이트 블로그
            </Link>
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-[#E4E1D8]">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-[#767264]">
          <span>© 2026 KeepTrackStudio · PainPick KR</span>
          <nav className="flex flex-wrap items-center gap-3 font-medium">
            <Link href="/" className="transition hover:text-[#191817]">
              홈
            </Link>
            <Link href="/blog" className="transition hover:text-[#191817]">
              블로그 목록
            </Link>
            <Link href="/terms" className="transition hover:text-[#191817]">
              이용약관
            </Link>
            <Link href="/privacy" className="transition hover:text-[#191817]">
              개인정보처리방침
            </Link>
            <a
              href="https://buymeacoffee.com/keeptrackstudio"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-[#E4C9A8] bg-[#FBF3E4] px-3 py-1.5 text-xs font-bold text-[#8A5A1F] transition hover:border-[#C99A5B] hover:bg-[#F7E8D0] hover:text-[#6E4514]"
            >
              ☕ 커피 한 잔 후원하기 <span aria-hidden>↗</span>
              <span className="sr-only">(새 창)</span>
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
