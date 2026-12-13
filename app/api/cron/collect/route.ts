import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 42개 한국 니치 시장 & 직군별 고의도 자연어 쿼리 풀 (Serper 무료 계정 100% 통과)
const SEARCH_QUERIES = [
  // 이커머스·셀러·구매대행
  '스마트스토어 프로그램 없나요 자동화',
  '쿠팡 셀러 엑셀 노가다 프로그램 추천',
  '해외직구 구매대행 상품 수집 프로그램 없나요',
  '상세페이지 작업 자동화 툴 없나요',
  '쇼핑몰 재고관리 송장 프로그램 추천',
  '리셀 크림 번개장터 시세 알림 사이트 없나요',

  // 자영업·소상공인·오프라인 매장
  '배민 자영업 정산 리뷰 관리 프로그램 없나요',
  '식당 카페 예약 노쇼 관리 프로그램 추천',
  '미용실 네일샵 고객관리 프로그램 불편',
  '헬스장 필라테스 회원관리 프로그램 없나요',
  '세금계산서 부가세 정리 엑셀 프로그램 추천',
  '알바 급여 스케줄 자동 계산 사이트 없나요',

  // 직장인·마케터·영업·회계
  '직장인 반복 업무 자동화 툴 없나요',
  'PDF 한글 변환 자동 정리 프로그램 추천',
  '엑셀 정리 자동으로 해주는 사이트 없나요',
  '견적서 발주서 자동 생성 프로그램 없나요',
  '회의록 녹음 요약 자동화 툴 추천',
  '영업 DB 수집 크롤링 프로그램 없나요',
  '법카 영수증 정리 자동화 앱 없나요',

  // 크리에이터·블로그·SNS·디자인
  '유튜브 쇼츠 블로그 자동화 프로그램 없나요',
  '인스타 스레드 예약 업로드 툴 없나요',
  '영상 편집 자막 자동 생성 프로그램 추천',
  '블로그 키워드 황금키워드 분석 사이트 없나요',
  '네이버 카페 자동 포스팅 관리 툴 없나요',

  // 전문직·학원·부동산·의료
  '학원 강사 출결 성적 관리 프로그램 없나요',
  '부동산 매물 분석 계산기 사이트 없나요',
  '공인중개사 매물 관리 프로그램 불편',
  '병원 약국 환자 안내 자동화 프로그램 없나요',

  // 대학생·취준생·개발자·생산성
  '대학생 시간표 자소서 사이트 없나요',
  '취준생 공고 알림 포트폴리오 사이트 없나요',
  '개발자 사이드프로젝트 아이디어 불편한점',
  '노션 연동 자동화 툴 만들어주실 분',
  '크롬 확장프로그램 만들어주실 분 없나요',

  // 커뮤니티 고의도 결제 시그널
  '유료라도 프로그램 없나요 찾습니다',
  '돈 주고라도 쓰고 싶은 앱 프로그램 없나요',
  '구독해서라도 쓸 의향 프로그램 없나요',
  '클리앙 프로그램 없나요 자동화',
  '뽐뿌 노가다 엑셀 프로그램 추천',
  '블라인드 반복업무 매크로 프로그램 없나요',
  '오르비 에브리타임 이런 사이트 없나요',
  '디시인사이드 매크로 프로그램 만들어주실분',
  '메이크샵 카페24 앱 없나요 불편',
];

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// AI 배치 호출 함수 (100개씩 병렬 처리용)
async function extractPainPointsBatch(batchResults: any[]) {
  const prompt = `
당신은 1인 개발자(Indie Hacker)를 위한 마이크로 SaaS 기회 발굴 전문가다.
다음 한국 커뮤니티 검색 결과(${batchResults.length}건)에서 단순 뉴스·기업 홍보·정치/잡담만 걸러내고, '1인 개발자가 웹앱·크롬 확장프로그램·자동화 툴로 해결할 수 있는 실질적인 불편함이나 툴 탐색 니즈(Pain Point)'를 **최소 15개 이상, 최대 30개까지** 최대한 많이 추출하여 JSON 배열로 반환해라.

[입력 데이터]
${JSON.stringify(batchResults)}

[추출 및 분류 규칙]
1. "프로그램 추천", "사이트 없나요", "자동화", "노가다", "엑셀", "불편하다", "유료라도" 등 소프트웨어나 웹 서비스로 해결 가능한 모든 질문과 불편 사례를 폭넓게 채택할 것.
2. keyword 필드에는 아래 표준 토픽 중 가장 잘 어울리는 1개를 정확히 넣을 것 (없으면 6글자 이내 핵심 직군/토픽명 생성):
   - "스마트스토어/셀러"
   - "엑셀/정산 자동화"
   - "배민/자영업"
   - "PDF/문서변환"
   - "크롤링/데이터"
   - "유튜브/SNS"
   - "대학생/취업"
   - "크롬 확장프로그램"
   - "부동산/금융"
   - "학원/교육"
   - "업무 생산성"
3. problem_summary는 타겟과 겪는 고통이 한눈에 드러나게 한 줄로 명확히 작성할 것. (유료 결제 의향이 보이면 문장 앞에 "[💰유료의향] "을 붙일 것)
4. tool_idea는 구체적인 구현 형태(웹 툴, 크롬 확장프로그램, 봇 등)와 예상 수익화 포인트를 포함해 바로 MVP로 만들 수 있게 제안할 것.
5. source_url은 입력 데이터의 link 값을 절대 수정하거나 자르지 말고 원본 그대로 유지할 것.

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
      const rawText = data.candidates[0]?.content?.parts?.[0]?.text || '[]';
      return JSON.parse(rawText);
    }
    await sleep(1000);
  }
  return [];
}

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
    // 42개 풀에서 랜덤 14개 쿼리 * 20개 = 한 번에 280개 검색 결과 스캔
    const selectedQueries = [...SEARCH_QUERIES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 14);

    const searchPromises = selectedQueries.map((q, idx) =>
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
          // 절반은 최근 1년 이내 최신 글 우선 탐색
          ...(idx % 2 === 0 ? { tbs: 'qdr:y' } : {}),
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
      .slice(0, 200);

    if (allResults.length === 0) {
      return NextResponse.json(
        { error: '검색 결과가 0건입니다. 다시 시도해주세요.' },
        { status: 200 }
      );
    }

    // 200개를 100개씩 2개 배치로 쪼개서 Gemini 병렬 동시 분석 (속도 유지 + 추출량 2배)
    const mid = Math.ceil(allResults.length / 2);
    const batch1 = allResults.slice(0, mid);
    const batch2 = allResults.slice(mid);

    const [parsed1, parsed2] = await Promise.all([
      extractPainPointsBatch(batch1),
      batch2.length > 0 ? extractPainPointsBatch(batch2) : Promise.resolve([]),
    ]);

    const combinedParsed = [...parsed1, ...parsed2];

    const uniqueMap = new Map<string, any>();
    for (const item of combinedParsed) {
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