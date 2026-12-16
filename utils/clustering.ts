import { ClusteredPainPoint, KeywordStat, PainPoint } from '@/types/painpoint';

export const CATEGORIES = ['전체', '자영업', '직장인', '학생', '쇼핑', '개발', '기타'];

const DISPLAY_CATEGORIES = CATEGORIES.slice(1);

/**
 * 수집 단계에서 제각각 들어온 카테고리 표기를 상단 필터와 같은
 * 표준 카테고리(자영업/직장인/학생/쇼핑/개발/기타)로 통일한다.
 * 매핑에 없는 값은 임의로 추정하지 않고 '기타'로 둔다.
 */
const CATEGORY_ALIASES: Record<string, string[]> = {
  자영업: ['자영업', '자영업자', '소상공인', '사장님', '배민', '가게', '식당', '카페 운영'],
  직장인: ['직장인', '회사원', '사무직', '업무', '업무 생산성', '생산성', '회사'],
  학생: ['학생', '대학생', '취준생', '취업', '학원', '교육', '학교'],
  쇼핑: ['쇼핑', '셀러', '스마트스토어', '쿠팡', '이커머스', '온라인 쇼핑', '쇼핑몰'],
  개발: ['개발', '개발자', '프로그래밍', '소프트웨어'],
  기타: ['기타', '일반', '부동산', '크리에이터', '유튜브', 'sns'],
};

export function normalizeCategory(rawCategory: string | null | undefined): string {
  const raw = (rawCategory || '').trim();
  if (!raw) return '기타';
  if (DISPLAY_CATEGORIES.includes(raw)) return raw;

  const lower = raw.toLowerCase();
  // '부동산/학원' 같은 복합 표기는 구성 요소 중 먼저 매칭되는 표준 카테고리를 쓴다.
  const parts = lower.split(/[/·,]/).map((part) => part.trim()).filter(Boolean);
  for (const part of parts.length > 0 ? parts : [lower]) {
    for (const [category, aliases] of Object.entries(CATEGORY_ALIASES)) {
      if (aliases.some((alias) => part === alias || part.includes(alias))) {
        return category;
      }
    }
  }
  return '기타';
}

function normalizeSourceUrl(rawUrl: string | null | undefined): string {
  const raw = (rawUrl || '').trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    url.hash = '';
    // 추적 파라미터만 다른 동일 원문을 같은 글로 본다.
    [...url.searchParams.keys()]
      .filter((key) => key.startsWith('utm_') || key === 'fbclid' || key === 'gclid')
      .forEach((key) => url.searchParams.delete(key));
    url.hostname = url.hostname.toLowerCase();
    return url.toString().replace(/\/$/, '');
  } catch {
    return raw.toLowerCase().replace(/\/$/, '');
  }
}

function normalizeSourceTitle(rawTitle: string | null | undefined): string {
  return (rawTitle || '')
    .toLowerCase()
    .replace(/[^가-힣a-z0-9]/g, '');
}

/**
 * 같은 원문이 여러 번 수집돼 건수가 부풀려지지 않도록 중복을 제거한다.
 * 기준은 정규화된 원문 URL, 또는 충분히 긴 정규화 제목의 완전 일치뿐이다.
 * 내용이 비슷하다는 이유만으로 지우는 휴리스틱은 쓰지 않는다.
 * 입력 순서(최신순)를 유지하므로 먼저 온 항목이 대표로 남는다.
 */
export function dedupePainPoints(items: PainPoint[]): PainPoint[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();

  return items.filter((item) => {
    const urlKey = normalizeSourceUrl(item.source_url);
    const titleKey = normalizeSourceTitle(item.source_title);
    // 짧은 제목('질문' 등)은 서로 다른 글일 수 있어 제목 기준 중복으로 보지 않는다.
    const usableTitleKey = titleKey.length >= 8 ? titleKey : '';

    if ((urlKey && seenUrls.has(urlKey)) || (usableTitleKey && seenTitles.has(usableTitleKey))) {
      return false;
    }
    if (urlKey) seenUrls.add(urlKey);
    if (usableTitleKey) seenTitles.add(usableTitleKey);
    return true;
  });
}

export const CHART_COLORS = [
  '#B3401E', // accent
  '#2F6B4F', // deep green
  '#8A6D3B', // ochre
  '#4A5D75', // slate blue
  '#7A5C7E', // muted plum
  '#5C594F', // warm gray
  '#96917F', // stone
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

  dedupePainPoints(items).forEach((rawItem) => {
    const item = { ...rawItem, category: normalizeCategory(rawItem.category) };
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
  dedupePainPoints(items).forEach((item) => {
    const raw = (item.keyword || '기타').trim();
    const label = raw.length > 15 ? normalizeCategory(item.category) : raw;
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
