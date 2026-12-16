'use client';

import { useState } from 'react';
import { ClusteredPainPoint } from '@/types/painpoint';
import { AFFILIATE_ADS } from '@/config/affiliates';
import { trackAdClick } from '@/utils/tracking';

interface PainPointCardProps {
  item: ClusteredPainPoint;
  isCopied: boolean;
  copiedLabel?: string;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onCopyPrompt: (item: ClusteredPainPoint) => void;
  onSelectKeyword: (keyword: string) => void;
}

export default function PainPointCard({
  item,
  isCopied,
  copiedLabel,
  isBookmarked,
  onToggleBookmark,
  onCopyPrompt,
  onSelectKeyword,
}: PainPointCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasCopiedOnce, setHasCopiedOnce] = useState(false);

  const rawTag = (item.keyword || '').trim();
  const displayTag = rawTag && rawTag.length <= 15 ? rawTag : null;

  const handleCopyClick = () => {
    onCopyPrompt(item);
    setHasCopiedOnce(true);
  };

  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
        item.hasPaidIntentInCluster
          ? 'border-amber-500/30 bg-slate-900/80 hover:border-amber-400/60 hover:bg-slate-900'
          : item.clusterCount > 1
          ? 'border-rose-500/30 bg-slate-900/80 hover:border-rose-400/60 hover:bg-slate-900'
          : 'border-slate-800 bg-slate-900/70 hover:border-indigo-500/50 hover:bg-slate-900'
      }`}
    >
      <div>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-400">
              {item.category}
            </span>
            {displayTag && (
              <button
                onClick={() => onSelectKeyword(displayTag)}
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

          {/* 찜하기(북마크) 버튼 + 날짜 */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] text-slate-500">
              {new Date(item.created_at).toLocaleDateString('ko-KR')}
            </span>
            <button
              onClick={() => onToggleBookmark(item.id)}
              title={isBookmarked ? '찜 해제' : '아이디어 찜하기'}
              className={`rounded-lg border px-2 py-1 text-xs transition ${
                isBookmarked
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                  : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-amber-300'
              }`}
            >
              {isBookmarked ? '⭐' : '☆'}
            </button>
          </div>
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
          onClick={handleCopyClick}
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
            isCopied
              ? 'bg-emerald-600 text-white'
              : 'bg-indigo-600/15 text-indigo-300 hover:bg-indigo-600 hover:text-white'
          }`}
        >
          {isCopied
            ? copiedLabel || '✅ 보고서 복사 완료!'
            : '📋 AI 개발 개요서 프롬프트 복사'}
        </button>

        {/* 프롬프트 복사 직후 인라인 제휴 추천 + 클릭 트래킹 */}
        {hasCopiedOnce && (
          <div className="rounded-xl border border-indigo-500/35 bg-indigo-950/50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-300">
            <span className="mr-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              광고
            </span>
            <span>⚡ {AFFILIATE_ADS.promptAction.text} </span>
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
              className="font-bold text-indigo-300 underline decoration-indigo-400/60 underline-offset-2 hover:text-white"
            >
              {AFFILIATE_ADS.promptAction.linkLabel}
            </a>
          </div>
        )}

        {item.clusterCount > 1 ? (
          <div>
            <button
              onClick={() => setIsExpanded((prev) => !prev)}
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
                      - {rel.source_title}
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
}