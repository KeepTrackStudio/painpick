import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 개발 블로그가 아닌 '실제 질문/커뮤니티'가 상위에 뜨는 2~3단어 황금 조합 쿼리 (36개 풀)
const SEARCH_QUERIES = [
  // 지식인·카페 이커머스 셀러 질문
  '지식인 스마트스토어 주문 정리 엑셀',
  '카페 쿠팡 송장 엑셀 노가다',
  '지식인 위탁판매 품절 관리 방법',
  '카페 상세페이지 이미지 자르기 프로그램',
  '지식인 쇼핑몰 반품 정산 엑셀',
  '카페 구매대행 상품 수집 불편',

  // 자영업·소상공인 커뮤니티 질문
  '카페 배민 정산 내역 엑셀 계산',
  '지식인 가게 리뷰 관리 답글',
  '지식인 알바 급여 주휴수당 계산기',
  '카페 식당 예약 노쇼 관리 방법',
  '지식인 부가세 매출 영수증 정리',
  '카페 미용실 네일샵 고객관리 프로그램',

  // 직장인·사무직 실무 질문
  '지식인 엑셀 중복 제거 합치기 노가다',
  '지식인 PDF 표 엑셀 변환 방법',
  '지식인 한글 hwp 여러개 한번에 수정',
  '블라인드 반복업무 엑셀 매크로',
  '클리앙 엑셀 정리 프로그램 추천',
  '뽐뿌 노가다 줄여주는 사이트 추천',
  '지식인 견적서 발주서 양식 자동',
  '직장인 법인카드 영수증 정리 앱',

  // 크리에이터·마케터·SNS
  '지식인 유튜브 쇼츠 자막 작업',
  '지식인 인스타 댓글 추첨기 사이트',
  '카페 블로그 체험단 선정 정리',
  '지식인 네이버 카페 글쓰기 예약',

  // 학원·부동산·대학생·취준생
  '카페 학원 출결 문자 학부모 발송',
  '지식인 부동산 매물 관리 엑셀',
  '에브리타임 시간표 과제 정리 사이트',
  '취준생 자소서 글자수 관리 사이트',

  // 고의도 사이트/앱 탐색 질문
  '지식인 이런 사이트 없나요 추천',
  '클리앙 이런 프로그램 없나요',
  '뽐뿌 유료라도 쓰고 싶은 앱',
  '카페 돈 주고라도 맡기고 싶네요',
  '지식인 일일이 수작업 너무 귀찮네요',
  '클리앙 크롬 확장프로그램 추천',
  '카페 총무 회비 정산 엑셀 사이트',
  '지식인 이미지 텍스트 추출 한번에',
];

// 개발자 기술 블로그 / 강의 홍보 도메인 및 키워드 1차 사전 차단 리스트
const BLOCKED_DOMAINS = [
  'velog.io',
  'github.com',
  'medium.com',
  'brunch.co.kr',
  'yozm.wishket.com',
  'inflearn.com',
  'class101.net',
];

const BLOCKED_WORDS = [
  '클로드 코드',
  'claude code',
  'cursor',
  '커서 ai',
  '바이브 코딩',
  '파이썬 크롤링 강의',
  '개발자 로드맵',
];

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function extractPainPointsBatch(batchResults: any[]) {
  const prompt = `
당신은 1인 개발자를 위한 마이크로 SaaS 기회 발굴 전문가다.
다음 한국 커뮤니티/지식인 검색 결과(${batchResults.length}건)에서 단순 뉴스나 광고만 걸러내고, '1인 개발자가 간단한 웹 툴·계산기·변환기·크롬 확장프로그램으로 만들어 줄 수 있는 모든 불편함이나 방법 질문(Pain Point)'을 **최소 15개 이상, 최대 25개까지** 최대한 많이 추출하여 JSON 배열로 반환해라.

[입력 데이터]
${JSON.stringify(batchResults)}

[추출 및 분류 규칙]
1. 거창한 불편함이 아니더라도 "엑셀 어떻게 정리하나요", "PDF 변환 방법", "일일이 하기 귀찮네요", "사이트 추천해주세요" 등 **웹 툴로 만들어주면 사람들이 바로 쓸 만한 모든 실무/일상 질문**을 폭넓게 채택해라.
2. 단, 순수 개발자 코딩 튜토리얼이나 AI 개발 툴 사용법 글은 제외해라.
3. keyword 필드에는 아래 표준 토픽 중 가장 잘 어울리는 1개를 정확히 넣을 것:
  - "스마트스토어/셀러"
  - "엑셀/정산 자동화"
  - "배민/자영업"
  - "PDF/문서변환"
  - "유튜브/SNS"
  - "대학생/취업"
  - "부동산/학원"
  - "크롬 확장프로그램"
  - "업무 생산성"
3. problem_summary는 타겟과 겪는 불편함을 한 줄로 명확하게 작성할 것. (유료 결제 의향이나 "돈 주고라도" 뉘앙스가 있으면 앞에 "[💰유료의향] "을 붙일 것)
4. tool_idea는 비개발자가 별도 설치 없이 바로 쓸 수 있는 초간단 웹 툴/확장프로그램 MVP 아이디어를 제안할 것.
5. source_url은 입력 데이터의 link 값을 절대 수정하지 말고 원본 그대로 유지할 것.

[출력 JSON 형식 - 반드시 아래 6개 키만 포함된 순수 JSON 배열만 출력]
[
  {
    "category": "자영업 | 직장인 | 학생 | 쇼핑 | 기타 중 택1",
    "keyword": "표준 토픽 키워드",
    "problem_summary": "타겟과 불편함 요약",
    "tool_idea": "초간단 웹툴 MVP 아이디어",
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

async function batch2LengthCheck(batch: any[]) {
  if (batch.length === 0) return [];
  return extractPainPointsBatch(batch);
}

export async function GET(request: Request) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');

  let isAuthorized = Boolean(
    process.env.CRON_SECRET && token === process.env.CRON_SECRET
  );

  // CRON_SECRET이 아닌 경우, 로그인한 유저 토큰이 관리자 이메일인지 확인
  if (!isAuthorized && token) {
    const {
      data: { user },
    } = await supabase.auth.getUser(token);
    if (user?.email === 'oyc2902@gmail.com') {
      isAuthorized = true;
    }
  }

  if (!isAuthorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // 0. 이미 DB에 수집된 source_url 목록을 미리 불러와서 중복 탐색 원천 차단
    const { data: existingRows } = await supabase
      .from('pain_points')
      .select('source_url')
      .order('created_at', { ascending: false })
      .limit(2000);

    const existingUrlSet = new Set(
      (existingRows || []).map((r) => String(r.source_url || '').trim())
    );

    // 36개 풀에서 랜덤 16개 쿼리 * 20개 = 320개 검색 결과 스캔 (중복 제외 후 200개 확보)
    const selectedQueries = [...SEARCH_QUERIES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 16);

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

    const seenUrls = new Set<string>(existingUrlSet);
    const allResults = searchResponses
      .flatMap((res) => res.organic || [])
      .filter((r: any) => {
        const link = String(r.link || '').trim();
        if (!link || seenUrls.has(link)) return false;

        const lowerUrl = link.toLowerCase();
        const lowerTitle = String(r.title || '').toLowerCase();

        // 기술 블로그 도메인 및 AI 코딩 툴 키워드 1차 코드 레벨 차단
        if (BLOCKED_DOMAINS.some((domain) => lowerUrl.includes(domain))) return false;
        if (BLOCKED_WORDS.some((word) => lowerTitle.includes(word))) return false;

        seenUrls.add(link);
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
        { error: '새로운 검색 결과가 없습니다. 잠시 후 다시 시도해주세요.' },
        { status: 200 }
      );
    }

    // 200개를 100개씩 2배치 병렬 분석 (각 15~25개씩 총 30~50개 추출 목표)
    const mid = Math.ceil(allResults.length / 2);
    const [parsed1, parsed2] = await Promise.all([
      extractPainPointsBatch(allResults.slice(0, mid)),
      batch2LengthCheck(allResults.slice(mid)),
    ]);

    const uniqueMap = new Map<string, any>();
    for (const item of [...parsed1, ...parsed2]) {
      const cleanUrl = String(item.source_url || '').trim();
      if (!cleanUrl || existingUrlSet.has(cleanUrl) || !item.problem_summary || uniqueMap.has(cleanUrl)) {
        continue;
      }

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