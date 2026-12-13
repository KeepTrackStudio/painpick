import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const SEARCH_QUERIES = [
  'site:clien.net "프로그램 없나요" OR "사이트 없나요" OR "자동화"',
  'site:ppomppu.co.kr "노가다" OR "불편하네요" OR "엑셀"',
  'site:kin.naver.com "일일이" OR "프로그램 추천" OR "매크로"',
  'site:dcinside.com "웹사이트 없나" OR "만들어줄 사람" OR "귀찮다"',
];

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    // 1. 4개 쿼리를 동시에 검색해서 풍부한 결과 확보 (기간: 최근 1년 qdr:y)
    const searchPromises = SEARCH_QUERIES.map((q) =>
      fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: {
          'X-API-KEY': process.env.SERPER_API_KEY!,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          q,
          gl: 'kr',
          hl: 'ko',
          tbs: 'qdr:y',
          num: 10,
        }),
      }).then((res) => res.json())
    );

    const searchResponses = await Promise.all(searchPromises);
    const allResults = searchResponses.flatMap((res, idx) =>
      (res.organic || []).map((r: any) => ({
        keyword: SEARCH_QUERIES[idx],
        title: r.title,
        snippet: r.snippet,
        link: r.link,
      }))
    );

    if (allResults.length === 0) {
      return NextResponse.json({ message: '검색 API 응답이 비어있습니다.', raw: searchResponses });
    }

    // 2. Gemini 3.5 Flash-Lite에게 분류 요청
    const prompt = `
다음은 한국 웹사이트에서 수집한 검색 결과 목록이다.
광고글이나 단순 잡담은 제외하고, '웹사이트나 소프트웨어 툴, 서비스로 해결할 수 있는 사람들의 실질적인 불편함(Pain Point)'을 최소 5개 이상 골라 JSON 배열로 반환해라.

[입력 데이터]
${JSON.stringify(allResults)}

[출력 JSON 형식 - 반드시 순수 JSON 배열만 출력할 것]
[
  {
    "category": "자영업 | 직장인 | 학생 | 쇼핑 | 개발 | 기타 중 택1",
    "keyword": "입력 데이터의 keyword 값 그대로 유지",
    "problem_summary": "사용자가 겪고 있는 불편함을 한 줄로 명확하게 요약",
    "tool_idea": "이 불편함을 해결하기 위해 1인 개발자가 만들 수 있는 초간단 웹 툴 아이디어",
    "source_title": "원문 제목",
    "source_url": "원문 링크"
  }
]
`;

    const aiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    const aiData = await aiRes.json();

    // 만약 Gemini API 키 오류 등이 발생하면 화면에 원인 출력
    if (!aiData.candidates) {
      return NextResponse.json({ error: 'Gemini 응답 오류', detail: aiData }, { status: 500 });
    }

    const rawText = aiData.candidates[0]?.content?.parts?.[0]?.text || '[]';
    const parsedItems = JSON.parse(rawText);

    if (parsedItems.length > 0) {
      const { error } = await supabase
        .from('pain_points')
        .upsert(parsedItems, { onConflict: 'source_url' });
      if (error) throw error;
    }

    return NextResponse.json({
      success: true,
      searched_count: allResults.length,
      inserted: parsedItems.length,
    });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: error.message || '수집 중 오류 발생' }, { status: 500 });
  }
}