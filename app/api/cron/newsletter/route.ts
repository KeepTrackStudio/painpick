import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { clusterPainPoints } from '@/utils/clustering';

// 서버 전용 Supabase 클라이언트 (RLS 우회 조회를 위해 Service Role Key 우선 사용)
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET(request: Request) {
  try {
    // 1. 보안 검증 (Vercel Cron 또는 관리자 수동 호출)
    const authHeader = request.headers.get('authorization');
    const { searchParams } = new URL(request.url);
    const querySecret = searchParams.get('secret');
    const cronSecret = process.env.CRON_SECRET;

    if (
      cronSecret &&
      authHeader !== `Bearer ${cronSecret}` &&
      querySecret !== cronSecret
    ) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      return NextResponse.json(
        { error: 'RESEND_API_KEY가 설정되지 않았습니다.' },
        { status: 500 }
      );
    }

    // 2. 구독자 목록 조회
    const { data: subscribers, error: subError } = await supabase
      .from('subscribers')
      .select('email');

    if (subError) throw subError;
    if (!subscribers || subscribers.length === 0) {
      return NextResponse.json({
        success: true,
        sent: 0,
        message: '발송할 구독자가 없습니다.',
      });
    }

    // 3. 최신 페인포인트 데이터에서 황금 아이템 TOP 3 추출
    const { data: painPoints, error: ppError } = await supabase
      .from('pain_points')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (ppError) throw ppError;
    const clustered = clusterPainPoints(painPoints || []);
    const top3 = clustered.slice(0, 3);

    if (top3.length === 0) {
      return NextResponse.json({
        success: true,
        sent: 0,
        message: '발송할 아이템 데이터가 없습니다.',
      });
    }

    // 4. 이메일 HTML 본문 생성
    const todayStr = new Date().toLocaleDateString('ko-KR', {
      timeZone: 'Asia/Seoul',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
    });

    const itemsHtml = top3
      .map((item, idx) => {
        const cleanProblem = item.problem_summary.replace('[💰유료의향] ', '');
        return `
          <div style="margin-bottom: 16px; padding: 16px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #f8fafc;">
            <div style="margin-bottom: 6px;">
              <span style="display: inline-block; padding: 2px 8px; background: #f59e0b; color: #0f172a; font-weight: 800; font-size: 11px; border-radius: 6px;">
                TOP ${idx + 1}
              </span>
              <span style="margin-left: 6px; font-size: 12px; color: #6366f1; font-weight: 700;">
                ${item.category}
              </span>
              ${
                item.hasPaidIntentInCluster
                  ? `<span style="margin-left: 6px; font-size: 11px; color: #d97706; font-weight: 700;">💰 유료의향 포착</span>`
                  : ''
              }
            </div>
            <h3 style="margin: 6px 0; font-size: 15px; color: #0f172a;">
              “${cleanProblem}”
            </h3>
            <p style="margin: 6px 0 10px; font-size: 13px; color: #059669; font-weight: 600;">
              💡 추천 MVP: ${item.tool_idea}
            </p>
            <a href="${item.source_url}" style="font-size: 12px; color: #4f46e5; text-decoration: none;">
              원문 확인하기 →
            </a>
          </div>
        `;
      })
      .join('');

    const htmlBody = `
      <div style="max-width: 560px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b;">
        <div style="padding: 20px; background: #0f172a; border-radius: 14px 14px 0 0; color: #ffffff;">
          <div style="font-size: 11px; color: #fbbf24; font-weight: 700; letter-spacing: 0.05em;">
            PAINPICK KR · PRO DAILY BRIEF
          </div>
          <h1 style="margin: 6px 0 0; font-size: 20px;">
            🏆 ${todayStr} 오늘의 황금 아이템 TOP 3
          </h1>
        </div>
        <div style="padding: 20px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 14px 14px;">
          <p style="font-size: 13px; color: #475569; margin-top: 0;">
            유료 결제 의향과 반복 수요 빈도를 분석해 오늘 바로 1인 개발로 착수하기 좋은 아이템 3가지를 추렸습니다.
          </p>
          ${itemsHtml}
          <div style="margin-top: 20px; text-align: center;">
            <a href="${process.env.NEXT_PUBLIC_SITE_URL || 'https://painpick.vercel.app'}"
               style="display: inline-block; padding: 12px 24px; background: #4f46e5; color: #ffffff; font-weight: 700; font-size: 13px; border-radius: 10px; text-decoration: none;">
              PainPick KR에서 AI 개발 프롬프트 복사하기
            </a>
          </div>
          <p style="margin-top: 24px; font-size: 11px; color: #94a3b8; text-align: center;">
            Built by KeepTrackStudio · 수신 중지는 사이트 좌측 뉴스레터 박스에서 언제든 가능합니다.
          </p>
        </div>
      </div>
    `;

    // 5. Resend API로 구독자별 개별 발송
    let sentCount = 0;
    const errors: string[] = [];

    for (const sub of subscribers) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'PainPick KR <onboarding@resend.dev>',
          to: sub.email,
          subject: `[PainPick KR] 🏆 ${todayStr} 오늘의 황금 아이템 TOP 3`,
          html: htmlBody,
        }),
      });

      if (res.ok) {
        sentCount++;
      } else {
        const errText = await res.text();
        errors.push(`${sub.email}: ${errText}`);
      }
    }

    return NextResponse.json({
      success: true,
      sent: sentCount,
      totalSubscribers: subscribers.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}