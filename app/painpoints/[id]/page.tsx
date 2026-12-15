'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import { ClusteredPainPoint, PainPoint } from '@/types/painpoint';
import { clusterPainPoints } from '@/utils/clustering';
import { AFFILIATE_ADS } from '@/config/affiliates';
import { trackAdClick } from '@/utils/tracking';
import {
  DAILY_FREE_PRO_LIMIT,
  generatePromptByPlan,
} from '@/utils/promptGenerator';
import { recordProUsage } from '@/utils/proUsage';

const ADMIN_EMAIL = 'oyc2902@gmail.com';

export default function PainPointDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = typeof params?.id === 'string' ? params.id : '';

  const [items, setItems] = useState<PainPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [lastCopiedIsPro, setLastCopiedIsPro] = useState(true);
  const [userPlan, setUserPlan] = useState<'free' | 'pending' | 'pro'>('free');

  useEffect(() => {
    async function fetchAll() {
      setLoading(true);
      const { data, error } = await supabase
        .from('pain_points')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setItems(data as PainPoint[]);
      }
      setLoading(false);
    }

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

    fetchAll();
    checkUserPlan();
  }, []);

  // 전체 데이터를 클러스터링한 뒤 현재 id에 해당하는 클러스터(또는 단건) 탐색
  const clusteredList = useMemo(() => clusterPainPoints(items), [items]);

  const targetCluster: ClusteredPainPoint | undefined = useMemo(() => {
    if (!id) return undefined;
    // 1. 대표 ID로 일치하는 클러스터 찾기
    const directMatch = clusteredList.find((c) => c.id === id);
    if (directMatch) return directMatch;

    // 2. 클러스터 내부 묶인 원문 ID 중 일치하는 항목이 있는 클러스터 찾기
    return clusteredList.find((c) =>
      c.relatedItems?.some((rel) => rel.id === id)
    );
  }, [clusteredList, id]);

  // 같은 카테고리의 다른 추천 문제 3개
  const relatedCategoryItems = useMemo(() => {
    if (!targetCluster) return [];
    return clusteredList
      .filter(
        (c) =>
          c.id !== targetCluster.id && c.category === targetCluster.category
      )
      .slice(0, 3);
  }, [clusteredList, targetCluster]);

  const handleCopyPrompt = async () => {
    if (!targetCluster) return;

    const result = generatePromptByPlan(targetCluster, userPlan);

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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-900" />
          <div className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70" />
          <div className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/70" />
        </div>
      </div>
    );
  }

  if (!targetCluster) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 text-center text-slate-100">
        <p className="mb-2 text-lg font-bold text-slate-200">
          해당 페인포인트 데이터를 찾을 수 없습니다.
        </p>
        <p className="mb-6 text-xs text-slate-400">
          삭제되었거나 잘못된 경로입니다.
        </p>
        <Link
          href="/"
          className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-500"
        >
          ← 메인 탐색 보드로 돌아가기
        </Link>
      </div>
    );
  }

  const cleanSummary = targetCluster.problem_summary.replace(
    '[💰유료의향] ',
    ''
  );
  const evidenceList =
    targetCluster.relatedItems && targetCluster.relatedItems.length > 0
      ? targetCluster.relatedItems
      : [targetCluster];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 상단 네비게이션 */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <span>← 뒤로가기</span>
          </button>

          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-extrabold text-white"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-black text-white">
              P
            </span>
            <span>
              PainPick <span className="text-xs text-indigo-400">KR</span>
            </span>
          </Link>

          <button
            onClick={handleCopyPrompt}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-indigo-600 text-white hover:bg-indigo-500'
            }`}
          >
            {copied
              ? lastCopiedIsPro
                ? '✅ Pro Plan 보고서 복사 완료!'
                : '✅ Free Plan 보고서 복사 완료!'
              : '📋 프롬프트 복사'}
          </button>
        </div>
      </header>

      {/* 상세 분석 본문 */}
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        {/* 1. 핵심 문제 & 지표 요약 히어로 박스 */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-indigo-500/20 px-2.5 py-1 text-xs font-bold text-indigo-300">
              {targetCluster.category}
            </span>
            {targetCluster.keyword && (
              <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300">
                #{targetCluster.keyword}
              </span>
            )}
            {targetCluster.clusterCount > 1 && (
              <span className="rounded-md bg-rose-500/20 px-2.5 py-1 text-xs font-bold text-rose-300">
                🔥 유사 불만 {targetCluster.clusterCount}건 동시 포착
              </span>
            )}
            {targetCluster.hasPaidIntentInCluster && (
              <span className="rounded-md bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                💰 유료 결제 의향 감지됨
              </span>
            )}
          </div>

          <h1 className="mb-6 text-xl font-extrabold leading-snug text-white sm:text-2xl">
            “{cleanSummary}”
          </h1>

          {/* 수요 검증 요약 지표 3칸 */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                반복 수요 빈도
              </div>
              <div className="mt-1 text-base font-extrabold text-rose-400">
                총 {targetCluster.clusterCount}건 언급
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                수익화 신호
              </div>
              <div className="mt-1 text-base font-extrabold text-amber-300">
                {targetCluster.hasPaidIntentInCluster
                  ? '유료 지불 의사 있음'
                  : '문제 해결 니즈 높음'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
              <div className="text-[11px] font-medium text-slate-400">
                최근 포착일
              </div>
              <div className="mt-1 text-base font-extrabold text-slate-200">
                {new Date(targetCluster.created_at).toLocaleDateString('ko-KR')}
              </div>
            </div>
          </div>

          {/* AI 추천 MVP 솔루션 박스 */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-5">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-emerald-400">
              <span>💡 AI 추천 마이크로 SaaS / 웹 툴 해결 아이디어</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
              {targetCluster.tool_idea}
            </p>
          </div>

          {/* 하단 대형 액션 버튼 (프롬프트 복사) */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={handleCopyPrompt}
              className={`flex-1 rounded-xl py-3.5 text-sm font-extrabold shadow-lg transition ${
                copied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 text-white shadow-indigo-600/25 hover:bg-indigo-500'
              }`}
            >
              {copied
                ? lastCopiedIsPro
                  ? '✅ Pro Plan 보고서 복사 완료!'
                  : '✅ Free Plan 보고서 복사 완료!'
                : '📋 AI 개발 개요서(PRD) & 프로토타입 프롬프트 복사하기'}
            </button>
          </div>

          {/* 복사 직후 안내 (일일 무료 3회 소진 시 Pro 플랜 유도 + 제휴 파트너 안내) */}
          {copied && (
            <div className="mt-3 space-y-2 rounded-xl border border-indigo-500/30 bg-indigo-950/40 p-3.5 text-xs text-slate-300">
              {!lastCopiedIsPro && userPlan !== 'pro' && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 text-amber-300">
                  <span>
                    ✅ <strong>Free Plan 보고서 복사 완료!</strong> (일일 무료 Pro 체험 {DAILY_FREE_PRO_LIMIT}회 소진)
                  </span>
                  <Link
                    href="/"
                    className="rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400"
                  >
                    👑 Pro 플랜으로 무제한 프롬프트 복사하기 →
                  </Link>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span>⚡ {AFFILIATE_ADS.promptAction.text}</span>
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
                  className="font-bold text-indigo-400 underline hover:text-indigo-300"
                >
                  {AFFILIATE_ADS.promptAction.linkLabel}
                </a>
              </div>
            </div>
          )}
        </section>

        {/* 2. 수집된 실제 불만 원문 리스트 (클러스터 근거 데이터) */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-white">
              📌 포착된 실제 사용자 불만 원문 ({evidenceList.length}건)
            </h2>
            <span className="text-xs text-slate-400">
              클릭 시 원본 게시글로 이동
            </span>
          </div>

          <div className="space-y-3">
            {evidenceList.map((evidence, index) => (
              <a
                key={evidence.id || index}
                href={evidence.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-indigo-500/50 hover:bg-slate-950"
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-semibold text-indigo-400">
                    사례 #{index + 1} · {evidence.category}
                  </span>
                  <span>
                    {new Date(evidence.created_at).toLocaleDateString('ko-KR')}{' '}
                    ↗
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-100 group-hover:text-indigo-300">
                  {evidence.source_title}
                </p>
                {evidence.problem_summary !== targetCluster.problem_summary && (
                  <p className="mt-1.5 text-xs text-slate-400">
                    요약: {evidence.problem_summary.replace('[💰유료의향] ', '')}
                  </p>
                )}
              </a>
            ))}
          </div>
        </section>

        {/* 3. 같은 카테고리의 다른 페인포인트 추천 */}
        {relatedCategoryItems.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-extrabold text-slate-300">
              🔍 ‘{targetCluster.category}’ 분야의 다른 불편함도 살펴보세요
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {relatedCategoryItems.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/painpoints/${rel.id}`}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-indigo-500/50"
                >
                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5">
                      {rel.clusterCount > 1 && (
                        <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                          🔥 {rel.clusterCount}건
                        </span>
                      )}
                      {rel.hasPaidIntentInCluster && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          💰 유료의향
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 text-xs font-bold text-slate-100">
                      {rel.problem_summary.replace('[💰유료의향] ', '')}
                    </p>
                  </div>
                  <span className="mt-3 text-[11px] font-semibold text-indigo-400">
                    상세 분석 보기 →
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}