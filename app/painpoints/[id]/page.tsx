import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PainPointDetailClient from '@/components/PainPointDetailClient';
import { getClusterById, getClusters } from '@/utils/painpointData';
import { buildClusterMetadata } from '@/utils/painpointSeo';

export const revalidate = 3600;

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const cluster = await getClusterById(id);

  if (!cluster) {
    return {
      title: '불편 데이터를 찾을 수 없습니다',
      robots: { index: false, follow: true },
    };
  }

  return buildClusterMetadata(cluster);
}

export default async function PainPointDetailPage({ params }: Props) {
  const { id } = await params;
  const cluster = await getClusterById(id);

  if (!cluster) notFound();

  // 같은 카테고리의 다른 클러스터 3개 (내부 링크 순환)
  const clusters = await getClusters();
  const relatedClusters = clusters
    .filter((c) => c.id !== cluster.id && c.category === cluster.category)
    .slice(0, 3);

  return <PainPointDetailClient cluster={cluster} relatedClusters={relatedClusters} />;
}
