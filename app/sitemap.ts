import type { MetadataRoute } from 'next';
import { createClient } from '@supabase/supabase-js';
import { clusterPainPoints } from '@/utils/clustering';
import type { PainPoint } from '@/types/painpoint';

const BASE_URL = 'https://painpick.vercel.app';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const { data: posts } = supabaseUrl && supabaseKey
    ? await createClient(supabaseUrl, supabaseKey)
        .from('blog_posts')
        .select('slug, updated_at')
        .eq('status', 'PUBLISHED')
    : { data: null };

  const { data: painPoints } = supabaseUrl && supabaseKey
    ? await createClient(supabaseUrl, supabaseKey)
        .from('pain_points')
        .select('*')
        .order('created_at', { ascending: false })
    : { data: null };

  const blogUrls: MetadataRoute.Sitemap = (posts || []).map((post) => ({
    url: `${BASE_URL}/blog/${post.slug}`,
    lastModified: new Date(post.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  // 클러스터 대표 ID가 상세 페이지 주소이므로, 화면에 노출되는 클러스터 전부를 사이트맵에 담는다
  const clusterUrls: MetadataRoute.Sitemap = clusterPainPoints(
    (painPoints || []) as PainPoint[]
  ).map((cluster) => ({
    url: `${BASE_URL}/painpoints/${cluster.id}`,
    lastModified: new Date(cluster.created_at),
    changeFrequency: 'weekly' as const,
    priority: cluster.clusterCount > 1 ? 0.7 : 0.5,
  }));

  return [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${BASE_URL}/blog`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    ...clusterUrls,
    ...blogUrls,
  ];
}
