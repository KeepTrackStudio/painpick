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
      className={`flex flex-col justify-between rounded-lg border p-5 transition ${
        item.hasPaidIntentInCluster
          ? 'border-[#E3C2B0] bg-white hover:border-[#B3401E]'
          : 'border-[#E4E1D8] bg-white hover:border-[#D2CEC2]'
      }`}
    >
      <div>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold tracking-wide text-[#A03A17]">
              {item.category}
            </span>
            {displayTag && (
              <button
                onClick={() => onSelectKeyword(displayTag)}
                className="rounded-md bg-[#F1EEE6] px-2 py-1 text-xs font-medium text-[#45423A] transition hover:bg-[#E4E1D8]"
              >
                #{displayTag}
              </button>
            )}
            {item.clusterCount > 1 && (
              <span className="rounded-md bg-[#F7E8E0] px-2 py-1 text-xs font-bold text-[#A03A17]">
                유사 불만 {item.clusterCount}건
              </span>
            )}
            {item.hasPaidIntentInCluster && (
              <span className="rounded-md bg-[#F7E8E0] px-2 py-1 text-xs font-bold text-[#A03A17]">
                유료의향
              </span>
            )}
          </div>

          {/* 찜하기(북마크) 버튼 + 날짜 */}
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] text-[#767264]">
              {new Date(item.created_at).toLocaleDateString('ko-KR')}
            </span>
            <button
              onClick={() => onToggleBookmark(item.id)}
              title={isBookmarked ? '찜 해제' : '아이디어 찜하기'}
              className={`rounded-lg border px-2 py-1 text-xs transition ${
                isBookmarked
                  ? 'border-[#E3C2B0] bg-[#F7E8E0] text-[#A03A17]'
                  : 'border-[#E4E1D8] bg-[#FAF9F6] text-[#6E6A5E] hover:border-[#E4E1D8] hover:text-[#A03A17]'
              }`}
            >
              {isBookmarked ? '★' : '☆'}
            </button>
          </div>
        </div>

        <h2 className="mb-3 text-base font-bold leading-snug text-[#191817]">
          “{item.problem_summary.replace('[💰유료의향] ', '')}”
        </h2>

        <div className="mb-4 border-l-2 border-[#B3401E] px-3.5 py-1">
          <div className="mb-1 text-[11px] font-bold tracking-wide text-[#A03A17]">
            추천 해결 툴 아이디어
          </div>
          <p className="text-sm leading-relaxed text-[#45423A]">
            {item.tool_idea}
          </p>
        </div>
      </div>

      <div className="space-y-3 border-t border-[#E4E1D8] pt-3">
        <button
          onClick={handleCopyClick}
          className={`flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition ${
            isCopied
              ? 'bg-[#2F6B4F] text-white'
              : 'bg-[#FBF3EE] text-[#A03A17] hover:bg-[#191817] hover:text-white'
          }`}
        >
          {isCopied
            ? copiedLabel || '보고서 복사 완료!'
            : 'AI 개발 개요서 프롬프트 복사'}
        </button>

        {/* 프롬프트 복사 직후 인라인 제휴 추천 + 클릭 트래킹 */}
        {hasCopiedOnce && (
          <div className="rounded-md border border-[#E3C2B0] bg-[#FBF3EE] px-3 py-2.5 text-[11px] leading-relaxed text-[#45423A]">
            <span className="mr-1 rounded bg-[#F7E8E0] px-1.5 py-0.5 text-[10px] font-bold text-[#A03A17]">
              광고
            </span>
            <span>{AFFILIATE_ADS.promptAction.text} </span>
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
              className="font-bold text-[#A03A17] underline decoration-[#B3401E]/50 underline-offset-2 hover:text-[#191817]"
            >
              {AFFILIATE_ADS.promptAction.linkLabel}
            </a>
          </div>
        )}

        {item.clusterCount > 1 ? (
          <div>
            <button
              onClick={() => setIsExpanded((prev) => !prev)}
              className="flex w-full items-center justify-between text-xs font-medium text-[#A03A17] hover:text-[#A03A17]"
            >
              <span>
                묶인 원문 사례 {item.clusterCount}개 {isExpanded ? '접기 ▲' : '모두 보기 ▼'}
              </span>
            </button>

            {isExpanded && (
              <ul className="mt-2 space-y-1.5 rounded-md bg-[#FAF9F6] p-2.5">
                {item.relatedItems.map((rel) => (
                  <li key={rel.id}>
                    <a
                      href={rel.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="line-clamp-1 block text-[11px] text-[#6E6A5E] hover:text-[#A03A17]"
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
            className="line-clamp-1 block text-xs text-[#6E6A5E] transition hover:text-[#A03A17]"
            title={item.source_title}
          >
            원문: {item.source_title}
          </a>
        )}
      </div>
    </div>
  );
}