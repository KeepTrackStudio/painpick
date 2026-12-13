import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// 개발자/AI 블로그를 피하고, 비개발자 실사용자의 '하소연·수작업 고통'만 잡는 순수 구어체 쿼리
const SEARCH_QUERIES = [
  // 이커머스 셀러의 실제 수작업 고통
  '스마트스토어 주문 정리 일일이 하시나요',
  '쿠팡 송장 엑셀 복붙 너무 귀찮네요',
  '위탁판매 품절 체크 수동으로 하시나요',
  '상세페이지 이미지 자르기 노가다 힘드네요',
  '쇼핑몰 반품 교환 정리 엑셀 미치겠네요',

  // 자영업자·사장님의 실제 고통
  '배민 쿠팡이츠 정산 내역 계산 너무 복잡해요',
  '가게 리뷰 답글 일일이 달기 너무 힘드네요',
  '알바 급여 주휴수당 계산 매달 헷갈리네요',
  '식당 예약 노쇼 문자 일일이 보내시나요',
  '매출 영수증 정리 부가세 때마다 스트레스',

  // 일반 사무직·직장인의 엑셀/문서 노가다
  '매일 엑셀 복붙 노가다 미치겠네요',
  'PDF 표 엑셀로 옮기는거 손으로 하시나요',
  '한글 hwp 파일 여러개 한번에 수정하는법',
  '거래처 견적서 발주서 일일이 작성하기 귀찮',
  '법인카드 영수증 정리 매달 노가다네요',
  '회의록 정리 녹음 듣고 타이핑 너무 오래걸려요',

  // 크리에이터·마케터의 반복 작업
  '유튜브 쇼츠 자막 일일이 치기 너무 힘드네요',
  '인스타 댓글 이벤트 추첨 일일이 하시나요',
  '블로그 체험단 선정 연락 일일이 돌리기 귀찮',

  // 전문직·학원·부동산·대학생
  '학원 출결 문자 학부모님께 일일이 보내시나요',
  '부동산 매물 장부 엑셀 정리 너무 불편하네요',
  '대학생 조별과제 자료 취합 너무 스트레스',
  '취준생 자소서 문항 글자수 정리 귀찮네요',

  // 순수 결제 의향 / 툴 탐색 호소
  '돈 주고라도 누가 대신 해줬으면 좋겠네요',
  '이거 편하게 해주는 사이트나 앱 없나요',
  '매번 손으로 하려니 시간 너무 아깝네요 사이트',
];

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-2.5-flash',
];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function extractPainPointsBatch(batchResults: any[]) {
  const prompt = `
당신은 1인 개발자(Indie Hacker)를 위해 '비개발자(자영업자, 셀러, 일반 사무직, 대학생)가 실제로 겪고 있는 수작업 고통(Pain Point)'만 발굴하는 냉철한 리서처다.

다음 검색 결과(${batchResults.length}건)를 엄격하게 검증하여 진짜 수요만 추출해라.

[입력 데이터]
${JSON.stringify(batchResults)}

[절대 제외 규칙 - 아래에 해당하면 무조건 버릴 것!]
1. "클로드 코드", "Cursor", "ChatGPT 사용법", "파이썬 코드", "노션 템플릿 소개", "AI 툴 추천" 등 **개발자/IT 블로거가 쓴 정보성 글이나 강의·홍보 글은 100% 제외**해라.
2. 자사 소프트웨어/앱을 홍보하는 기업 블로그나 광고 글 제외.
3. 개수를 억지로 채우지 마라. 진짜 사람이 불편함을 호소하거나 방법을 묻는 글만 골라라 (5개든 15개든 진짜만 추출).

[채택 기준]
- 비개발자가 업무나 일상에서 **"일일이 손으로 한다", "복붙 노가다", "너무 귀찮다", "계산이 복잡하다", "이거 해주는 사이트 없나"**라고 하소연하는 실제 질문·고민 글만 채택해라.

[출력 필드 규칙]
1. keyword: 아래 표준 토픽 중 1개 선택:
   - "스마트스토어/셀러"
   - "엑셀/정산 자동화"
   - "배민/자영업"
   - "PDF/문서변환"
   - "유튜브/SNS"
   - "대학생/취업"
   - "부동산/학원"
   - "업무 생산성"
2. problem_summary: 비개발자 타겟과 어떤 수작업 때문에 고통받는지 한 줄 요약 (결제 의향이 보이면 앞에 "[💰유료의향] " 추가)
3. tool_idea: 비개발자가 로그인 없이/간단히 쓸 수 있는 초간단 웹 툴 또는 크롬 확장프로그램 MVP 아이디어
4. source_url: 입력 데이터의 link 값을 절대 수정하지 말고 원본 그대로 유지할 것.

[출력 JSON 형식 - 반드시 아래 6개 키만 포함된 순수 JSON 배열만 출력]
[
  {
    "category": "자영업 | 직장인 | 학생 | 쇼핑 | 기타 중 택1",
    "keyword": "표준 토픽 키워드",
    "problem_summary": "타겟과 불편함 요약",
    "tool_idea": "비개발자 눈높이에 맞춘 초간단 웹툴 MVP 아이디어",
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
    const selectedQueries = [...SEARCH_QUERIES]
      .sort(() => Math.random() - 0.5)
      .slice(0, 12);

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
      .slice(0, 180);

    if (allResults.length === 0) {
      return NextResponse.json(
        { error: '검색 결과가 0건입니다. 다시 시도해주세요.' },
        { status: 200 }
      );
    }

    const mid = Math.ceil(allResults.length / 2);
    const [parsed1, parsed2] = await Promise.all([
      extractPainPointsBatch(allResults.slice(0, mid)),
      extractPainPointsBatch(allResults.slice(mid)),
    ]);

    const uniqueMap = new Map<string, any>();
    for (const item of [...parsed1, ...parsed2]) {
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