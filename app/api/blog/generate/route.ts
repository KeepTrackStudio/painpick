import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { GoogleGenAI, Type } from '@google/genai';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export async function POST(req: Request) {
  try {
    // 1. 이미 블로그 글로 발행된 원본 pain_points ID 조회 (중복 방지)
    const { data: existingPosts } = await supabaseAdmin
      .from('blog_posts')
      .select('source_data_id')
      .not('source_data_id', 'is', null);

    const usedIds = existingPosts?.map((p) => p.source_data_id) || [];

    // 2. pain_points 테이블에서 아직 블로그화되지 않은 최신 데이터 1건 추출
    let query = supabaseAdmin
      .from('pain_points')
      .select('id, category, keyword, problem_summary, tool_idea, source_title, source_url, created_at')
      .order('created_at', { ascending: false })
      .limit(1);

    if (usedIds.length > 0) {
      query = query.not('id', 'in', `(${usedIds.join(',')})`);
    }

    const { data: painList, error: fetchError } = await query;

    if (fetchError) throw fetchError;
    if (!painList || painList.length === 0) {
      return NextResponse.json({ message: '새로 발행할 미사용 데이터가 없습니다.' }, { status: 404 });
    }

    const targetPain = painList[0];

    // 3. Gemini 3.5 Flash로 검색 엔진(구글/네이버) 최적화 SEO 블로그 글 생성
    const prompt = `
당신은 한국 직장인, 자영업자, 온라인 셀러, 1인 창업가를 위한 실무 인사이트 및 문제 해결 블로그 에디터입니다.
아래 [실제 수집된 시장 불만 데이터]만을 근거로 구글과 네이버 검색 상위 노출(SEO)을 목표로 하는 고품질 정보성 블로그 글을 작성하세요.

[작성 규칙]
1. 제공된 데이터에 없는 수치나 가상의 사례를 절대 지어내지 마세요.
2. 검색자가 실제로 검색창에 입력할 법한 현실적인 고민 키워드를 제목(title)과 소제목(##)에 자연스럽게 녹여내세요.
3. 본문(contentMd)은 1,500~2,000자 내외의 마크다운(Markdown) 형식으로 작성하며, 다음 구조를 따르세요:
   - 공감 도입부 (현업에서 겪는 구체적 상황)
   - 실제 포착된 현상 및 불편함 분석 (핵심 키워드와 문제 요약 기반)
   - 지금 당장 적용할 수 있는 현실적 해결 방법 2~3가지
   - 이 문제를 해결하는 작은 소프트웨어/자동화 아이디어 제안 (제공된 솔루션 아이디어 활용)
4. 말투는 ~합니다 / ~입니다 체의 신뢰감 있고 명확한 정보성 톤을 사용하세요.

[실제 수집된 시장 불만 데이터]
- 카테고리: ${targetPain.category || '일반'}
- 핵심 키워드: ${targetPain.keyword || ''}
- 원문 제목: ${targetPain.source_title || ''}
- 문제 요약: ${targetPain.problem_summary || ''}
- 도출된 솔루션/툴 아이디어: ${targetPain.tool_idea || ''}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slug: {
              type: Type.STRING,
              description: '영문 소문자와 하이픈(-)으로만 구성된 SEO URL 슬러그 (예: smartstore-excel-order-automation)',
            },
            title: {
              type: Type.STRING,
              description: '클릭을 유도하는 검색 최적화 한글 제목 (45자 이내)',
            },
            metaDescription: {
              type: Type.STRING,
              description: '검색 결과 미리보기용 요약 설명 (120~150자)',
            },
            summaryBox: {
              type: Type.STRING,
              description: '글 최상단에 들어갈 3줄 핵심 요약 (불릿 포인트)',
            },
            contentMd: {
              type: Type.STRING,
              description: '마크다운 형식의 블로그 본문 전체',
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'SEO 검색 태그 5개',
            },
            ctaText: {
              type: Type.STRING,
              description: '글 하단에서 PainPick 사이트 방문을 유도하는 자연스러운 한 줄 문구',
            },
          },
          required: ['slug', 'title', 'metaDescription', 'summaryBox', 'contentMd', 'tags', 'ctaText'],
        },
      },
    });

    const generated = JSON.parse(response.text!);
    const uniqueSlug = `${generated.slug}-${Date.now().toString().slice(-4)}`;

    // 4. Supabase blog_posts 테이블에 즉시 발행(PUBLISHED) 상태로 저장
    const { data: insertedPost, error: insertError } = await supabaseAdmin
      .from('blog_posts')
      .insert({
        source_data_id: targetPain.id,
        source_snapshot: targetPain,
        slug: uniqueSlug,
        title: generated.title,
        meta_description: generated.metaDescription,
        category: targetPain.category || 'INSIGHT',
        tags: generated.tags,
        summary_box: generated.summaryBox,
        content_md: generated.contentMd,
        cta_text: generated.ctaText,
        status: 'PUBLISHED',
        published_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertError) throw insertError;

    return NextResponse.json({
      success: true,
      post: insertedPost,
      url: `/blog/${insertedPost.slug}`,
    });
  } catch (error: any) {
    console.error('블로그 생성 오류:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// Vercel Cron 자동 실행용 GET 핸들러
export async function GET(req: Request) {
  const authHeader = req.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return POST(req);
}