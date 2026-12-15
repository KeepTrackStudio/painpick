import type { Metadata } from 'next';
import type { ClusteredPainPoint } from '@/types/painpoint';

const PAID_INTENT_TAG = '[💰유료의향] ';

/** 요약 앞에 붙는 유료의향 문자열 태그를 떼어 낸 표시용 문장 */
export function cleanSummary(summary: string): string {
  return (summary || '').replace(PAID_INTENT_TAG, '').trim();
}

function ellipsis(text: string, max: number): string {
  const value = text.trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).trimEnd()}…`;
}

/**
 * 클러스터마다 고유한 제목·설명·canonical을 만든다.
 * 제목 뒤에는 layout의 template('%s | PainPick KR')이 붙는다.
 */
export function buildClusterMetadata(cluster: ClusteredPainPoint): Metadata {
  const summary = cleanSummary(cluster.problem_summary);
  const count = cluster.clusterCount;
  const category = (cluster.category || '기타').trim();
  const keyword = (cluster.keyword || '').trim();

  const title = `${ellipsis(summary, 26)} · 원문 ${count}건`;
  const description = ellipsis(
    `${category} 분야에서 실제 원문 ${count}건으로 확인된 불편입니다. ${summary} 원문 근거와 해결 아이디어, 개발 프롬프트를 함께 확인하세요.`,
    150
  );

  const canonical = `/painpoints/${cluster.id}`;

  return {
    title,
    description,
    keywords: keyword ? [keyword, category, '시장 불편 데이터', 'SaaS 아이디어'] : [category],
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'article',
    },
  };
}
