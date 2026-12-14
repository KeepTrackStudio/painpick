'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';
import { ClusteredPainPoint, PainPoint } from '@/types/painpoint';
import { AFFILIATE_ADS } from '@/config/affiliates';
import {
  CATEGORIES,
  buildKeywordStats,
  clusterPainPoints,
} from '@/utils/clustering';
import { trackAdClick } from '@/utils/tracking';
import TopicAnalyticsDrawer from '@/components/TopicAnalyticsDrawer';
import PainPointCard from '@/components/PainPointCard';
import NewsletterBox from '@/components/NewsletterBox';
import AdminStatsModal from '@/components/AdminStatsModal';
import PricingModal from '@/components/PricingModal';

// 🔐 본인 구글 계정 이메일을 입력하면 로그인 시 관리자 통계 버튼이 자동으로 나타납니다
const ADMIN_EMAIL = 'oyc2902@gmail.com';
const BOOKMARK_STORAGE_KEY = 'painpick_bookmarks_v1';

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [userPlan, setUserPlan] = useState<'free' | 'pending' | 'pro'>('free');
  const [items, setItems] = useState<PainPoint[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [onlyPaidIntent, setOnlyPaidIntent] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'card' | 'compact'>('card');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isPricingOpen, setIsPricingOpen] = useState(false);

  const isAdmin = user?.email === ADMIN_EMAIL;

  // 구글 로그인 상태 감지
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 로그인 여부에 따라 클라우드(DB) 또는 로컬스토리지에서 찜 목록 로드
  useEffect(() => {
    const loadBookmarks = async () => {
      if (user) {
        const { data } = await supabase
          .from('bookmarks')
          .select('pain_point_id')
          .eq('user_id', user.id);
        if (data) {
          setBookmarkedIds(data.map((row) => row.pain_point_id));
        }
      } else {
        try {
          const saved = localStorage.getItem(BOOKMARK_STORAGE_KEY);
          setBookmarkedIds(saved ? JSON.parse(saved) : []);
        } catch {
          setBookmarkedIds([]);
        }
      }
    };

    loadBookmarks();
  }, [user]);

  // 로그인 유저의 Free / Pending / Pro 등급 로드
  useEffect(() => {
    const loadUserPlan = async () => {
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
    };

    loadUserPlan();
  }, [user]);

  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setIsAdminOpen(false);
    setUserPlan('free');
  };

  const toggleBookmark = async (id: string) => {
    const exists = bookmarkedIds.includes(id);
    const next = exists
      ? bookmarkedIds.filter((item) => item !== id)
      : [...bookmarkedIds, id];

    setBookmarkedIds(next);

    if (user) {
      if (exists) {
        await supabase
          .from('bookmarks')
          .delete()
          .eq('user_id', user.id)
          .eq('pain_point_id', id);
      } else {
        await supabase
          .from('bookmarks')
          .insert({ user_id: user.id, pain_point_id: id });
      }
    } else {
      try {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const fetchPainPoints = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('pain_points')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setItems(data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPainPoints();

    // 1분(60초)마다 최신 수집 데이터를 자동으로 불러옵니다 (백그라운드 무음 갱신)
    const intervalId = setInterval(async () => {
      const { data, error } = await supabase
        .from('pain_points')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setItems(data);
      }
    }, 60 * 1000);

    return () => clearInterval(intervalId);
  }, []);

  const handleCollectNow = async () => {
    setCollecting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const res = await fetch('/api/cron/collect', {
        headers: session?.access_token
          ? { Authorization: `Bearer ${session.access_token}` }
          : {},
      });
      const result = await res.json();
      if (result.success) {
        alert(`수집 완료! 새로 추가된 페인 포인트: ${result.inserted}개`);
        await fetchPainPoints();
      } else {
        alert('수집 실패: ' + (result.error || '알 수 없는 오류'));
      }
    } catch {
      alert('요청 중 오류가 발생했습니다.');
    } finally {
      setCollecting(false);
    }
  };

  const handleCopyPrompt = async (item: PainPoint | ClusteredPainPoint) => {
    const cleanProblem = item.problem_summary.replace('[💰유료의향] ', '');
    const clusterNote =
      'clusterCount' in item && item.clusterCount > 1
        ? `\n- 검증된 반복 수요: 동일/유사 불만 ${item.clusterCount}건 동시 포착됨`
        : '';

    const promptText = `당신은 시니어 풀스택 프로덕트 빌더입니다. 아래 한국 시장의 실제 사용자 페인포인트를 해결하는 마이크로 SaaS / 웹 툴 MVP 개요서(PRD)와 초기 구현 코드를 작성해 주세요.

[1. 타겟 및 핵심 문제 (Pain Point)]
- 카테고리: ${item.category} (${item.keyword || '일반'})
- 핵심 불편함: ${cleanProblem}${clusterNote}
- 참고 원문 제목: ${item.source_title}

[2. 제안된 솔루션 방향]
- ${item.tool_idea}

[3. 요청 사항]
1) 핵심 기능 3가지로 압축된 초간단 MVP 기획 개요서 (타겟 페르소나, 핵심 유저 플로우, 수익화 모델 포함)
2) Next.js (App Router) + Tailwind CSS 기반의 메인 UI 및 핵심 로직 프로토타입 코드
3) 초기 유저 50명을 모으기 위한 한국 커뮤니티 런칭 전략 한 줄 요약`;

    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      alert('클립보드 복사에 실패했습니다.');
    }
  };

  const clusteredItems = useMemo(() => clusterPainPoints(items), [items]);
  const top3GoldenItems = useMemo(
    () => clusteredItems.slice(0, 3),
    [clusteredItems]
  );
  const paidIntentTotalCount = useMemo(
    () => clusteredItems.filter((item) => item.hasPaidIntentInCluster).length,
    [clusteredItems]
  );
  const keywordStats = useMemo(() => buildKeywordStats(items), [items]);

  const filteredClusters = clusteredItems.filter((item) => {
    const raw = (item.keyword || '기타').trim();
    const normalizedKeyword = raw.length > 15 ? item.category || '기타' : raw;

    const matchBookmark = !onlyBookmarked || bookmarkedIds.includes(item.id);
    const matchPaid = !onlyPaidIntent || item.hasPaidIntentInCluster;
    const matchCategory =
      selectedCategory === '전체' || item.category === selectedCategory;
    const matchKeyword =
      !selectedKeyword ||
      (selectedKeyword === '기타 토픽'
        ? !keywordStats.slice(0, 6).some((k) => k.name === normalizedKeyword)
        : normalizedKeyword === selectedKeyword);
    const matchSearch =
      item.problem_summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tool_idea.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.source_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      normalizedKeyword.toLowerCase().includes(searchQuery.toLowerCase());

    return (
      matchBookmark &&
      matchPaid &&
      matchCategory &&
      matchKeyword &&
      matchSearch
    );
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-lg shadow-indigo-500/30">
              P
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  PainPick <span className="text-xs font-medium text-indigo-400">KR</span>
                </h1>
                <span className="rounded-full border border-slate-700/80 bg-slate-900 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  by <strong className="text-indigo-400">KeepTrackStudio</strong>
                </span>
              </div>
              <p className="text-xs text-slate-400">
                유사 불만 자동 클러스터링 &amp; 1인 개발 아이템 발굴 보드
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 관리자 본인 로그인 시에만 보이는 통계 버튼 */}
            {isAdmin && (
              <button
                onClick={() => setIsAdminOpen(true)}
                className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500 hover:text-slate-950"
              >
                📈 수익/구독 통계
              </button>
            )}

            {/* Free / Pro 멤버십 안내 버튼 */}
            <button
              onClick={() => setIsPricingOpen(true)}
              className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300 transition hover:bg-amber-500 hover:text-slate-950"
            >
              {userPlan === 'pro' ? '👑 PRO 멤버' : '👑 Pro 플랜'}
            </button>

            <button
              onClick={() => setIsAnalyticsOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-indigo-500 hover:text-white"
            >
              <span>☰ 메뉴</span>
              {selectedKeyword && (
                <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] text-white">
                  ON
                </span>
              )}
            </button>

            {isAdmin && (
              <button
                onClick={handleCollectNow}
                disabled={collecting}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {collecting ? '수집 중...' : '+ 새로 수집'}
              </button>
            )}

            {/* 구글 로그인 / 프로필 버튼 */}
            {user ? (
              <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
                <span className="max-w-[110px] truncate text-xs font-medium text-slate-200">
                  {user.user_metadata?.full_name || user.email?.split('@')[0]}
                </span>
                <button
                  onClick={handleLogout}
                  className="text-[11px] text-slate-400 hover:text-rose-400"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleLogin}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-white px-3 py-2 text-xs font-bold text-slate-900 transition hover:bg-slate-200"
              >
                <span>G</span>
                <span>Google 로그인</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* 관리자 전용 통계 모달 */}
      {isAdmin && (
        <AdminStatsModal
          isOpen={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
        />
      )}

      {/* Free / Pro 멤버십 안내 및 신청 모달 */}
      <PricingModal
        isOpen={isPricingOpen}
        onClose={() => setIsPricingOpen(false)}
        user={user}
        currentPlan={userPlan}
        onLoginRequired={handleGoogleLogin}
        onPlanUpdated={setUserPlan}
      />

      {/* 전체 메뉴 & 토픽별 수요 점유율 슬라이드 드로어 */}
      <TopicAnalyticsDrawer
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        totalItemsCount={items.length}
        keywordStats={keywordStats}
        selectedKeyword={selectedKeyword}
        onSelectKeyword={setSelectedKeyword}
        userPlan={userPlan}
        onOpenPricing={() => setIsPricingOpen(true)}
      />

      {/* 메인 2단 레이아웃 */}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row lg:items-start">
        {/* 좌측 사이드바 */}
        <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-24 lg:w-80">
          <div className="rounded-2xl border border-indigo-500/50 bg-gradient-to-br from-indigo-950/80 via-slate-900 to-slate-900 p-5 shadow-xl shadow-indigo-950/30 transition hover:border-indigo-400">
            <div className="mb-3 flex items-center justify-between">
              <span className="rounded-md bg-indigo-500/20 px-2.5 py-1 text-[11px] font-bold tracking-wide text-indigo-300">
                {AFFILIATE_ADS.sidebarMain.badge}
              </span>
              <span className="text-[11px] font-medium text-emerald-400">
                ● Free Tier
              </span>
            </div>

            <a
              href={AFFILIATE_ADS.sidebarMain.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() =>
                trackAdClick(
                  'sidebarMain',
                  AFFILIATE_ADS.sidebarMain.partnerName,
                  AFFILIATE_ADS.sidebarMain.url
                )
              }
              className="group block"
            >
              <h2 className="text-base font-extrabold leading-snug text-white group-hover:text-indigo-300">
                {AFFILIATE_ADS.sidebarMain.title}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {AFFILIATE_ADS.sidebarMain.description}
              </p>

              <ul className="mt-3.5 space-y-1.5 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
                {AFFILIATE_ADS.sidebarMain.highlights.map((point) => (
                  <li key={point} className="flex items-center gap-1.5">
                    <span className="text-emerald-400">✓</span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-indigo-600/25 transition group-hover:bg-indigo-500">
                {AFFILIATE_ADS.sidebarMain.ctaText}
              </div>
            </a>
          </div>

          <NewsletterBox
            user={user}
            userPlan={userPlan}
            onOpenPricing={() => setIsPricingOpen(true)}
          />

          <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900 to-indigo-950/30 p-4 text-center">
            <div className="text-[11px] font-medium text-slate-400">
              Built &amp; Maintained by
            </div>
            <div className="mt-0.5 text-sm font-bold tracking-wide text-indigo-400">
              KeepTrackStudio 제공
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              {user
                ? '로그인됨 · 찜한 아이템이 계정에 안전하게 동기화됩니다.'
                : 'Google 로그인 시 찜한 아이템이 모든 기기에 동기화됩니다.'}
            </p>

            {/* 법적 고지 및 약관 링크 (첫 화면 좌측 고정 노출) */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
              <a
                href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-2 hover:text-white hover:underline"
              >
                이용약관
              </a>
              <span className="text-slate-700">·</span>
              <a
                href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-300 underline-offset-2 hover:text-white hover:underline"
              >
                개인정보처리방침
              </a>
              <span className="text-slate-700">·</span>
              <a
                href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-amber-300/90 underline-offset-2 hover:text-amber-200 hover:underline"
              >
                환불규정
              </a>
            </div>
          </div>
        </aside>

        {/* 우측 메인 콘텐츠 영역 */}
        <main className="min-w-0 flex-1">
          {/* 🏆 오늘의 황금 아이템 TOP 3 큐레이션 보드 */}
          {!loading && top3GoldenItems.length > 0 && (
            <section className="mb-8 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-slate-900 to-indigo-500/10 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-amber-300">
                    🏆 AI 추천 오늘의 황금 아이템 TOP 3
                  </h2>
                  <p className="text-xs text-slate-400">
                    유료 결제 의향과 반복 수요 빈도를 종합해 지금 당장 MVP로 만들면 가장 승산 높은 3가지입니다.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {top3GoldenItems.map((topItem, index) => {
                  const isCopied = copiedId === topItem.id;
                  return (
                    <div
                      key={topItem.id}
                      className="flex flex-col justify-between rounded-xl border border-amber-500/25 bg-slate-950/80 p-4 shadow-lg"
                    >
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-1">
                          <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-black text-slate-950">
                            TOP {index + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            {topItem.clusterCount > 1 && (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                🔥 {topItem.clusterCount}건 중복수요
                              </span>
                            )}
                            {topItem.hasPaidIntentInCluster && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                💰 유료의향
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="mb-2 line-clamp-2 text-sm font-bold text-slate-100">
                          “{topItem.problem_summary.replace('[💰유료의향] ', '')}”
                        </p>
                        <p className="mb-3 line-clamp-2 text-xs leading-relaxed text-emerald-300">
                          💡 {topItem.tool_idea}
                        </p>
                      </div>

                      <button
                        onClick={() => handleCopyPrompt(topItem)}
                        className={`w-full rounded-lg py-1.5 text-xs font-bold transition ${
                          isCopied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500 hover:text-slate-950'
                        }`}
                      >
                        {isCopied ? '✅ 복사됨!' : '📋 바로 개발 프롬프트 복사'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 검색창 & 카테고리 + 유료의향 + 찜 목록 필터 바 */}
          <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    selectedCategory === cat
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}

              <span className="mx-1 hidden h-4 w-px bg-slate-800 sm:inline-block" />

              <button
                onClick={() => setOnlyPaidIntent((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  onlyPaidIntent
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/25'
                    : 'border border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                <span>💰 유료의향만</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    onlyPaidIntent
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {paidIntentTotalCount}
                </span>
              </button>

              <button
                onClick={() => setOnlyBookmarked((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  onlyBookmarked
                    ? 'bg-yellow-400 text-slate-950 shadow-md shadow-yellow-400/25'
                    : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-yellow-400/50 hover:text-yellow-300'
                }`}
              >
                <span>⭐ 찜한 아이템</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    onlyBookmarked
                      ? 'bg-slate-950/20 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {bookmarkedIds.length}
                </span>
              </button>
            </div>

            <input
              type="text"
              placeholder="불만사항, 토픽, 툴 아이디어 검색..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none xl:w-64"
            />
          </div>

          {/* 활성 필터 & 뷰 전환 */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span>
                총 <span className="font-bold text-indigo-400">{filteredClusters.length}</span>개 핵심 문제 그룹
                <span className="ml-1 text-xs text-slate-500">
                  (원문 {items.length}건 압축)
                </span>
              </span>
              {onlyBookmarked && (
                <button
                  onClick={() => setOnlyBookmarked(false)}
                  className="rounded-lg bg-yellow-400/15 px-2.5 py-0.5 text-xs font-semibold text-yellow-300 hover:bg-yellow-400/25"
                >
                  ⭐ 찜 목록 ✕
                </button>
              )}
              {onlyPaidIntent && (
                <button
                  onClick={() => setOnlyPaidIntent(false)}
                  className="rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  💰 유료의향 ✕
                </button>
              )}
              {selectedKeyword && (
                <button
                  onClick={() => setSelectedKeyword(null)}
                  className="rounded-lg bg-indigo-500/15 px-2.5 py-0.5 text-xs text-indigo-300 hover:bg-indigo-500/25"
                >
                  #{selectedKeyword} ✕
                </button>
              )}
            </div>

            <div className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
              <button
                onClick={() => setViewMode('card')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === 'card'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                🃏 카드 뷰
              </button>
              <button
                onClick={() => setViewMode('compact')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === 'compact'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                ⚡ 한 줄 스캔
              </button>
            </div>
          </div>

          {/* 순수 콘텐츠 피드 */}
          {loading ? (
            <div className="py-20 text-center text-slate-400">데이터를 분석 및 클러스터링 중...</div>
          ) : filteredClusters.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-20 text-center">
              <p className="text-slate-400">조건에 맞는 페인 포인트가 없습니다.</p>
              <p className="mt-1 text-xs text-slate-500">
                필터를 해제하거나 &apos;+ 새로 수집&apos;을 눌러보세요.
              </p>
            </div>
          ) : viewMode === 'compact' ? (
            <div className="space-y-2.5">
              {filteredClusters.map((item) => {
                const isCopied = copiedId === item.id;
                const isBookmarked = bookmarkedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-4 py-3 transition hover:border-indigo-500/50 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] font-semibold text-indigo-400">
                          {item.category}
                        </span>
                        {item.clusterCount > 1 && (
                          <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                            🔥 {item.clusterCount}건 반복수요
                          </span>
                        )}
                        {item.hasPaidIntentInCluster && (
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-400">
                            💰 유료의향
                          </span>
                        )}
                        <span className="truncate text-sm font-bold text-slate-100">
                          {item.problem_summary.replace('[💰유료의향] ', '')}
                        </span>
                      </div>
                      <p className="truncate text-xs text-emerald-400">
                        💡 {item.tool_idea}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => toggleBookmark(item.id)}
                        className={`rounded-lg border px-2 py-1.5 text-xs ${
                          isBookmarked
                            ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                            : 'border-slate-700 text-slate-400 hover:text-amber-300'
                        }`}
                      >
                        {isBookmarked ? '⭐' : '☆'}
                      </button>
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-300 hover:border-indigo-400 hover:text-indigo-300"
                      >
                        원문 🔗
                      </a>
                      <button
                        onClick={() => handleCopyPrompt(item)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          isCopied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-indigo-600 text-white hover:bg-indigo-500'
                        }`}
                      >
                        {isCopied ? '✅ 복사됨' : '📋 프롬프트'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredClusters.map((item, idx) => (
                <Fragment key={item.id}>
                  <PainPointCard
                    item={item}
                    isCopied={copiedId === item.id}
                    isBookmarked={bookmarkedIds.includes(item.id)}
                    onToggleBookmark={toggleBookmark}
                    onCopyPrompt={handleCopyPrompt}
                    onSelectKeyword={setSelectedKeyword}
                  />

                  {idx === 2 && (
                    <div className="flex flex-col justify-between rounded-2xl border border-indigo-500/40 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 p-5 shadow-lg transition hover:border-indigo-400">
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-md bg-indigo-500/20 px-2.5 py-1 text-xs font-bold text-indigo-300">
                              {AFFILIATE_ADS.feedNative.categoryBadge}
                            </span>
                            <span className="rounded-md bg-slate-800 px-2 py-1 text-xs text-slate-300">
                              {AFFILIATE_ADS.feedNative.tag}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-indigo-400">
                            SPONSORED
                          </span>
                        </div>

                        <h2 className="mb-3 text-base font-bold leading-snug text-white">
                          {AFFILIATE_ADS.feedNative.title}
                        </h2>

                        <div className="mb-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3.5">
                          <div className="mb-1 text-xs font-bold text-indigo-300">
                            ⚡ 1인 개발자 추천 솔루션
                          </div>
                          <p className="text-sm leading-relaxed text-slate-300">
                            {AFFILIATE_ADS.feedNative.description}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-slate-800/80 pt-3">
                        <a
                          href={AFFILIATE_ADS.feedNative.url}
                          target="_blank"
                          rel="noopener noreferrer sponsored"
                          onClick={() =>
                            trackAdClick(
                              'feedNative',
                              AFFILIATE_ADS.feedNative.partnerName,
                              AFFILIATE_ADS.feedNative.url
                            )
                          }
                          className="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-500"
                        >
                          {AFFILIATE_ADS.feedNative.ctaText}
                        </a>
                      </div>
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          )}

          {/* 우측 메인 피드 최하단 푸터형 미니 제휴 카드 */}
          <footer className="mt-10 border-t border-slate-800/80 pt-6">
            <a
              href={AFFILIATE_ADS.bottom.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
              onClick={() =>
                trackAdClick(
                  'bottom',
                  AFFILIATE_ADS.bottom.partnerName,
                  AFFILIATE_ADS.bottom.url
                )
              }
              className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-4 py-3.5 transition hover:border-indigo-500/40 hover:bg-slate-900/80 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-center gap-2">
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                    {AFFILIATE_ADS.bottom.badge}
                  </span>
                  <span className="text-xs font-bold text-slate-200 group-hover:text-indigo-300">
                    {AFFILIATE_ADS.bottom.title}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  {AFFILIATE_ADS.bottom.description}
                </p>
              </div>
              <span className="shrink-0 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-indigo-400 transition group-hover:bg-indigo-600 group-hover:text-white">
                {AFFILIATE_ADS.bottom.ctaText}
              </span>
            </a>

            <div className="mt-6 flex flex-col items-center justify-between gap-2 text-xs text-slate-500 sm:flex-row">
              <div>© 2026 KeepTrackStudio · PainPick KR</div>
              <div className="flex items-center gap-3">
                <a
                  href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-slate-300"
                >
                  이용약관
                </a>
                <span>·</span>
                <a
                  href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition hover:text-slate-300"
                >
                  개인정보처리방침
                </a>
                <span>·</span>
                <a
                  href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-slate-400 transition hover:text-amber-300"
                >
                  환불규정
                </a>
              </div>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}