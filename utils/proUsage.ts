import { supabase } from '@/utils/supabase';

export type ProActionType =
  | 'prompt_copy'
  | 'paid_filter'
  | 'newsletter_subscribe'
  | 'newsletter_sent';

export async function recordProUsage(action: ProActionType) {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) return;

    // pro 플랜이면서 아직 pro_used_at이 null인 경우에만 최초 1회 기록
    await supabase
      .from('user_plans')
      .update({
        pro_used_at: new Date().toISOString(),
        pro_used_action: action,
      })
      .eq('user_id', user.id)
      .eq('plan', 'pro')
      .is('pro_used_at', null);
  } catch {
    // 사용자 경험 방해하지 않도록 에러 무시
  }
}