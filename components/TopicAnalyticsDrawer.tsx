'use client';

import { KeywordStat } from '@/types/painpoint';
import { CHART_COLORS } from '@/utils/clustering';

interface TopicAnalyticsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  totalItemsCount: number;
  keywordStats: KeywordStat[];
  selectedKeyword: string | null;
  onSelectKeyword: (keyword: string | null) => void;
}

export default function TopicAnalyticsDrawer({
  isOpen,
  onClose,
  totalItemsCount,
  keywordStats,
  selectedKeyword,
  onSelectKeyword,
}: TopicAnalyticsDrawerProps) {
  if (!isOpen) return null;

  const totalCount = totalItemsCount || 1;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-sm">
      {/* 배경 클릭 시 닫기 */}
      <div className="flex-1" onClick={onClose} />

      {/* 우측 슬라이드 드로어 */}
      <div className="flex h-full w-full max-w-sm flex-col justify-between border-l border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="overflow-y-auto">
          <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white">
                📊 토픽별 수요 점유율
              </h2>
              <p className="text-xs text-slate-400">
                항목을 클릭하면 해당 토픽만 필터링됩니다.
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              ✕ 닫기
            </button>
          </div>

          {selectedKeyword && (
            <div className="mb-4 flex items-center justify-between rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs">
              <span className="text-indigo-200">
                현재 필터: <strong>#{selectedKeyword}</strong>
              </span>
              <button
                onClick={() => onSelectKeyword(null)}
                className="font-semibold text-indigo-400 hover:underline"
              >
                필터 해제
              </button>
            </div>
          )}

          {totalItemsCount === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              데이터가 쌓이면 차트가 표시됩니다.
            </div>
          ) : (
            <>
              <div className="relative mx-auto my-4 flex h-40 w-40 items-center justify-center">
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
                        onClick={() => {
                          onSelectKeyword(isSelected ? null : stat.name);
                          onClose();
                        }}
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute text-center">
                  <div className="text-xl font-extrabold text-white">
                    {totalItemsCount}
                  </div>
                  <div className="text-[11px] text-slate-400">원문 데이터</div>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                {keywordStats.map((stat, idx) => {
                  const ratio = Math.round((stat.count / totalCount) * 100);
                  const isSelected = selectedKeyword === stat.name;
                  return (
                    <button
                      key={stat.name}
                      onClick={() => {
                        onSelectKeyword(isSelected ? null : stat.name);
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        isSelected
                          ? 'bg-indigo-600/25 text-white ring-1 ring-indigo-500'
                          : 'bg-slate-950/60 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        />
                        <span className="truncate font-medium">{stat.name}</span>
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

        <div className="border-t border-slate-800 pt-4 text-center text-[11px] text-slate-500">
          KeepTrackStudio Demand Analytics
        </div>
      </div>
    </div>
  );
}