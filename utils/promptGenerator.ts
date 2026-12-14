// utils/promptGenerator.ts
import { ClusteredPainPoint, PainPoint } from '@/types/painpoint';

export const DAILY_FREE_PRO_LIMIT = 3;

export interface PromptCopyResult {
  promptText: string;
  isProQuality: boolean;
  remainingDailyPro: number; // 오늘 남은 고퀄리티 프롬프트 횟수 (0이면 기본 퀄리티로 전환됨)
}

function getTodayStorageKey(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `painpick_daily_pro_prompt_${yyyy}-${mm}-${dd}`;
}

/**
 * 오늘 사용한 고퀄리티 프롬프트 횟수 조회 (날짜가 바뀌면 자동 초기화)
 */
export function getTodayProPromptUsedCount(): number {
  if (typeof window === 'undefined') return 0;
  return Number(localStorage.getItem(getTodayStorageKey()) || '0');
}

/**
 * 오늘 남은 고퀄리티 프롬프트 횟수 조회
 */
export function getRemainingDailyProCount(): number {
  const used = getTodayProPromptUsedCount();
  return Math.max(0, DAILY_FREE_PRO_LIMIT - used);
}

/**
 * 1) PRO 풀스펙 고퀄리티 프롬프트 (PRD + DB 스키마 + 코드 + 수익화/런칭 전략)
 */
function buildProFullPrompt(item: PainPoint | ClusteredPainPoint): string {
  const cleanProblem = item.problem_summary.replace('[💰유료의향] ', '');
  const clusterCount = 'clusterCount' in item ? item.clusterCount : 1;
  const hasPaidIntent =
    'hasPaidIntentInCluster' in item
      ? item.hasPaidIntentInCluster
      : item.problem_summary.includes('[💰유료의향]');

  const relatedTitles =
    'relatedItems' in item && item.relatedItems && item.relatedItems.length > 0
      ? item.relatedItems
          .slice(0, 5)
          .map((r, idx) => `  ${idx + 1}. ${r.source_title}`)
          .join('\n')
      : `  1. ${item.source_title}`;

  return `당신은 연 매출 10억 원 이상 마이크로 SaaS를 다수 출시한 시니어 풀스택 프로덕트 아키텍트입니다.
아래 한국 시장의 검증된 페인포인트를 해결하는 상용 수준 웹 SaaS의 [상세 PRD + DB 스키마 + 프로토타입 코드 + 수익화 전략]을 작성해 주세요.

[1. 시장 수요 및 타겟 문제 (Pain Point)]
- 카테고리 / 토픽: ${item.category} (#${item.keyword || '일반'})
- 핵심 불편함: ${cleanProblem}
- 수요 검증 강도: 유사 불만 ${clusterCount}건 동시 포착 / 유료 결제 의향 신호 ${hasPaidIntent ? '높음(직접 언급 포함)' : '보통'}
- 실제 사용자 원문 사례:
${relatedTitles}

[2. 제안 솔루션 방향]
- ${item.tool_idea}

[3. 산출물 요청 (단계별 빠짐없이 작성)]
1) 핵심 기능 3가지로 압축된 실전 MVP PRD (타겟 페르소나, 핵심 유저 플로우, 기존 대안 대비 차별점)
2) Supabase(PostgreSQL) 테이블 스키마 SQL 및 Next.js App Router + Tailwind CSS 기반 핵심 UI/로직 프로토타입 코드
3) 초기 결제 전환율을 높이는 가격 정책(Freemium/구독) 및 한국 커뮤니티 첫 100명 유입 런칭 시나리오`;
}

/**
 * 2) 기본(라이트) 프롬프트 (일일 무료 3회 소진 후 제공 — 복사는 되지만 퀄리티 하향)
 */
function buildBasicLitePrompt(item: PainPoint | ClusteredPainPoint): string {
  const cleanProblem = item.problem_summary.replace('[💰유료의향] ', '');
  return `아래 사용자 불편함을 해결하는 간단한 웹 서비스 아이디어를 정리해 줘.

- 분야: ${item.category}
- 핵심 불편함: ${cleanProblem}
- 해결 아이디어 방향: ${item.tool_idea}

위 내용을 바탕으로 핵심 기능 3가지와 간단한 화면 구성을 요약해 줘.`;
}

/**
 * 플랜 및 일일 3회 한도에 따라 프롬프트 퀄리티를 자동 분기하여 반환 (복사는 항상 허용)
 */
export function generatePromptByPlan(
  item: PainPoint | ClusteredPainPoint,
  userPlan: 'free' | 'pending' | 'pro'
): PromptCopyResult {
  // PRO 유저는 무제한 풀스펙 고퀄리티 프롬프트
  if (userPlan === 'pro') {
    return {
      promptText: buildProFullPrompt(item),
      isProQuality: true,
      remainingDailyPro: Infinity,
    };
  }

  // 무료 유저: 오늘 3회 이내면 풀스펙, 3회 소진 후에는 기본(라이트) 퀄리티로 전환
  const storageKey = getTodayStorageKey();
  const usedCount = getTodayProPromptUsedCount();

  if (usedCount < DAILY_FREE_PRO_LIMIT) {
    const nextUsed = usedCount + 1;
    localStorage.setItem(storageKey, String(nextUsed));

    return {
      promptText: buildProFullPrompt(item),
      isProQuality: true,
      remainingDailyPro: Math.max(0, DAILY_FREE_PRO_LIMIT - nextUsed),
    };
  }

  return {
    promptText: buildBasicLitePrompt(item),
    isProQuality: false,
    remainingDailyPro: 0,
  };
}