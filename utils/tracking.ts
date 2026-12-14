import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export type AdSlot = 'sidebarMain' | 'promptAction' | 'feedNative' | 'bottom';

export async function trackAdClick(
  slot: AdSlot,
  partnerName: string,
  targetUrl: string
) {
  try {
    await supabase.from('ad_clicks').insert({
      slot,
      partner_name: partnerName,
      target_url: targetUrl,
    });
  } catch {
    // 사용자 이동을 막지 않도록 에러는 조용히 무시
  }
}