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

export default function Home() {
  const [items, setItems] = useState<PainPoint[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [onlyPaidIntent, setOnlyPaidIntent] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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

  // AI MVP 개요서 프롬프트 생성 및 클립보드 복사
  const handleCopyPrompt = async (item: PainPoint) => {
    const cleanProblem = item.problem_summary.replace('[💰유료의향] ', '');
    const promptText = `당신은 시니어 풀스택 프로덕트 빌더입니다. 아래 한국 시장의 실제 사용자 페인포인트를 해결하는 마이크로 SaaS / 웹 툴 MVP 개요서(PRD)와 초기 구현 코드를 작성해 주세요.

[1. 타겟 및 핵심 문제 (Pain Point)]
- 카테고리: ${item.category} (${item.keyword || '일반'})
- 핵심 불편함: ${cleanProblem}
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

  // 유료의향 아이템 전체 개수 계산
  const paidIntentTotalCount = useMemo(
    () => items.filter((item) => item.problem_summary.includes('유료의향')).length,
    [items]
  );

  // 전체 키워드 점유율 집계 (원그래프용)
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

  // 필터링된 카드 목록
  const filteredItems = items.filter((item) => {
    const raw = (item.keyword || '기타').trim();
    const normalizedKeyword = raw.length > 15 ? item.category || '기타' : raw;
    const isPaid = item.problem_summary.includes('유료의향');

    const matchPaid = !onlyPaidIntent || isPaid;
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

  // SVG 도넛 차트 계산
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
                한국 커뮤니티에서 발굴한 실시간 1인 개발 아이템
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

      {/* 메인 2단 레이아웃: 좌측 수요 분석 패널 + 우측 카드 피드 */}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 lg:flex-row lg:items-start">
        {/* 좌측 수요 분석 사이드바 */}
        <aside className="w-full shrink-0 space-y-5 lg:sticky lg:top-24 lg:w-80">
          {/* 키워드별 수요 비중 (원그래프) */}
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
                    <div className="text-[10px] text-slate-400">총 페인포인트</div>
                  </div>
                </div>

                {/* 원그래프 범례 (클릭 시 우측 목록 필터링) */}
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

          {/* KeepTrackStudio 제공 배지 카드 */}
          <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-slate-900 to-indigo-950/30 p-4 text-center">
            <div className="text-[11px] font-medium text-slate-400">
              Built &amp; Maintained by
            </div>
            <div className="mt-0.5 text-sm font-bold tracking-wide text-indigo-400">
              KeepTrackStudio 제공
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              카드의 <span className="text-slate-200">AI 개요서 프롬프트</span>를 복사해 Cursor·Claude에 붙여넣으면 바로 MVP 개발을 시작할 수 있습니다.
            </p>
          </div>
        </aside>

        {/* 우측 메인 콘텐츠 영역 */}
        <main className="min-w-0 flex-1">
          {/* 검색창 & 카테고리 + 유료의향 필터 바 */}
          <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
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

              {/* 구분선 */}
              <span className="mx-1 hidden h-4 w-px bg-slate-800 sm:inline-block" />

              {/* 💰 유료의향만 보기 전용 토글 탭 */}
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

          {/* 활성 필터 & 요약 카운트 */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-400">
            <div>
              총 <span className="font-bold text-indigo-400">{filteredItems.length}</span>개의 페인 포인트가 발견되었습니다.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onlyPaidIntent && (
                <div className="flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                  <span>💰 유료의향 필터 적용중</span>
                  <button
                    onClick={() => setOnlyPaidIntent(false)}
                    className="font-bold text-amber-400 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}
              {selectedKeyword && (
                <div className="flex items-center gap-2 rounded-lg bg-indigo-500/10 px-3 py-1 text-xs text-indigo-300">
                  <span>선택된 토픽: #{selectedKeyword}</span>
                  <button
                    onClick={() => setSelectedKeyword(null)}
                    className="font-bold text-indigo-400 hover:text-white"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 카드 리스트 */}
          {loading ? (
            <div className="py-20 text-center text-slate-400">데이터를 불러오는 중...</div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-20 text-center">
              <p className="text-slate-400">조건에 맞는 페인 포인트가 없습니다.</p>
              <p className="mt-1 text-xs text-slate-500">
                필터를 해제하거나 &apos;+ 지금 새로 수집하기&apos;를 눌러보세요.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {filteredItems.map((item) => {
                const rawTag = (item.keyword || '').trim();
                const displayTag = rawTag && rawTag.length <= 15 ? rawTag : null;
                const isPaidIntent = item.problem_summary.includes('유료의향');
                const isCopied = copiedId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                      isPaidIntent
                        ? 'border-amber-500/30 bg-slate-900/80 hover:border-amber-400/60 hover:bg-slate-900'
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
                          {isPaidIntent && (
                            <span className="rounded-md bg-amber-500/15 px-2 py-1 text-xs font-bold text-amber-400">
                              💰 유료의향
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">
                          {new Date(item.created_at).toLocaleDateString('ko-KR')}
                        </span>
                      </div>

                      {/* 요약된 불만사항 */}
                      <h2 className="mb-3 text-base font-bold leading-snug text-slate-100">
                        “{item.problem_summary.replace('[💰유료의향] ', '')}”
                      </h2>

                      {/* 추천 툴 아이디어 박스 */}
                      <div className="mb-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
                        <div className="mb-1 text-xs font-bold text-emerald-400">
                          💡 추천 해결 툴 아이디어
                        </div>
                        <p className="text-sm leading-relaxed text-slate-300">
                          {item.tool_idea}
                        </p>
                      </div>
                    </div>

                    {/* 하단 액션 영역: AI 프롬프트 복사 버튼 + 원문 링크 */}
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

                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="line-clamp-1 block text-xs text-slate-400 transition hover:text-indigo-400"
                        title={item.source_title}
                      >
                        🔗 원문: {item.source_title}
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}