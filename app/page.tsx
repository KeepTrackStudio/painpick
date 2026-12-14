'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface PainPoint {
  id: string;
  category: string;
  keyword: string;
  problem_summary: string;
  tool_idea: string;
  source_title: string;
  source_url: string;
  created_at: string;
}

interface ClusteredPainPoint extends PainPoint {
  clusterCount: number;
  relatedItems: PainPoint[];
  score: number;
  hasPaidIntentInCluster: boolean;
}

// 🔗 외부 제휴 링크(Affiliate) 설정 영역 — 링크와 문구만 바꾸면 자동 반영됩니다
const AFFILIATE_ADS = {
  sidebar: {
    badge: 'AD · 1인 개발 자동화',
    title: '고객 피드백 수집부터 노션 정리까지 노코드 자동화',
    description:
      'Make로 반복적인 데이터 수집과 슬랙 알림 워크플로우를 5분 만에 구축해 보세요.',
    ctaText: 'Make 무료로 시작하기 →',
    url: 'https://www.make.com/en/register?pc=keeptrack',
  },
  bottom: {
    badge: 'AD · 1인 개발 런칭 스택',
    title: 'SaaS 출시 후 유입 경로와 전환율 정밀 추적하기',
    description:
      '복잡한 분석 툴 없이 Dub으로 커스텀 단축 링크를 만들고 어디서 초기 유저가 유입되는지 실시간으로 확인해 보세요.',
    ctaText: 'Dub 무료로 시작하기 →',
    url: 'https://dub.co', // Dub 파트너 승인 완료 후 발급 링크로 교체
  },
};

const CATEGORIES = ['전체', '자영업', '직장인', '학생', '쇼핑', '개발', '기타'];

const CHART_COLORS = [
  '#6366f1', // indigo
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#8b5cf6', // violet
  '#f97316', // orange
];

function extractCoreTokens(text: string): string[] {
  const stopWords = new Set([
    '유료의향', '일일이', '너무', '귀찮', '힘드네요', '미치겠네요', '방법', '추천',
    '사이트', '프로그램', '없나요', '하는법', '자동화', '정리', '관리', '작업',
    '사람', '직장인', '사장님', '셀러', '대학생', '취준생', '매번', '수동으로',
  ]);

  return text
    .replace(/\[💰유료의향\]/g, '')
    .replace(/[^가-힣a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length >= 2 && !stopWords.has(w));
}

export default function Home() {
  const [items, setItems] = useState<PainPoint[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [onlyPaidIntent, setOnlyPaidIntent] = useState(false);
  const [viewMode, setViewMode] = useState<'card' | 'compact'>('card');
  const [expandedClusters, setExpandedClusters] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [hideSidebarAd, setHideSidebarAd] = useState(false);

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
  }, []);

  const handleCollectNow = async () => {
    setCollecting(true);
    try {
      const res = await fetch('/api/cron/collect');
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

  const clusteredItems = useMemo<ClusteredPainPoint[]>(() => {
    const clusters: {
      rep: PainPoint;
      tokens: Set<string>;
      members: PainPoint[];
    }[] = [];

    items.forEach((item) => {
      const itemTokens = extractCoreTokens(item.problem_summary);
      let matchedCluster = null;

      for (const cluster of clusters) {
        const sameTopic = (cluster.rep.keyword || '') === (item.keyword || '');
        if (!sameTopic) continue;

        let overlap = 0;
        for (const t of itemTokens) {
          if (cluster.tokens.has(t)) overlap++;
        }

        if (overlap >= 2) {
          matchedCluster = cluster;
          break;
        }
      }

      if (matchedCluster) {
        matchedCluster.members.push(item);
        itemTokens.forEach((t) => matchedCluster!.tokens.add(t));
      } else {
        clusters.push({
          rep: item,
          tokens: new Set(itemTokens),
          members: [item],
        });
      }
    });

    return clusters
      .map((c) => {
        const hasPaid = c.members.some((m) =>
          m.problem_summary.includes('유료의향')
        );
        const bestRep =
          c.members.find((m) => m.problem_summary.includes('유료의향')) || c.rep;
        const score = c.members.length * 10 + (hasPaid ? 25 : 0);

        return {
          ...bestRep,
          clusterCount: c.members.length,
          relatedItems: c.members,
          score,
          hasPaidIntentInCluster: hasPaid,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [items]);

  const top3GoldenItems = useMemo(() => {
    return [...clusteredItems].slice(0, 3);
  }, [clusteredItems]);

  const paidIntentTotalCount = useMemo(
    () => clusteredItems.filter((item) => item.hasPaidIntentInCluster).length,
    [clusteredItems]
  );

  const keywordStats = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((item) => {
      const raw = (item.keyword || '기타').trim();
      const label = raw.length > 15 ? item.category || '기타' : raw;
      map.set(label, (map.get(label) || 0) + 1);
    });

    const sorted = Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    if (sorted.length <= 6) return sorted;
    const top6 = sorted.slice(0, 6);
    const restCount = sorted.slice(6).reduce((acc, cur) => acc + cur.count, 0);
    return [...top6, { name: '기타 토픽', count: restCount }];
  }, [items]);

  const filteredClusters = clusteredItems.filter((item) => {
    const raw = (item.keyword || '기타').trim();
    const normalizedKeyword = raw.length > 15 ? item.category || '기타' : raw;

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

    return matchPaid && matchCategory && matchKeyword && matchSearch;
  });

  const toggleClusterExpand = (id: string) => {
    setExpandedClusters((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const totalCount = items.length || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4">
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

          <button
            onClick={handleCollectNow}
            disabled={collecting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {collecting ? 'AI 대량 수집 중...' : '+ 지금 새로 수집하기'}
          </button>
        </div>
      </header>

      {/* 메인 2단 레이아웃 */}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row lg:items-start">
        {/* 좌측 수요 분석 사이드바 */}
        <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-24 lg:w-80">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-100">
                📊 토픽별 수요 점유율
              </h2>
              {selectedKeyword && (
                <button
                  onClick={() => setSelectedKeyword(null)}
                  className="text-xs font-medium text-indigo-400 hover:underline"
                >
                  필터 해제
                </button>
              )}
            </div>

            {items.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                데이터가 쌓이면 차트가 표시됩니다.
              </div>
            ) : (
              <>
                <div className="relative mx-auto my-3 flex h-36 w-36 items-center justify-center">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128">
                    {keywordStats.map((stat, idx) => {
                      const percent = stat.count / totalCount;
                      const strokeDasharray = `${percent * circumference} ${circumference}`;
                      const strokeDashoffset = -cumulativePercent * circumference;
                      cumulativePercent += percent;
                      const isSelected = selectedKeyword === stat.name;

                      return (
                        <circle
                          key={stat.name}
                          cx="64"
                          cy="64"
                          r={radius}
                          fill="transparent"
                          stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                          strokeWidth={isSelected ? 18 : 14}
                          strokeDasharray={strokeDasharray}
                          strokeDashoffset={strokeDashoffset}
                          className="cursor-pointer transition-all duration-300 hover:opacity-80"
                          onClick={() =>
                            setSelectedKeyword(isSelected ? null : stat.name)
                          }
                        />
                      );
                    })}
                  </svg>
                  <div className="pointer-events-none absolute text-center">
                    <div className="text-lg font-extrabold text-white">
                      {items.length}
                    </div>
                    <div className="text-[10px] text-slate-400">원문 데이터</div>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  {keywordStats.map((stat, idx) => {
                    const ratio = Math.round((stat.count / totalCount) * 100);
                    const isSelected = selectedKeyword === stat.name;
                    return (
                      <button
                        key={stat.name}
                        onClick={() =>
                          setSelectedKeyword(isSelected ? null : stat.name)
                        }
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          isSelected
                            ? 'bg-indigo-600/20 text-white ring-1 ring-indigo-500'
                            : 'text-slate-300 hover:bg-slate-800/80'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                CHART_COLORS[idx % CHART_COLORS.length],
                            }}
                          />
                          <span className="truncate">{stat.name}</span>
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-[11px] text-slate-400">
                          {stat.count}건 ({ratio}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* ① 좌측 사이드바 제휴 카드 (차트 바로 아래 배치 + 시인성 강화) */}
          {!hideSidebarAd && (
            <div className="relative rounded-2xl border border-indigo-500/40 bg-gradient-to-br from-indigo-950/60 via-slate-900 to-slate-900 p-4 shadow-lg shadow-indigo-950/20 transition hover:border-indigo-400">
              <div className="mb-2 flex items-center justify-between">
                <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-indigo-300">
                  {AFFILIATE_ADS.sidebar.badge}
                </span>
                <button
                  onClick={() => setHideSidebarAd(true)}
                  title="광고 닫기"
                  className="text-xs text-slate-500 hover:text-slate-300"
                >
                  ✕
                </button>
              </div>
              <a
                href={AFFILIATE_ADS.sidebar.url}
                target="_blank"
                rel="noopener noreferrer sponsored"
                className="group block"
              >
                <div className="text-sm font-bold leading-snug text-white group-hover:text-indigo-300">
                  {AFFILIATE_ADS.sidebar.title}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {AFFILIATE_ADS.sidebar.description}
                </p>
                <div className="mt-3 inline-flex items-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition group-hover:bg-indigo-500">
                  {AFFILIATE_ADS.sidebar.ctaText}
                </div>
              </a>
            </div>
          )}

          <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900 to-indigo-950/30 p-4 text-center">
            <div className="text-[11px] font-medium text-slate-400">
              Built &amp; Maintained by
            </div>
            <div className="mt-0.5 text-sm font-bold tracking-wide text-indigo-400">
              KeepTrackStudio 제공
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              비슷한 불편함은 자동으로 묶여 <span className="font-semibold text-rose-400">반복 수요</span>로 표시됩니다.
            </p>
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

          {/* 검색창 & 카테고리 + 유료의향 필터 바 */}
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
                <span>💰 유료의향만 보기</span>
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
                필터를 해제하거나 &apos;+ 지금 새로 수집하기&apos;를 눌러보세요.
              </p>
            </div>
          ) : viewMode === 'compact' ? (
            <div className="space-y-2.5">
              {filteredClusters.map((item) => {
                const isCopied = copiedId === item.id;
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
              {filteredClusters.map((item) => {
                const rawTag = (item.keyword || '').trim();
                const displayTag = rawTag && rawTag.length <= 15 ? rawTag : null;
                const isCopied = copiedId === item.id;
                const isExpanded = !!expandedClusters[item.id];

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                      item.hasPaidIntentInCluster
                        ? 'border-amber-500/30 bg-slate-900/80 hover:border-amber-400/60 hover:bg-slate-900'
                        : item.clusterCount > 1
                        ? 'border-rose-500/30 bg-slate-900/80 hover:border-rose-400/60 hover:bg-slate-900'
                        : 'border-slate-800 bg-slate-900/70 hover:border-indigo-500/50 hover:bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-400">
                            {item.category}
                          </span>
                          {displayTag && (
                            <button
                              onClick={() => setSelectedKeyword(displayTag)}
                              className="rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-700"
                            >
                              #{displayTag}
                            </button>
                          )}
                          {item.clusterCount > 1 && (
                            <span className="rounded-md bg-rose-500/20 px-2 py-1 text-xs font-bold text-rose-300">
                              🔥 유사 불만 {item.clusterCount}건
                            </span>
                          )}
                          {item.hasPaidIntentInCluster && (
                            <span className="rounded-md bg-amber-500/15 px-2 py-1 text-xs font-bold text-amber-400">
                              💰 유료의향
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">
                          {new Date(item.created_at).toLocaleDateString('ko-KR')}
                        </span>
                      </div>

                      <h2 className="mb-3 text-base font-bold leading-snug text-slate-100">
                        “{item.problem_summary.replace('[💰유료의향] ', '')}”
                      </h2>

                      <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                        <div className="mb-1 text-xs font-bold text-emerald-400">
                          💡 추천 해결 툴 아이디어
                        </div>
                        <p className="text-sm leading-relaxed text-slate-300">
                          {item.tool_idea}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 border-t border-slate-800/80 pt-3">
                      <button
                        onClick={() => handleCopyPrompt(item)}
                        className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                          isCopied
                            ? 'bg-emerald-600 text-white'
                            : 'bg-indigo-600/15 text-indigo-300 hover:bg-indigo-600 hover:text-white'
                        }`}
                      >
                        {isCopied
                          ? '✅ AI MVP 개요서 프롬프트 복사 완료!'
                          : '📋 AI 개발 개요서 프롬프트 복사'}
                      </button>

                      {item.clusterCount > 1 ? (
                        <div>
                          <button
                            onClick={() => toggleClusterExpand(item.id)}
                            className="flex w-full items-center justify-between text-xs font-medium text-rose-300 hover:text-rose-200"
                          >
                            <span>
                              🔗 묶인 원문 사례 {item.clusterCount}개 {isExpanded ? '접기 ▲' : '모두 보기 ▼'}
                            </span>
                          </button>

                          {isExpanded && (
                            <ul className="mt-2 space-y-1.5 rounded-xl bg-slate-950/70 p-2.5">
                              {item.relatedItems.map((rel) => (
                                <li key={rel.id}>
                                  <a
                                    href={rel.source_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="line-clamp-1 block text-[11px] text-slate-400 hover:text-indigo-400"
                                    title={rel.source_title}
                                  >
                                    • {rel.source_title}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <a
                          href={item.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="line-clamp-1 block text-xs text-slate-400 transition hover:text-indigo-400"
                          title={item.source_title}
                        >
                          🔗 원문: {item.source_title}
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ② 우측 메인 피드 최하단 푸터형 미니 제휴 카드 */}
          <footer className="mt-10 border-t border-slate-800/80 pt-6">
            <a
              href={AFFILIATE_ADS.bottom.url}
              target="_blank"
              rel="noopener noreferrer sponsored"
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
          </footer>
        </main>
      </div>
    </div>
  );
}