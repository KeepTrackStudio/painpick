'use client';

import { useEffect, useState } from 'react';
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

export default function Home() {
  const [items, setItems] = useState<PainPoint[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('전체');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [collecting, setCollecting] = useState(false);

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

  // 수동 수집 버튼 클릭 핸들러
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
    } catch (e) {
      alert('요청 중 오류가 발생했습니다.');
    } finally {
      setCollecting(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const matchCategory =
      selectedCategory === '전체' || item.category === selectedCategory;
    const matchSearch =
      item.problem_summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tool_idea.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.source_title.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCategory && matchSearch;
  });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* 상단 헤더 */}
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-lg shadow-indigo-500/30">
              P
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                PainPick <span className="text-xs font-medium text-indigo-400">KR</span>
              </h1>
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
            {collecting ? 'AI 수집 및 분석 중...' : '+ 지금 새로 수집하기'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {/* 검색창 & 카테고리 필터 */}
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <input
            type="text"
            placeholder="불만사항, 툴 아이디어 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none md:w-72"
          />
        </div>

        {/* 요약 카운트 */}
        <div className="mb-4 text-sm text-slate-400">
          총 <span className="font-bold text-indigo-400">{filteredItems.length}</span>개의 페인 포인트가 발견되었습니다.
        </div>

        {/* 카드 리스트 */}
        {loading ? (
          <div className="py-20 text-center text-slate-400">데이터를 불러오는 중...</div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-20 text-center">
            <p className="text-slate-400">표시할 페인 포인트가 없습니다.</p>
            <p className="mt-1 text-xs text-slate-500">
              우측 상단의 &apos;+ 지금 새로 수집하기&apos; 버튼을 눌러 데이터를 모아보세요.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-indigo-500/50 hover:bg-slate-900"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-md bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-400">
                      {item.category}
                    </span>
                    <span className="text-xs text-slate-500">
                      {new Date(item.created_at).toLocaleDateString('ko-KR')}
                    </span>
                  </div>

                  {/* 요약된 불만사항 */}
                  <h2 className="mb-3 text-base font-bold leading-snug text-slate-100">
                    “{item.problem_summary}”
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

                {/* 원문 출처 링크 */}
                <div className="border-t border-slate-800/80 pt-3">
                  <a
                    href={item.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="line-clamp-1 text-xs text-slate-400 transition hover:text-indigo-400"
                    title={item.source_title}
                  >
                    🔗 원문: {item.source_title}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}