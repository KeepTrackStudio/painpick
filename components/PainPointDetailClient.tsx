'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import type { ClusteredPainPoint } from '@/types/painpoint';
import { AFFILIATE_ADS } from '@/config/affiliates';
import { trackAdClick } from '@/utils/tracking';
import { DAILY_FREE_PRO_LIMIT, generatePromptByPlan } from '@/utils/promptGenerator';
import { recordProUsage } from '@/utils/proUsage';
import { cleanSummary } from '@/utils/painpointSeo';

const ADMIN_EMAIL = 'oyc2902@gmail.com';

interface Props {
  cluster: ClusteredPainPoint;
  relatedClusters: ClusteredPainPoint[];
}

export default function PainPointDetailClient({ cluster, relatedClusters }: Props) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [lastCopiedIsPro, setLastCopiedIsPro] = useState(true);
  const [userPlan, setUserPlan] = useState<'free' | 'pending' | 'pro'>('free');

  useEffect(() => {
    async function checkUserPlan() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const user = session?.user;

      if (!user) {
        setUserPlan('free');
        return;
      }
      if (user.email === ADMIN_EMAIL) {
        setUserPlan('pro');
        return;
      }
      const { data } = await supabase
        .from('user_plans')
        .select('plan')
        .eq('user_id', user.id)
        .maybeSingle();

      setUserPlan((data?.plan as 'free' | 'pending' | 'pro') || 'free');
    }

    checkUserPlan();
  }, []);

  const handleCopyPrompt = async () => {
    const result = generatePromptByPlan(cluster, userPlan);

    try {
      await navigator.clipboard.writeText(result.promptText);
      if (userPlan === 'pro') {
        recordProUsage('prompt_copy');
      }
      setLastCopiedIsPro(result.isProQuality);
      setCopied(true);
      setTimeout(() => setCopied(false), 5000);
    } catch {
      alert('클립보드 복사에 실패했습니다.');
    }
  };

  const summary = cleanSummary(cluster.problem_summary);
  const evidenceList =
    cluster.relatedItems && cluster.relatedItems.length > 0
      ? cluster.relatedItems
      : [cluster];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#191817]">
      {/* 상단 네비게이션 */}
      <header className="sticky top-0 z-20 border-b border-[#E4E1D8] bg-[#FAF9F6]/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-[#45423A] transition hover:border-[#E4E1D8] hover:text-[#191817]"
          >
            <span>← 뒤로가기</span>
          </button>

          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-bold text-[#191817]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#191817] text-xs font-bold text-white">
              P
            </span>
            <span>
              PainPick <span className="text-xs text-[#A03A17]">KR</span>
            </span>
          </Link>

          <button
            onClick={handleCopyPrompt}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              copied
                ? 'bg-[#2F6B4F] text-white'
                : 'bg-[#191817] text-white hover:bg-[#B3401E]'
            }`}
          >
            {copied
              ? lastCopiedIsPro
                ? 'Pro 보고서 복사 완료'
                : '기본 보고서 복사 완료'
              : '프롬프트 복사'}
          </button>
        </div>
      </header>

      {/* 상세 분석 본문 */}
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {/* 1. 핵심 문제 & 지표 요약 히어로 박스 */}
        <section className="rounded-lg border border-[#E4E1D8] bg-white p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#FBF3EE] px-2.5 py-1 text-xs font-bold text-[#A03A17]">
              {cluster.category}
            </span>
            {cluster.keyword && (
              <span className="rounded-md bg-[#F1EEE6] px-2.5 py-1 text-xs font-medium text-[#45423A]">
                #{cluster.keyword}
              </span>
            )}
            {cluster.clusterCount > 1 && (
              <span className="rounded-md bg-[#F7E8E0] px-2.5 py-1 text-xs font-bold text-[#A03A17]">
                유사 불만 {cluster.clusterCount}건 동시 포착
              </span>
            )}
            {cluster.hasPaidIntentInCluster && (
              <span className="rounded-md bg-[#F7E8E0] px-2.5 py-1 text-xs font-bold text-[#A03A17]">
                유료 결제 의향 감지됨
              </span>
            )}
          </div>

          <h1 className="mb-6 text-xl font-bold leading-snug text-[#191817] sm:text-2xl">
            “{summary}”
          </h1>

          {/* 수요 검증 요약 지표 3칸 */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-3.5">
              <div className="text-[11px] font-medium text-[#6E6A5E]">
                반복 수요 빈도
              </div>
              <div className="mt-1 text-base font-bold text-[#A03A17]">
                총 {cluster.clusterCount}건 언급
              </div>
            </div>
            <div className="rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-3.5">
              <div className="text-[11px] font-medium text-[#6E6A5E]">
                수익화 신호
              </div>
              <div className="mt-1 text-base font-bold text-[#A03A17]">
                {cluster.hasPaidIntentInCluster
                  ? '유료 지불 의사 있음'
                  : '문제 해결 니즈 높음'}
              </div>
            </div>
            <div className="rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-3.5">
              <div className="text-[11px] font-medium text-[#6E6A5E]">
                최근 포착일
              </div>
              <div className="mt-1 text-base font-bold text-[#191817]">
                {new Date(cluster.created_at).toLocaleDateString('ko-KR')}
              </div>
            </div>
          </div>

          {/* AI 추천 MVP 솔루션 박스 */}
          <div className="rounded-md border border-[#BCD2C4] bg-[#E7F0EA] p-5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#2F6B4F]">
              <span>추천 해결 툴 아이디어</span>
            </div>
            <p className="text-sm leading-relaxed text-[#191817] sm:text-base">
              {cluster.tool_idea}
            </p>
          </div>

          {/* 하단 대형 액션 버튼 (프롬프트 복사) */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={handleCopyPrompt}
              className={`flex-1 rounded-md py-3.5 text-sm font-extrabold shadow-lg transition ${
                copied
                  ? 'bg-[#2F6B4F] text-white'
                  : 'bg-[#191817] text-white hover:bg-[#B3401E]'
              }`}
            >
              {copied
                ? lastCopiedIsPro
                  ? 'Pro 보고서 복사 완료'
                  : '기본 보고서 복사 완료'
                : 'AI 개발 개요서(PRD) & 프로토타입 프롬프트 복사하기'}
            </button>
          </div>

          {/* 복사 직후 안내 (일일 무료 3회 소진 시 Pro 플랜 유도 + 제휴 파트너 안내) */}
          {copied && (
            <div className="mt-3 space-y-2 rounded-md border border-[#E3C2B0] bg-[#FBF3EE] p-3.5 text-xs text-[#45423A]">
              {!lastCopiedIsPro && userPlan !== 'pro' && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E1D8] pb-2 text-[#A03A17]">
                  <span>
                    <strong>기본 보고서 복사 완료</strong> (일일 무료 Pro 체험 {DAILY_FREE_PRO_LIMIT}회 소진)
                  </span>
                  <Link
                    href="/"
                    className="rounded-md bg-[#B3401E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#97340F]"
                  >
                    Pro 플랜으로 무제한 프롬프트 복사하기 →
                  </Link>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  <span className="mr-1 rounded bg-[#F7E8E0] px-1.5 py-0.5 text-[10px] font-bold text-[#A03A17]">
                    광고
                  </span>
                  {AFFILIATE_ADS.promptAction.text}
                </span>
                <a
                  href={AFFILIATE_ADS.promptAction.url}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={() =>
                    trackAdClick(
                      'promptAction',
                      AFFILIATE_ADS.promptAction.partnerName,
                      AFFILIATE_ADS.promptAction.url
                    )
                  }
                  className="font-bold text-[#A03A17] underline hover:text-[#A03A17]"
                >
                  {AFFILIATE_ADS.promptAction.linkLabel}
                </a>
              </div>
            </div>
          )}
        </section>

        {/* 2. 수집된 실제 불만 원문 리스트 (클러스터 근거 데이터) */}
        <section className="rounded-lg border border-[#E4E1D8] bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#191817]">
              포착된 실제 사용자 불만 원문 ({evidenceList.length}건)
            </h2>
            <span className="text-xs text-[#6E6A5E]">클릭 시 원본 게시글로 이동</span>
          </div>

          <div className="space-y-3">
            {evidenceList.map((evidence, index) => (
              <a
                key={evidence.id || index}
                href={evidence.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-4 transition hover:border-[#E3C2B0] hover:bg-[#FAF9F6]"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-[#6E6A5E]">
                  <span className="font-semibold text-[#A03A17]">
                    사례 #{index + 1} · {evidence.category}
                  </span>
                  <span>
                    {new Date(evidence.created_at).toLocaleDateString('ko-KR')} ↗
                  </span>
                </div>
                <p className="text-sm font-bold text-[#191817] group-hover:text-[#A03A17]">
                  {evidence.source_title}
                </p>
                {evidence.problem_summary !== cluster.problem_summary && (
                  <p className="mt-1.5 text-xs text-[#6E6A5E]">
                    요약: {cleanSummary(evidence.problem_summary)}
                  </p>
                )}
              </a>
            ))}
          </div>
        </section>

        {/* 3. 같은 카테고리의 다른 페인포인트 추천 */}
        {relatedClusters.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-[#45423A]">
              ‘{cluster.category}’ 분야의 다른 불편함도 살펴보세요
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {relatedClusters.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/painpoints/${rel.id}`}
                  className="flex flex-col justify-between rounded-md border border-[#E4E1D8] bg-white p-4 transition hover:border-[#D2CEC2]"
                >
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5">
                      {rel.clusterCount > 1 && (
                        <span className="rounded bg-[#F7E8E0] px-1.5 py-0.5 text-[10px] font-bold text-[#A03A17]">
                          {rel.clusterCount}건
                        </span>
                      )}
                      {rel.hasPaidIntentInCluster && (
                        <span className="rounded bg-[#F7E8E0] px-1.5 py-0.5 text-[10px] font-bold text-[#A03A17]">
                          유료의향
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 text-xs font-bold text-[#191817]">
                      {cleanSummary(rel.problem_summary)}
                    </p>
                  </div>
                  <span className="mt-3 text-[11px] font-semibold text-[#A03A17]">
                    상세 분석 보기 →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 4. 후원 안내 */}
        <footer className="flex flex-col items-center justify-between gap-3 border-t border-[#E4E1D8] pt-6 text-xs text-[#767264] sm:flex-row">
          <p>
            © 2026{" "}
            <a
              href="https://keeptrackstudio.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#6E6A5E] underline decoration-[#D2CEC2] underline-offset-2 transition hover:text-[#191817]"
            >
              KeepTrackStudio <span aria-hidden>↗</span>
              <span className="sr-only">소개 (새 창)</span>
            </a>{" "}
            · PainPick KR
          </p>
          <a
            href="https://buymeacoffee.com/keeptrackstudio"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4C9A8] bg-[#FBF3E4] px-3.5 py-1.5 text-xs font-bold text-[#8A5A1F] transition hover:border-[#C99A5B] hover:bg-[#F7E8D0] hover:text-[#6E4514]"
          >
            ☕ 커피 한 잔 후원하기 <span aria-hidden>↗</span>
            <span className="sr-only">(새 창)</span>
          </a>
        </footer>
      </main>
    </div>
  );
}
