'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';
import { ClusteredPainPoint, PainPoint } from '@/types/painpoint';
import { AFFILIATE_ADS } from '@/config/affiliates';
import {
  CATEGORIES,
  buildKeywordStats,
  clusterPainPoints,
  dedupePainPoints,
} from '@/utils/clustering';
import { trackAdClick } from '@/utils/tracking';
import {
  DAILY_FREE_PRO_LIMIT,
  generatePromptByPlan,
  getRemainingDailyProCount,
} from '@/utils/promptGenerator';
import { recordProUsage } from '@/utils/proUsage';
import TopicAnalyticsDrawer from '@/components/TopicAnalyticsDrawer';
import PainPointCard from '@/components/PainPointCard';
import NewsletterBox from '@/components/NewsletterBox';
import AdminStatsModal from '@/components/AdminStatsModal';
import PricingModal from '@/components/PricingModal';

const ADMIN_EMAIL = 'oyc2902@gmail.com';
// 한 번에 렌더링하는 그룹 수. 나머지는 '더 보기'로 이어서 본다.
const PAGE_SIZE = 24;
const BOOKMARK_STORAGE_KEY = 'painpick_bookmarks_v1';

// KeepTrackStudio의 다른 도구 (제품 간 상호 링크)
const STUDIO_TOOLS = [
  {
    name: 'SellerPass',
    description: '구매대행·위탁판매 셀러용 엑셀 변환',
    href: 'https://seller-pass.vercel.app/',
  },
  {
    name: 'SheetFlow',
    description: 'PDF 표를 엑셀·CSV로 변환',
    href: 'https://sheetflow-olive.vercel.app/',
  },
  {
    name: 'TaxMate',
    description: '홈택스 자료 공제 분류·부가세 계산',
    href: 'https://taxmate-jet.vercel.app/',
  },
];

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [userPlan, setUserPlan] = useState<'free' | 'pending' | 'pro'>('free');
  const [proExpiresAt, setProExpiresAt] = useState<string | null>(null);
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
  const [copyNotice, setCopyNotice] = useState<{
    isProQuality: boolean;
    remaining: number;
  } | null>(null);
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isPricingOpen, setIsPricingOpen] = useState(false);
  const [visibleState, setVisibleState] = useState({ key: '', count: PAGE_SIZE });

  const isAdmin = user?.email === ADMIN_EMAIL;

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
        .select('plan, pro_expires_at')
        .eq('user_id', user.id)
        .maybeSingle();

      if (
        data?.plan === 'pro' &&
        data?.pro_expires_at &&
        new Date(data.pro_expires_at) <= new Date()
      ) {
        // 30일 이용권 만료 시 자동으로 free 강등
        await supabase
          .from('user_plans')
          .update({
            plan: 'free',
            pro_expires_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id);

        setProExpiresAt(null);
        setUserPlan('free');
      } else {
        setUserPlan((data?.plan as 'free' | 'pending' | 'pro') || 'free');
        setProExpiresAt(data?.pro_expires_at ?? null);
      }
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
    const result = generatePromptByPlan(item, userPlan);

    try {
      await navigator.clipboard.writeText(result.promptText);
      if (userPlan === 'pro') {
        recordProUsage('prompt_copy');
      }
      setCopiedId(item.id);
      setCopyNotice({
        isProQuality: result.isProQuality,
        remaining: result.remainingDailyPro,
      });

      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } catch {
      alert('클립보드 복사에 실패했습니다.');
    }
  };

  const uniqueItems = useMemo(() => dedupePainPoints(items), [items]);
  const clusteredItems = useMemo(
    () => clusterPainPoints(uniqueItems),
    [uniqueItems]
  );
  const top3GoldenItems = useMemo(
    () => clusteredItems.slice(0, 3),
    [clusteredItems]
  );
  const paidIntentTotalCount = useMemo(
    () => clusteredItems.filter((item) => item.hasPaidIntentInCluster).length,
    [clusteredItems]
  );
  const keywordStats = useMemo(() => buildKeywordStats(uniqueItems), [uniqueItems]);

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
      item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      normalizedKeyword.toLowerCase().includes(searchQuery.toLowerCase());

    return (
      matchBookmark &&
      matchPaid &&
      matchCategory &&
      matchKeyword &&
      matchSearch
    );
  });

  const searchCategoryBreakdown = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const counts = new Map<string, number>();
    filteredClusters.forEach((item) => {
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [filteredClusters, searchQuery]);

  const totalSearchSimilarMentions = useMemo(
    () => filteredClusters.reduce((acc, cur) => acc + cur.clusterCount, 0),
    [filteredClusters]
  );

  // 검색/필터가 걸린 상태에서는 전체 기준 TOP 3가 결과와 섞여 보이지 않게 숨긴다.
  const isFiltering =
    searchQuery.trim() !== '' ||
    selectedCategory !== '전체' ||
    selectedKeyword !== null ||
    onlyPaidIntent ||
    onlyBookmarked;

  const filterKey = [
    searchQuery,
    selectedCategory,
    selectedKeyword ?? '',
    onlyPaidIntent,
    onlyBookmarked,
    viewMode,
  ].join('|');
  const visibleCount =
    visibleState.key === filterKey ? visibleState.count : PAGE_SIZE;
  const visibleClusters = filteredClusters.slice(0, visibleCount);
  const remainingCount = filteredClusters.length - visibleClusters.length;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('전체');
    setSelectedKeyword(null);
    setOnlyPaidIntent(false);
    setOnlyBookmarked(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#191817]">
      {/* 상단 헤더 (높이 슬림화) */}
      <header className="sticky top-0 z-20 border-b border-[#E4E1D8] bg-[#FAF9F6]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#191817] text-base font-bold text-white">
              P
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-[#191817]">
                  PainPick <span className="text-xs font-medium text-[#A03A17]">KR</span>
                </h1>
                <a
                  href="https://keeptrackstudio.github.io/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group hidden rounded-full border border-[#E4E1D8] bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-medium text-[#45423A] transition hover:border-[#E3C2B0] hover:text-[#191817] sm:inline-block"
                >
                  by <strong className="text-[#A03A17]">KeepTrackStudio</strong>
                  <span
                    aria-hidden
                    className="ml-0.5 inline-block text-[#767264] transition group-hover:translate-x-0.5 group-hover:text-[#A03A17]"
                  >
                    ↗
                  </span>
                  <span className="sr-only">소개 보기 (새 창)</span>
                </a>
              </div>
              <p className="hidden text-[11px] text-[#6E6A5E] md:block">
                한국 시장의 반복되는 불편함을 모은 데이터 보드
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <button
                onClick={() => setIsAdminOpen(true)}
                className="rounded-lg border border-[#BCD2C4] bg-[#E7F0EA] px-2.5 py-1.5 text-xs font-bold text-[#2F6B4F] transition hover:bg-[#26573F] hover:text-white"
              >
                수익/구독 통계
              </button>
            )}

            <Link
              href="/blog"
              className="rounded-lg border border-[#E3C2B0] bg-[#FBF3EE] px-2.5 py-1.5 text-xs font-bold text-[#A03A17] transition hover:bg-[#B3401E] hover:text-white"
            >
              인사이트 블로그
            </Link>

            <button
              onClick={() => setIsPricingOpen(true)}
              className="rounded-lg border border-[#E3C2B0] bg-[#F7E8E0] px-2.5 py-1.5 text-xs font-bold text-[#A03A17] transition hover:bg-[#B3401E] hover:text-white"
            >
              {userPlan === 'pro' ? 'PRO 멤버' : 'Pro 플랜'}
            </button>

            <button
              onClick={() => setIsAnalyticsOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-[#FAF9F6] px-2.5 py-1.5 text-xs font-semibold text-[#191817] transition hover:border-[#B3401E] hover:text-[#191817]"
            >
              <span>☰ 메뉴</span>
              {selectedKeyword && (
                <span className="rounded-full bg-[#191817] px-1.5 py-0.2 text-[10px] text-white">
                  ON
                </span>
              )}
            </button>

            {isAdmin && (
              <button
                onClick={handleCollectNow}
                disabled={collecting}
                className="rounded-lg bg-[#191817] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#B3401E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {collecting ? '수집 중...' : '+ 새로 수집'}
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-2 rounded-lg border border-[#E4E1D8] bg-[#FAF9F6] px-2.5 py-1">
                <span className="max-w-[110px] truncate text-xs font-medium text-[#191817]">
                  {user.user_metadata?.full_name || user.email?.split('@')[0]}
                </span>
                <button
                  onClick={handleLogout}
                  className="text-[11px] text-[#6E6A5E] hover:text-[#A03A17]"
                >
                  로그아웃
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleLogin}
                className="flex items-center gap-1.5 rounded-lg border border-[#E4E1D8] bg-white px-2.5 py-1.5 text-xs font-bold text-[#191817] transition hover:bg-[#F1EEE6]"
              >
                <span>G</span>
                <span>Google 로그인</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {isAdmin && (
        <AdminStatsModal
          isOpen={isAdminOpen}
          onClose={() => setIsAdminOpen(false)}
        />
      )}

      <PricingModal
        isOpen={isPricingOpen}
        onClose={() => setIsPricingOpen(false)}
        user={user}
        currentPlan={userPlan}
        proExpiresAt={proExpiresAt}
        onLoginRequired={handleGoogleLogin}
        onPlanUpdated={setUserPlan}
      />

      <TopicAnalyticsDrawer
        isOpen={isAnalyticsOpen}
        onClose={() => setIsAnalyticsOpen(false)}
        totalItemsCount={uniqueItems.length}
        keywordStats={keywordStats}
        selectedKeyword={selectedKeyword}
        onSelectKeyword={setSelectedKeyword}
        userPlan={userPlan}
        onOpenPricing={() => setIsPricingOpen(true)}
      />

      {/* 메인 2단 레이아웃 */}
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 px-4 py-4 sm:px-6 lg:flex-row lg:items-start">
        {/* 좌측 사이드바 (lg:w-64 유지, break-keep로 줄바꿈 자연스럽게 처리) */}
        <aside className="w-full shrink-0 space-y-3 break-keep lg:sticky lg:top-16 lg:w-64">
          <div className="rounded-md border border-[#E4E1D8] bg-white p-4 transition hover:border-[#D2CEC2]">
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded bg-[#FBF3EE] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#A03A17]">
                {AFFILIATE_ADS.sidebarMain.badge}
              </span>
              <span className="text-[10px] font-medium text-[#2F6B4F]">
                Free Tier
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
              <h2 className="text-xs font-bold leading-snug text-[#191817] group-hover:text-[#A03A17]">
                {AFFILIATE_ADS.sidebarMain.title}
              </h2>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[#45423A]">
                {AFFILIATE_ADS.sidebarMain.description}
              </p>

              <ul className="mt-2.5 space-y-1 border-t border-[#E4E1D8] pt-2 text-[11px] text-[#45423A]">
                {AFFILIATE_ADS.sidebarMain.highlights.slice(0, 2).map((point) => (
                  <li key={point} className="flex items-start gap-1.5">
                    <span className="text-[#2F6B4F]">✓</span>
                    <span className="leading-snug">{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-3 flex w-full items-center justify-center rounded-lg bg-[#191817] px-3 py-2 text-[11px] font-bold text-white transition group-hover:bg-[#B3401E]">
                {AFFILIATE_ADS.sidebarMain.ctaText}
              </div>
            </a>
          </div>

          <NewsletterBox
            user={user}
            userPlan={userPlan}
            onOpenPricing={() => setIsPricingOpen(true)}
          />

          <div className="rounded-md border border-[#E4E1D8] bg-white p-3 text-center">
            <div className="flex items-center justify-center gap-1.5 text-[11px]">
              <span className="text-[#6E6A5E]">by</span>
              <strong className="font-bold text-[#A03A17]">KeepTrackStudio</strong>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-[#6E6A5E]">
              {user
                ? '로그인됨 · 찜 목록 클라우드 동기화 중'
                : 'Google 로그인 시 찜 목록이 동기화됩니다.'}
            </p>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 border-t border-[#E4E1D8] pt-2 text-[10px] text-[#6E6A5E]">
              <a
                href="/terms"
                className="underline-offset-2 hover:text-[#191817] hover:underline"
              >
                이용약관
              </a>
              <span className="text-[#45423A]">·</span>
              <a
                href="/privacy"
                className="font-semibold text-[#45423A] underline-offset-2 hover:text-[#191817] hover:underline"
              >
                개인정보처리방침
              </a>
              <span className="text-[#45423A]">·</span>
              <a
                href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#A03A17] underline-offset-2 hover:text-[#A03A17] hover:underline"
              >
                환불규정
              </a>
            </div>
          </div>
        </aside>

        {/* 우측 메인 콘텐츠 영역 */}
        <main className="min-w-0 flex-1">
          {/* 검색창 & 필터 바 (컴팩트 높이로 첫 화면 문제 목록 노출 확보) */}
          <section className="mb-4 rounded-lg border border-[#E4E1D8] bg-white p-3.5 sm:p-4">
            <div className="relative">
              <svg aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#767264]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input
                type="text"
                placeholder="불편함, 토픽, 카테고리, 툴 아이디어 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-[#E4E1D8] bg-[#FAF9F6] py-2.5 pl-10 pr-20 text-sm text-[#191817] placeholder-[#96917F] transition focus:border-[#B3401E] focus:outline-none focus:ring-2 focus:ring-[#B3401E]/20"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg bg-[#F1EEE6] px-2 py-1 text-xs font-semibold text-[#45423A] hover:bg-[#E4E1D8]"
                >
                  초기화
                </button>
              )}
            </div>

            {!loading && searchQuery.trim() !== '' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-md border border-[#E3C2B0] bg-[#FBF3EE] px-3 py-2 text-xs">
                <span className="font-bold text-[#A03A17]">
                  ‘{searchQuery}’ {filteredClusters.length}개 그룹
                </span>
                <span className="rounded-md bg-[#F7E8E0] px-2 py-0.5 font-bold text-[#A03A17]">
                  유사 불만 총 {totalSearchSimilarMentions}건
                </span>
                {searchCategoryBreakdown.map(([cat, count]) => (
                  <button
                    key={cat}
                    onClick={() =>
                      setSelectedCategory((prev) => (prev === cat ? '전체' : cat))
                    }
                    className={`rounded-md px-2 py-0.5 font-semibold transition ${
                      selectedCategory === cat
                        ? 'bg-[#191817] text-white'
                        : 'bg-[#F1EEE6] text-[#45423A] hover:bg-[#E4E1D8]'
                    }`}
                  >
                    {cat} {count}건
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedCategory === cat
                      ? 'bg-[#191817] text-white'
                      : 'bg-[#FAF9F6] text-[#6E6A5E] hover:bg-[#F1EEE6] hover:text-[#191817]'
                  }`}
                >
                  {cat}
                </button>
              ))}

              <span className="mx-1 hidden h-4 w-px bg-[#F1EEE6] sm:inline-block" />

              <button
                onClick={() => setOnlyPaidIntent((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                  onlyPaidIntent
                    ? 'bg-[#B3401E] text-white'
                    : 'border border-[#E3C2B0] bg-[#F7E8E0] text-[#A03A17] hover:bg-[#F7E8E0]'
                }`}
              >
                <span>유료의향만</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    onlyPaidIntent
                      ? 'bg-[#FAF9F6] text-[#191817]'
                      : 'bg-[#F7E8E0] text-[#A03A17]'
                  }`}
                >
                  {loading ? '…' : paidIntentTotalCount}
                </span>
              </button>

              <button
                onClick={() => setOnlyBookmarked((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition ${
                  onlyBookmarked
                    ? 'bg-[#B3401E] text-white'
                    : 'border border-[#E4E1D8] bg-[#FAF9F6] text-[#45423A] hover:border-[#E3C2B0] hover:text-[#A03A17]'
                }`}
              >
                <span>⭐ 찜한 아이템</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    onlyBookmarked
                      ? 'bg-[#FAF9F6] text-[#191817]'
                      : 'bg-[#F1EEE6] text-[#45423A]'
                  }`}
                >
                  {bookmarkedIds.length}
                </span>
              </button>
            </div>
          </section>

          {/* AI 추천 TOP 3: 전체 높이 약 15% 축소 + TOP 1 강조 유지 */}
          {!loading && !isFiltering && top3GoldenItems.length > 0 && (
            <section className="mb-5 rounded-lg border border-[#E4E1D8] border-t-2 border-t-[#191817] bg-white p-4 sm:p-5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold tracking-tight text-[#191817] sm:text-base">
                    오늘의 주목 문제 TOP 3
                  </h2>
                  <span className="hidden text-[11px] text-[#6E6A5E] md:inline">
                    유료의향과 반복 수요 기준
                  </span>
                </div>
                <span className="text-[11px] text-[#6E6A5E]">
                  클릭 시 상세 분석 이동 →
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                {/* TOP 1: 좌측 7컬럼 강조 유지 (내부 패딩 및 높이 슬림화) */}
                {top3GoldenItems[0] && (
                  <div className="flex flex-col justify-between rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-4 lg:col-span-7">
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold tracking-widest text-[#B3401E]">
                          01
                        </span>
                        <span className="rounded bg-[#FBF3EE] px-2 py-0.5 text-[11px] font-semibold text-[#A03A17]">
                          {top3GoldenItems[0].category}
                        </span>
                        {top3GoldenItems[0].clusterCount > 1 && (
                          <span className="rounded bg-[#F7E8E0] px-2 py-0.5 text-[11px] font-bold text-[#A03A17]">
                            {top3GoldenItems[0].clusterCount}건 중복수요
                          </span>
                        )}
                        {top3GoldenItems[0].hasPaidIntentInCluster && (
                          <span className="rounded bg-[#F7E8E0] px-2 py-0.5 text-[11px] font-bold text-[#A03A17]">
                            유료의향
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/painpoints/${top3GoldenItems[0].id}`}
                        className="group block"
                      >
                        <p className="mb-2 line-clamp-2 text-sm font-bold leading-snug text-[#191817] transition group-hover:text-[#A03A17] sm:text-[15px]">
                          “
                          {top3GoldenItems[0].problem_summary.replace(
                            '[💰유료의향] ',
                            ''
                          )}
                          ”
                        </p>
                        <div className="mb-2.5 border-l-2 border-[#B3401E] px-3 py-1">
                          <p className="line-clamp-1 text-xs text-[#45423A]">
                            {top3GoldenItems[0].tool_idea}
                          </p>
                        </div>
                      </Link>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        href={`/painpoints/${top3GoldenItems[0].id}`}
                        className="flex-1 rounded-lg bg-[#191817] py-2 text-center text-xs font-bold text-white transition hover:bg-[#B3401E]"
                      >
                        상세 분석 보기 →
                      </Link>
                      <button
                        onClick={() => handleCopyPrompt(top3GoldenItems[0])}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                          copiedId === top3GoldenItems[0].id
                            ? 'border-[#BCD2C4] bg-[#2F6B4F] text-white'
                            : 'border-[#E3C2B0] bg-[#F7E8E0] text-[#A03A17] hover:bg-[#B3401E] hover:text-white'
                        }`}
                      >
                        {copiedId === top3GoldenItems[0].id
                          ? '복사됨'
                          : '프롬프트'}
                      </button>
                    </div>
                  </div>
                )}

                {/* TOP 2~3: 우측 5컬럼 컴팩트 서브 카드 */}
                <div className="flex flex-col justify-between gap-2.5 lg:col-span-5">
                  {top3GoldenItems.slice(1, 3).map((topItem, index) => (
                    <Link
                      key={topItem.id}
                      href={`/painpoints/${topItem.id}`}
                      className="group flex flex-1 flex-col justify-center rounded-md border border-[#E4E1D8] bg-white px-3.5 py-2.5 transition hover:border-[#D2CEC2]"
                    >
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-bold tracking-widest text-[#B3401E]">
                            {index === 0 ? '02' : '03'}
                          </span>
                          <span className="rounded bg-[#FBF3EE] px-1.5 py-0.5 text-[10px] font-semibold text-[#A03A17]">
                            {topItem.category}
                          </span>
                          {topItem.clusterCount > 1 && (
                            <span className="rounded bg-[#F7E8E0] px-1.5 py-0.5 text-[10px] font-bold text-[#A03A17]">
                              {topItem.clusterCount}건
                            </span>
                          )}
                          {topItem.hasPaidIntentInCluster && (
                            <span className="rounded bg-[#F7E8E0] px-1.5 py-0.5 text-[10px] font-bold text-[#A03A17]">
                              유료의향
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-[#A03A17] opacity-80 group-hover:opacity-100">
                          상세 →
                        </span>
                      </div>

                      <p className="line-clamp-1 text-xs font-bold text-[#191817] group-hover:text-[#A03A17] sm:text-[13px]">
                        “{topItem.problem_summary.replace('[💰유료의향] ', '')}”
                      </p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-[#2F6B4F]">
                        {topItem.tool_idea}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 활성 필터 & 뷰 전환 (상단 여백 축소로 첫 화면 문제 카드 바로 노출) */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6A5E] sm:text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {loading ? (
                <span aria-live="polite">핵심 문제 그룹을 불러오는 중...</span>
              ) : (
                <span>
                  총 <span className="font-bold text-[#A03A17]">{filteredClusters.length}</span>개 핵심 문제 그룹
                  <span className="ml-1 text-xs text-[#767264]">
                    (원문 {uniqueItems.length}건 압축)
                  </span>
                </span>
              )}
              {onlyBookmarked && (
                <button
                  onClick={() => setOnlyBookmarked(false)}
                  className="rounded-lg bg-[#F7E8E0] px-2.5 py-0.5 text-xs font-semibold text-[#A03A17] hover:bg-[#F7E8E0]"
                >
                  ⭐ 찜 목록 ✕
                </button>
              )}
              {onlyPaidIntent && (
                <button
                  onClick={() => setOnlyPaidIntent(false)}
                  className="rounded-lg bg-[#F7E8E0] px-2.5 py-0.5 text-xs font-semibold text-[#A03A17] hover:bg-[#F7E8E0]"
                >
                  유료의향 ✕
                </button>
              )}
              {selectedKeyword && (
                <button
                  onClick={() => setSelectedKeyword(null)}
                  className="rounded-lg bg-[#FBF3EE] px-2.5 py-0.5 text-xs text-[#A03A17] hover:bg-[#FBF3EE]"
                >
                  #{selectedKeyword} ✕
                </button>
              )}

              {/* 무료 유저일 때 일일 고퀄리티 프롬프트 잔여 횟수 및 Pro 유도 버튼 */}
              {userPlan !== 'pro' && (
                <button
                  onClick={() => setIsPricingOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-[#E3C2B0] bg-[#F7E8E0] px-2.5 py-0.5 text-xs font-semibold text-[#A03A17] transition hover:bg-[#B3401E] hover:text-white"
                >
                  <span>
                    {getRemainingDailyProCount() > 0
                      ? `오늘 상세 프롬프트 ${getRemainingDailyProCount()}/${DAILY_FREE_PRO_LIMIT}회 남음`
                      : 'Pro 플랜으로 무제한 풀스펙 프롬프트 복사하기 →'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-1 text-xs">
              <button
                onClick={() => setViewMode('card')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === 'card'
                    ? 'bg-[#191817] text-white'
                    : 'text-[#6E6A5E] hover:text-[#191817]'
                }`}
              >
                카드 뷰
              </button>
              <button
                onClick={() => setViewMode('compact')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  viewMode === 'compact'
                    ? 'bg-[#191817] text-white'
                    : 'text-[#6E6A5E] hover:text-[#191817]'
                }`}
              >
                한 줄 스캔
              </button>
            </div>
          </div>

          {/* 실제 문제 카드 피드 */}
          {loading ? (
            <div aria-busy="true" aria-label="데이터를 분석 및 클러스터링 중">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-lg border border-[#E4E1D8] bg-white p-5"
                  >
                    <div className="mb-3 h-5 w-24 rounded-md bg-[#F1EEE6]" />
                    <div className="mb-2 h-4 w-full rounded bg-[#F1EEE6]" />
                    <div className="mb-4 h-4 w-2/3 rounded bg-[#F1EEE6]" />
                    <div className="h-16 rounded-md bg-[#F1EEE6]" />
                  </div>
                ))}
              </div>
              <p className="mt-4 text-center text-xs text-[#767264]">
                데이터를 분석 및 클러스터링 중...
              </p>
            </div>
          ) : filteredClusters.length === 0 ? (
            <div className="rounded-lg border border-[#E4E1D8] bg-white px-4 py-20 text-center">
              <p className="text-[#45423A]">조건에 맞는 페인 포인트가 없습니다.</p>
              <p className="mt-1 text-xs text-[#767264]">
                검색어를 바꾸거나 아래 버튼으로 검색·필터를 초기화해 보세요.
              </p>
              <button
                onClick={resetFilters}
                className="mt-4 rounded-lg bg-[#191817] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#B3401E]"
              >
                검색·필터 초기화
              </button>
            </div>
          ) : viewMode === 'compact' ? (
            <div className="space-y-2.5">
              {visibleClusters.map((item) => {
                const isCopied = copiedId === item.id;
                const isBookmarked = bookmarkedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-[#E4E1D8] bg-white px-4 py-3 transition hover:border-[#D2CEC2] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#FBF3EE] px-2 py-0.5 text-[11px] font-semibold text-[#A03A17]">
                          {item.category}
                        </span>
                        {item.clusterCount > 1 && (
                          <span className="rounded bg-[#F7E8E0] px-2 py-0.5 text-[11px] font-bold text-[#A03A17]">
                            {item.clusterCount}건 반복수요
                          </span>
                        )}
                        {item.hasPaidIntentInCluster && (
                          <span className="rounded bg-[#F7E8E0] px-2 py-0.5 text-[11px] font-bold text-[#A03A17]">
                            유료의향
                          </span>
                        )}
                        <Link
                          href={`/painpoints/${item.id}`}
                          className="truncate text-sm font-bold text-[#191817] hover:text-[#A03A17]"
                        >
                          {item.problem_summary.replace('[💰유료의향] ', '')}
                        </Link>
                      </div>
                      <p className="truncate text-xs text-[#2F6B4F]">
                        {item.tool_idea}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => toggleBookmark(item.id)}
                        className={`rounded-lg border px-2 py-1.5 text-xs ${
                          isBookmarked
                            ? 'border-[#E3C2B0] bg-[#F7E8E0] text-[#A03A17]'
                            : 'border-[#E4E1D8] text-[#6E6A5E] hover:text-[#A03A17]'
                        }`}
                      >
                        {isBookmarked ? '★' : '☆'}
                      </button>
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-lg border border-[#E4E1D8] px-2.5 py-1.5 text-xs text-[#45423A] hover:border-[#B3401E] hover:text-[#A03A17]"
                      >
                        원문 
                      </a>
                      <button
                        onClick={() => handleCopyPrompt(item)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          isCopied
                            ? 'bg-[#2F6B4F] text-white'
                            : 'bg-[#191817] text-white hover:bg-[#B3401E]'
                        }`}
                      >
                        {isCopied ? '복사됨' : '프롬프트'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleClusters.map((item, idx) => (
                <Fragment key={item.id}>
                  <PainPointCard
                    item={item}
                    isCopied={copiedId === item.id}
                    copiedLabel={
                      copyNotice?.isProQuality
                        ? 'Pro 보고서 복사 완료'
                        : '기본 보고서 복사 완료'
                    }
                    isBookmarked={bookmarkedIds.includes(item.id)}
                    onToggleBookmark={toggleBookmark}
                    onCopyPrompt={handleCopyPrompt}
                    onSelectKeyword={setSelectedKeyword}
                  />

                  {idx === 2 && (
                    <div className="flex flex-col justify-between rounded-lg border border-dashed border-[#D2CEC2] bg-[#FAF9F6] p-5 transition hover:border-[#B3401E]">
                      <div>
                        <div className="mb-3 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded-md bg-[#FBF3EE] px-2.5 py-1 text-xs font-bold text-[#A03A17]">
                              {AFFILIATE_ADS.feedNative.categoryBadge}
                            </span>
                            <span className="rounded-md bg-[#F1EEE6] px-2 py-1 text-xs text-[#45423A]">
                              {AFFILIATE_ADS.feedNative.tag}
                            </span>
                          </div>
                          <span className="rounded bg-[#F7E8E0] px-2 py-1 text-[11px] font-bold text-[#A03A17]">
                            광고
                          </span>
                        </div>

                        <h2 className="mb-3 text-base font-bold leading-snug text-[#191817]">
                          {AFFILIATE_ADS.feedNative.title}
                        </h2>

                        <div className="mb-4 rounded-md border border-[#E3C2B0] bg-[#FBF3EE] p-3.5">
                          <div className="mb-1 text-xs font-bold text-[#A03A17]">
                            추천 도구
                          </div>
                          <p className="text-sm leading-relaxed text-[#45423A]">
                            {AFFILIATE_ADS.feedNative.description}
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-[#E4E1D8] pt-3">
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
                          className="flex w-full items-center justify-center rounded-md bg-[#191817] px-3 py-2.5 text-xs font-bold text-white transition hover:bg-[#B3401E]"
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

          {!loading && filteredClusters.length > PAGE_SIZE && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <p className="text-xs text-[#767264]">
                {visibleClusters.length} / {filteredClusters.length}개 그룹 표시 중
              </p>
              {remainingCount > 0 ? (
                <button
                  onClick={() =>
                    setVisibleState({
                      key: filterKey,
                      count: visibleCount + PAGE_SIZE,
                    })
                  }
                  className="rounded-md border border-[#E4E1D8] bg-[#FAF9F6] px-6 py-2.5 text-sm font-bold text-[#191817] transition hover:border-[#B3401E] hover:text-[#191817]"
                >
                  더 보기 ({remainingCount}개 남음)
                </button>
              ) : (
                <button
                  onClick={() =>
                    setVisibleState({ key: filterKey, count: PAGE_SIZE })
                  }
                  className="rounded-md border border-[#E4E1D8] bg-[#FAF9F6] px-6 py-2.5 text-sm font-bold text-[#191817] transition hover:border-[#B3401E] hover:text-[#191817]"
                >
                  처음 {PAGE_SIZE}개만 보기
                </button>
              )}
            </div>
          )}

          {/* 하단 푸터 */}
          <footer className="mt-10 border-t border-[#E4E1D8] pt-6">
            {/* KeepTrackStudio의 다른 도구 */}
            <section aria-label="KeepTrackStudio의 다른 도구" className="mb-8">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#A03A17]">
                  KeepTrackStudio의 다른 도구
                </h2>
                <a
                  href="https://keeptrackstudio.github.io/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[#6E6A5E] transition hover:text-[#191817]"
                >
                  공식 사이트에서 전체 제품 보기 <span aria-hidden>↗</span>
                  <span className="sr-only">(새 창)</span>
                </a>
              </div>
              <ul className="grid gap-3 sm:grid-cols-3">
                {STUDIO_TOOLS.map((tool) => (
                  <li key={tool.name}>
                    <a
                      href={tool.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded-md border border-[#E4E1D8] bg-white px-4 py-3 transition hover:border-[#B3401E]"
                    >
                      <span className="flex items-center justify-between text-sm font-bold text-[#191817]">
                        {tool.name}
                        <span aria-hidden className="text-[#A03A17]">
                          ↗
                        </span>
                      </span>
                      <span className="mt-1 block text-xs leading-relaxed text-[#767264]">
                        {tool.description}
                      </span>
                      <span className="sr-only">(새 창)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>

            <div className="mb-6 flex justify-center sm:justify-start">
              <a
                href="https://buymeacoffee.com/keeptrackstudio"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4C9A8] bg-[#FBF3E4] px-3.5 py-1.5 text-xs font-bold text-[#8A5A1F] transition hover:border-[#C99A5B] hover:bg-[#F7E8D0] hover:text-[#6E4514]"
              >
                ☕ 커피 한 잔 후원하기 <span aria-hidden>↗</span>
                <span className="sr-only">(새 창)</span>
              </a>
            </div>

            <div className="flex flex-col items-center justify-between gap-2 text-xs text-[#767264] sm:flex-row">
              <div>
                © 2026{" "}
                <a
                  href="https://keeptrackstudio.github.io/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#6E6A5E] underline decoration-[#D2CEC2] underline-offset-2 transition hover:text-[#191817] hover:decoration-[#D2CEC2]"
                >
                  KeepTrackStudio <span aria-hidden>↗</span>
                  <span className="sr-only">소개 (새 창)</span>
                </a>{" "}
                · PainPick KR
              </div>
              <div className="flex items-center gap-3">
                <a
                  href="/terms"
                  className="transition hover:text-[#45423A]"
                >
                  이용약관
                </a>
                <span>·</span>
                <a
                  href="/privacy"
                  className="transition hover:text-[#45423A]"
                >
                  개인정보처리방침
                </a>
                <span>·</span>
                <a
                  href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#6E6A5E] transition hover:text-[#A03A17]"
                >
                  환불규정
                </a>
              </div>
            </div>
          </footer>
        </main>
      </div>

      {/* 프롬프트 복사 완료 플로팅 토스트 안내 */}
      {copyNotice && (
        <div className="fixed bottom-5 right-5 z-40 max-w-sm rounded-lg border border-[#E4E1D8] bg-white p-4 shadow-[0_16px_40px_rgba(25,24,23,0.16)] backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <div className="text-xs leading-relaxed text-[#191817]">
              {copyNotice.isProQuality ? (
                <>
                  <p className="font-bold text-[#2F6B4F]">
                    Pro 보고서 복사 완료
                  </p>
                  {userPlan !== 'pro' && (
                    <p className="mt-1 text-[#6E6A5E]">
                      오늘 남은 Pro 체험 횟수:{' '}
                      <strong className="text-[#A03A17]">
                        {copyNotice.remaining}회
                      </strong>{' '}
                      (매일 자정 초기화)
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="font-bold text-[#191817]">
                    기본 보고서 복사 완료
                  </p>
                  <p className="mt-1 text-[#6E6A5E]">
                    오늘 무료 Pro 체험({DAILY_FREE_PRO_LIMIT}회)을 모두 사용했습니다.
                  </p>
                  {userPlan !== 'pro' && (
                    <button
                      onClick={() => {
                        setCopyNotice(null);
                        setIsPricingOpen(true);
                      }}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-[#B3401E] px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-[#97340F]"
                    >
                      Pro 플랜으로 무제한 프롬프트 복사하기 →
                    </button>
                  )}
                </>
              )}
            </div>
            <button
              onClick={() => setCopyNotice(null)}
              className="text-xs text-[#767264] hover:text-[#45423A]"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}