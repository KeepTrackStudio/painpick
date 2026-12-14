import { ClusteredPainPoint, KeywordStat, PainPoint } from '@/types/painpoint';

export const CATEGORIES = ['전체', '자영업', '직장인', '학생', '쇼핑', '개발', '기타'];

export const CHART_COLORS = [
  '#6366f1', // indigo
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#8b5cf6', // violet
  '#f97316', // orange
];

export function extractCoreTokens(text: string): string[] {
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

export function clusterPainPoints(items: PainPoint[]): ClusteredPainPoint[] {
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
}

export function buildKeywordStats(items: PainPoint[]): KeywordStat[] {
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
}