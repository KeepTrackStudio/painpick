import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const SEARCH_QUERIES = [
  // 1. 이커머스·셀러 (스마트스토어, 쿠팡, 소싱)
  '(site:cafe.naver.com OR site:clien.net OR site:ppomppu.co.kr) ("스마트스토어" OR "쿠팡윙" OR "위탁판매") ("프로그램 없나요" OR "자동화" OR "노가다" OR "엑셀 정리")',
  '("상세페이지" OR "송장" OR "재고관리" OR "키워드 분석") ("프로그램 추천" OR "툴 없나요" OR "매크로" OR "귀찮아 죽겠")',

  // 2. 자영업자·소상공인 (배민, 쿠팡이츠, 정산, 리뷰)
  '("배민" OR "쿠팡이츠" OR "자영업" OR "가게 운영") ("프로그램 없나요" OR "자동화" OR "정산" OR "리뷰 관리" OR "예약 관리")',
  '("세금계산서" OR "부가세" OR "매출 정리" OR "알바 급여") ("엑셀" OR "프로그램 추천" OR "자동으로 해주는")',

  // 3. 직장인·마케터·프리랜서 (반복 업무, PDF/한글, 보고서)
  '(site:blind.com OR site:okky.kr OR site:clien.net) ("반복 업무" OR "노가다" OR "자동화" OR "크롤링") ("툴 없나요" OR "프로그램 없나요" OR "만들고 싶")',
  '("PDF" OR "한글 hwp" OR "영수증 정리" OR "회의록") ("변환 프로그램" OR "자동 정리" OR "유료라도")',

  // 4. 크리에이터·블로그·유튜브·스레드
  '("유튜브 쇼츠" OR "릴스" OR "블로그 포스팅" OR "스레드") ("자동화" OR "프로그램 없나요" OR "자막" OR "썸네일" OR "예약 업로드")',

  // 5. 대학생·취준생·공시생
  '(site:everytime.kr OR site:orbi.kr OR site:dcinside.com) ("시간표" OR "자소서" OR "학점" OR "족보" OR "과제") ("사이트 없나요" OR "앱 없나요" OR "만들어주세요")',
  '("면접" OR "포트폴리오" OR "공고 알림" OR "스터디") ("사이트 추천" OR "웹사이트 없나요" OR "불편해")',

  // 6. 직접 돈을 내겠다는 고의도(High-Intent) 결제 시그널
  '("유료라도" OR "돈 주고라도" OR "구독해서라도") ("프로그램" OR "사이트" OR "앱" OR "서비스") ("없나요" OR "찾습니다")',
];

export async function GET(request: Request) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const authHeader = request.headers.get('authorization');
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    // 10개 쿼리 중 매번 랜덤 6개를 뽑아 API 크레딧 절약 + 다양한 주제 수집
    const selectedQueries = [...SEARCH_QUERIES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 6);

    const searchPromises = selectedQueries.map((q) =>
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
        keyword: selectedQueries[idx],
        title: r.title,
        snippet: r.snippet,
        link: r.link,
      }))
    );

    if (allResults.length === 0) {
      return NextResponse.json({ message: '검색 API 응답이 비어있습니다.', raw: searchResponses });
    }

    const prompt = `
당신은 1인 개발자(Indie Hacker)를 위한 마이크로 SaaS 기회 발굴 전문가다.
다음 한국 커뮤니티 검색 결과에서 단순 뉴스·기업 홍보·정치/잡담·오프라인 불만은 철저히 걸러내고, '1인 개발자가 1~2주 안에 웹앱·크롬 확장프로그램·자동화 툴로 만들어 수익화할 수 있는 실질적인 불편함(Pain Point)'만 엄선하여 JSON 배열로 반환해라.

[입력 데이터]
${JSON.stringify(allResults)}

[추출 규칙]
1. 단순 불평이 아닌, 반복 업무나 불편을 소프트웨어로 해결하려는 구체적 니즈가 있는 항목만 고를 것 (최소 5개~최대 12개).
2. problem_summary는 타겟(예: 쿠팡 셀러, 배민 사장님, 직장인 등)과 겪는 고통이 한눈에 드러나게 한 줄로 명확히 작성할 것.
3. tool_idea는 구체적인 구현 형태(웹 툴, 크롬 확장프로그램, 봇 등)와 예상 수익화 포인트(예: 월 구독, 건당 결제)를 포함해 바로 MVP로 만들 수 있게 제안할 것.
4. source_url은 입력 데이터의 link 값을 절대 수정하거나 자르지 말고 원본 그대로 유지할 것.

[출력 JSON 형식 - 반드시 순수 JSON 배열만 출력할 것]
[
  {
    "category": "자영업 | 직장인 | 학생 | 쇼핑 | 개발 | 기타 중 택1",
    "keyword": "입력 데이터의 keyword 값 그대로 유지",
    "problem_summary": "타겟과 불편함을 한 줄로 명확하게 요약",
    "tool_idea": "구체적인 웹/확장프로그램 MVP 아이디어 및 수익화 방안",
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