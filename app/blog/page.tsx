import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'PainPick 인사이트 블로그 | 시장 불만 데이터 & 자동화 해결 가이드',
  description: '직장인, 자영업자, 쇼핑몰 셀러들이 매일 겪는 현실적인 불편함 데이터 분석과 실무 해결 가이드를 공유합니다.',
};

export const revalidate = 60;

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default async function BlogListPage() {
  const { data: posts } = await supabase
    .from('blog_posts')
    .select('id, slug, title, meta_description, category, tags, published_at, view_count')
    .eq('status', 'PUBLISHED')
    .order('published_at', { ascending: false });

  return (
    <main className="max-w-4xl mx-auto px-4 py-12">
      <div className="mb-6">
        <Link href="/" className="text-sm text-gray-500 hover:text-gray-800">
          ← PainPick 홈으로
        </Link>
      </div>

      <header className="mb-10 border-b pb-6">
        <span className="text-sm font-semibold text-blue-600">PAINPICK INSIGHTS</span>
        <h1 className="text-3xl font-bold mt-2">현실의 불편함 데이터 & 해결 노트</h1>
        <p className="text-gray-600 mt-2">
          실제 시장에서 반복적으로 터져 나오는 불만 데이터를 분석하고, 실무에서 바로 쓸 수 있는 해결책과 SaaS 아이디어를 정리합니다.
        </p>
      </header>

      <div className="space-y-6">
        {posts?.map((post) => (
          <article key={post.id} className="border rounded-xl p-6 hover:shadow-md transition bg-white">
            <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
              <span className="bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full font-medium">
                {post.category}
              </span>
              <span>·</span>
              <time suppressHydrationWarning>
                {new Date(post.published_at).toLocaleDateString('ko-KR')}
              </time>
            </div>

            <Link href={`/blog/${post.slug}`}>
              <h2 className="text-xl font-bold text-gray-900 hover:text-blue-600 transition">
                {post.title}
              </h2>
            </Link>

            <p className="text-gray-600 mt-2 text-sm line-clamp-2">{post.meta_description}</p>

            <div className="flex flex-wrap gap-2 mt-4">
              {post.tags?.map((tag: string) => (
                <span key={tag} className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                  #{tag}
                </span>
              ))}
            </div>
          </article>
        ))}

        {(!posts || posts.length === 0) && (
          <p className="text-center text-gray-500 py-16">아직 발행된 블로그 글이 없습니다.</p>
        )}
      </div>
    </main>
  );
}