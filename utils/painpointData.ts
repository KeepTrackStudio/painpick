import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { clusterPainPoints } from '@/utils/clustering';
import type { ClusteredPainPoint, PainPoint } from '@/types/painpoint';

export const SITE_URL = 'https://painpick.vercel.app';

function getServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

/**
 * 수집된 페인포인트 원문 전체.
 * 455건을 매 요청마다 다시 받으면 1초 이상 걸리므로 1시간 동안 결과를 재사용한다.
 */
const loadPainPoints = unstable_cache(
  async (): Promise<PainPoint[]> => {
    const supabase = getServerClient();
    if (!supabase) return [];

    const { data, error } = await supabase
      .from('pain_points')
      .select('*')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data as PainPoint[];
  },
  ['pain-points-all'],
  { revalidate: 3600, tags: ['pain-points'] }
);

/** 같은 요청 안에서 generateMetadata와 페이지 컴포넌트가 조회를 공유한다 */
export const getPainPoints = cache(loadPainPoints);

/** 사이트와 같은 규칙으로 묶은 클러스터 목록 (점수 내림차순) */
export const getClusters = cache(async (): Promise<ClusteredPainPoint[]> => {
  return clusterPainPoints(await getPainPoints());
});

/** URL의 id로 클러스터 찾기: 대표 ID 우선, 없으면 클러스터에 묶인 원문 ID로 탐색 */
export const getClusterById = cache(
  async (id: string): Promise<ClusteredPainPoint | undefined> => {
    const clusters = await getClusters();
    const direct = clusters.find((c) => c.id === id);
    if (direct) return direct;
    return clusters.find((c) => c.relatedItems?.some((rel) => rel.id === id));
  }
);
