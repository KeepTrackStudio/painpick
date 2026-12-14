'use client';

import { KeywordStat } from '@/types/painpoint';
import { CHART_COLORS } from '@/utils/clustering';

const POLICY_URL =
  'https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047';

interface TopicAnalyticsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  totalItemsCount: number;
  keywordStats: KeywordStat[];
  selectedKeyword: string | null;
  onSelectKeyword: (keyword: string | null) => void;
  userPlan: 'free' | 'pending' | 'pro';
  onOpenPricing: () => void;
}

export default function TopicAnalyticsDrawer({
  isOpen,
  onClose,
  totalItemsCount,
  keywordStats,
  selectedKeyword,
  onSelectKeyword,
  userPlan,
  onOpenPricing,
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
        <div className="overflow-y-auto pr-1">
          <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-white">
                ☰ 전체 메뉴 &amp; 토픽 분석
              </h2>
              <p className="text-xs text-slate-400">
                토픽 필터링, 멤버십 안내 및 약관을 확인하세요.
              </p>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              ✕ 닫기
            </button>
          </div>

          {/* 멤버십 / 플랜 업그레이드 바로가기 카드 */}
          <div className="mb-5 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-slate-950 to-indigo-950/30 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-amber-300">
                  {userPlan === 'pro'
                    ? '👑 PRO 멤버십 이용 중'
                    : userPlan === 'pending'
                    ? '⏳ PRO 승인 대기 중'
                    : '👑 PainPick KR Pro 플랜'}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-300">
                  {userPlan === 'pro'
                    ? '모든 프리미엄 기능과 뉴스레터가 활성화되었습니다.'
                    : '매일 아침 TOP 3 브리핑 & 프롬프트 무제한 복사'}
                </p>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenPricing();
                }}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
              >
                {userPlan === 'pro' ? '플랜 확인' : '업그레이드'}
              </button>
            </div>
          </div>

          {/* 섹션 제목 */}
          <div className="mb-2 text-xs font-bold text-slate-300">
            📊 토픽별 수요 점유율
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

              <div className="mt-4 space-y-2 pb-4">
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

        {/* 메뉴 하단 법적 고지 및 약관 고정 영역 */}
        <div className="border-t border-slate-800 pt-4 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
            <a
              href={POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white hover:underline"
            >
              이용약관
            </a>
            <span className="text-slate-700">·</span>
            <a
              href={POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-white hover:underline"
            >
              개인정보처리방침
            </a>
            <span className="text-slate-700">·</span>
            <a
              href={POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-300 hover:text-amber-200 hover:underline"
            >
              환불규정
            </a>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            © 2026 KeepTrackStudio
          </div>
        </div>
      </div>
    </div>
  );
}