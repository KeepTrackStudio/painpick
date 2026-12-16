import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import ReactMarkdown from 'react-markdown';
import type { Metadata } from 'next';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { data: post } = await supabase
    .from('blog_posts')
    .select('title, meta_description, tags')
    .eq('slug', slug)
    .eq('status', 'PUBLISHED')
    .single();

  if (!post) return { title: '게시글을 찾을 수 없습니다' };

  return {
    title: `${post.title} | PainPick`,
    description: post.meta_description,
    keywords: post.tags,
    openGraph: {
      title: post.title,
      description: post.meta_description,
      type: 'article',
    },
  };
}

export default async function BlogDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: post } = await supabase
    .from('blog_posts')
    .select('*')
    .eq('slug', slug)
    .eq('status', 'PUBLISHED')
    .single();

  if (!post) notFound();

  // DB에 이스케이프된 '\\n' 문자열이 들어있을 경우 실제 줄바꿈으로 변환
  const formattedSummary = post.summary_box ? post.summary_box.replace(/\\n/g, '\n') : null;
  const formattedContent = post.content_md ? post.content_md.replace(/\\n/g, '\n') : '';

  return (
    <article className="max-w-3xl mx-auto px-4 py-10">
      <Link href="/blog" className="text-sm text-gray-500 hover:text-gray-800">
        ← 전체 인사이트 목록으로
      </Link>

      <header className="mt-6 mb-8 border-b pb-6">
        <div className="flex items-center gap-2 text-xs text-blue-600 font-semibold mb-2">
          <span>{post.category}</span>
          <span>·</span>
          <time suppressHydrationWarning className="text-gray-500 font-normal">
            {new Date(post.published_at).toLocaleDateString('ko-KR')}
          </time>
        </div>
        <h1 className="text-3xl font-extrabold text-gray-900 leading-tight">{post.title}</h1>
      </header>

      {/* 상단 3줄 핵심 요약 박스 */}
      {formattedSummary && (
        <div className="bg-slate-50 border-l-4 border-blue-600 p-5 rounded-r-lg mb-8">
          <p className="text-xs font-bold text-blue-700 uppercase mb-2">핵심 요약</p>
          <div className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">
            {formattedSummary}
          </div>
        </div>
      )}

      {/* 마크다운 본문 (Tailwind 기본 리셋 대응용 커스텀 컴포넌트 적용) */}
      <div className="text-gray-800 leading-relaxed space-y-4">
        <ReactMarkdown
          components={{
            h2: ({ ...props }) => <h2 className="text-2xl font-bold text-gray-900 mt-10 mb-4 pb-2 border-b" {...props} />,
            h3: ({ ...props }) => <h3 className="text-xl font-bold text-gray-900 mt-7 mb-3" {...props} />,
            p: ({ ...props }) => <p className="text-base leading-7 text-gray-700 my-4" {...props} />,
            ul: ({ ...props }) => <ul className="list-disc pl-6 my-4 space-y-2 text-gray-700" {...props} />,
            li: ({ ...props }) => <li className="leading-7" {...props} />,
            hr: ({ ...props }) => <hr className="my-8 border-gray-200" {...props} />,
            strong: ({ ...props }) => <strong className="font-bold text-gray-900" {...props} />,
          }}
        >
          {formattedContent}
        </ReactMarkdown>
      </div>

      {/* 하단 PainPick 자연 유입 CTA 배너 */}
      <div className="mt-14 p-6 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl text-white">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
          PainPick Market Data
        </p>
        <h3 className="text-xl font-bold mt-1">
          {post.cta_text || '사람들이 진짜 돈 내고 해결하고 싶어 하는 불편함 데이터, 더 찾아보고 싶다면?'}
        </h3>
        <p className="text-sm text-blue-100 mt-2">
          한국 커뮤니티와 시장에서 실시간으로 수집되는 불만 패턴과 검증된 SaaS 아이디어를 무료로 확인해 보세요.
        </p>
        <Link
          href={`/?utm_source=blog&utm_medium=seo&utm_campaign=${post.slug}`}
          className="inline-block mt-4 bg-white text-blue-700 font-bold text-sm px-5 py-2.5 rounded-lg hover:bg-blue-50 transition"
        >
          PainPick에서 실시간 데이터 둘러보기 →
        </Link>
      </div>
    </article>
  );
}