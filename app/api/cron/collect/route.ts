import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const SEARCH_QUERIES = [
  '스마트스토어 프로그램 없나요 자동화',
  '쿠팡 셀러 엑셀 노가다 프로그램 추천',
  '배민 자영업 정산 리뷰 관리 프로그램 없나요',
  '직장인 반복 업무 자동화 툴 없나요',
  'PDF 한글 변환 자동 정리 프로그램 추천',
  '유료라도 프로그램 없나요 찾습니다',
  '크롬 확장프로그램 만들어주실 분 없나요',
  '대학생 시간표 자소서 사이트 없나요',
  '유튜브 쇼츠 블로그 자동화 프로그램 없나요',
  '엑셀 정리 자동으로 해주는 사이트 없나요',
  '클리앙 프로그램 없나요 자동화',
  '뽐뿌 노가다 엑셀 프로그램 추천',
  '부동산 매물 분석 계산기 사이트 없나요',
  '세금계산서 부가세 정리 엑셀 프로그램 추천',
  '인스타 스레드 예약 업로드 툴 없나요',
  '취준생 공고 알림 포트폴리오 사이트 없나요',
  '개발자 사이드프로젝트 아이디어 불편한점',
  '돈 주고라도 쓰고 싶은 앱 프로그램 없나요',
];

// 현재 정상 작동하는 최신 모델 라인업 (트래픽 몰림 시 순차 폴백)
const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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
    const selectedQueries = [...SEARCH_QUERIES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 10);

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
          num: 20,
        }),
      }).then((res) => res.json())
    );

    const searchResponses = await Promise.all(searchPromises);

    const serperError = searchResponses.find((res) => res.message && !res.organic);
    if (serperError) {
      return NextResponse.json(
        { error: `검색 API 오류: ${serperError.message}` },
        { status: 400 }
      );
    }

    const seenUrls = new Set<string>();
    const allResults = searchResponses
      .flatMap((res) => res.organic || [])
      .filter((r: any) => {
        if (!r.link || seenUrls.has(r.link)) return false;
        seenUrls.add(r.link);
        return true;
      })
      .map((r: any) => ({
        title: r.title,
        snippet: r.snippet,
        link: r.link,
      }))
      .slice(0, 150);

    if (allResults.length === 0) {
      return NextResponse.json(
        { error: '검색 결과가 0건입니다. 다시 시도해주세요.' },
        { status: 200 }
      );
    }

    const prompt = `
당신은 1인 개발자(Indie Hacker)를 위한 마이크로 SaaS 기회 발굴 및 수요 분석 전문가다.
다음 한국 커뮤니티 검색 결과(${allResults.length}건)에서 단순 뉴스·기업 홍보·정치/잡담만 걸러내고, '1인 개발자가 웹앱·크롬 확장프로그램·자동화 툴로 해결할 수 있는 실질적인 불편함이나 툴 탐색 니즈(Pain Point)'를 **최소 20개 이상, 최대 35개까지** 빠짐없이 최대한 많이 추출하여 JSON 배열로 반환해라.

[입력 데이터]
${JSON.stringify(allResults)}

[추출 및 분류 규칙]
1. "프로그램 추천", "사이트 없나요", "자동화", "노가다", "엑셀", "불편하다", "유료라도" 등 소프트웨어나 웹 서비스로 해결 가능한 모든 질문과 불편 사례를 폭넓게 채택할 것.
2. keyword 필드에는 아래 표준 토픽 중 가장 잘 어울리는 1개를 정확히 넣을 것:
   - "스마트스토어/셀러"
   - "엑셀/정산 자동화"
   - "배민/자영업"
   - "PDF/문서변환"
   - "크롤링/데이터"
   - "유튜브/SNS"
   - "대학생/취업"
   - "크롬 확장프로그램"
   - "업무 생산성"
3. problem_summary는 타겟과 겪는 고통이 한눈에 드러나게 한 줄로 명확히 작성할 것. (유료 결제 의향이 보이면 문장 앞에 "[💰유료의향] "을 붙일 것)
4. tool_idea는 구체적인 구현 형태(웹 툴, 크롬 확장프로그램, 봇 등)와 예상 수익화 포인트를 포함해 바로 MVP로 만들 수 있게 제안할 것.
5. source_url은 입력 데이터의 link 값을 절대 수정하거나 자르지 말고 원본 그대로 유지할 것. (중복된 source_url은 한 번만 출력할 것)

[출력 JSON 형식 - 반드시 아래 6개 키만 포함된 순수 JSON 배열만 출력할 것]
[
  {
    "category": "자영업 | 직장인 | 학생 | 쇼핑 | 개발 | 기타 중 택1",
    "keyword": "표준 토픽 키워드",
    "problem_summary": "타겟과 불편함 요약",
    "tool_idea": "구체적인 MVP 아이디어 및 수익화 방안",
    "source_title": "원문 제목",
    "source_url": "원문 링크"
  }
]
`;

    let aiData: any = null;
    let lastErrorMsg = '';

    for (const model of GEMINI_MODELS) {
      const aiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              maxOutputTokens: 8192,
            },
          }),
        }
      );

      const data = await aiRes.json();
      if (data.candidates && data.candidates.length > 0) {
        aiData = data;
        break;
      }
      lastErrorMsg = data.error?.message || '응답 없음';
      // 트래픽 몰림 시 1.2초 대기 후 다음 모델로 재시도
      await sleep(1200);
    }

    if (!aiData || !aiData.candidates) {
      return NextResponse.json(
        { error: `Gemini 오류: ${lastErrorMsg}` },
        { status: 500 }
      );
    }

    const rawText = aiData.candidates[0]?.content?.parts?.[0]?.text || '[]';
    const parsedItems = JSON.parse(rawText);

    const uniqueMap = new Map<string, any>();
    for (const item of parsedItems) {
      const cleanUrl = String(item.source_url || '').trim();
      if (!cleanUrl || !item.problem_summary || uniqueMap.has(cleanUrl)) continue;

      uniqueMap.set(cleanUrl, {
        category: String(item.category || '기타'),
        keyword: String(item.keyword || '업무 생산성'),
        problem_summary: String(item.problem_summary),
        tool_idea: String(item.tool_idea || ''),
        source_title: String(item.source_title || '원문 보기'),
        source_url: cleanUrl,
      });
    }

    const sanitizedItems = Array.from(uniqueMap.values());

    if (sanitizedItems.length > 0) {
      const { error } = await supabase
        .from('pain_points')
        .upsert(sanitizedItems, { onConflict: 'source_url' });
      if (error) throw error;
    }

    return NextResponse.json({
      success: true,
      searched_count: allResults.length,
      inserted: sanitizedItems.length,
    });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json({ error: error.message || '수집 중 오류 발생' }, { status: 500 });
  }
}