import Link from 'next/link';

/** 블로그 목록/글 페이지 공통 상단 내비게이션과 푸터 */
export default function BlogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white text-gray-900">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white">
              P
            </span>
            <span className="text-base font-bold tracking-tight">
              PainPick <span className="text-xs font-medium text-indigo-600">KR</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1 text-sm font-semibold">
            <Link
              href="/"
              className="rounded-lg px-3 py-1.5 text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
            >
              실시간 보드
            </Link>
            <Link
              href="/blog"
              className="rounded-lg bg-indigo-50 px-3 py-1.5 text-indigo-700 transition hover:bg-indigo-100"
            >
              인사이트 블로그
            </Link>
          </nav>
        </div>
      </header>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-gray-200">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-gray-500">
          <span>© 2026 KeepTrackStudio · PainPick KR</span>
          <nav className="flex items-center gap-3 font-medium">
            <Link href="/" className="transition hover:text-gray-900">
              홈
            </Link>
            <Link href="/blog" className="transition hover:text-gray-900">
              블로그 목록
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
