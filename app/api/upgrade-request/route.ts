import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(request: Request) {
  try {
    const { depositorName } = await request.json();
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 토큰으로 실제 로그인한 유저 검증
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user || !user.email) {
      return NextResponse.json({ error: '유효하지 않은 로그인 세션입니다.' }, { status: 401 });
    }

    const { error } = await supabase.from('user_plans').upsert(
      {
        user_id: user.id,
        email: user.email.toLowerCase(),
        plan: 'pending',
        depositor_name: String(depositorName || '').trim() || user.email.split('@')[0],
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || '신청 처리 중 서버 오류 발생' },
      { status: 500 }
    );
  }
}