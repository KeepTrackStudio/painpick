import Link from 'next/link';

export default function PainPointNotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 text-center text-[#191817]">
      <p className="mb-2 text-lg font-bold text-[#191817]">
        해당 페인포인트 데이터를 찾을 수 없습니다.
      </p>
      <p className="mb-6 text-xs text-[#6E6A5E]">삭제되었거나 잘못된 경로입니다.</p>
      <Link
        href="/"
        className="rounded-md bg-[#191817] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#B3401E]"
      >
        ← 메인 탐색 보드로 돌아가기
      </Link>
    </div>
  );
}
