'use client';

import { useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function NewsletterBox() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'duplicate' | 'error'>('idle');

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) return;

    setStatus('loading');
    const { error } = await supabase.from('subscribers').insert({ email: trimmed });

    if (!error) {
      setStatus('success');
      setEmail('');
    } else if (error.code === '23505') {
      setStatus('duplicate');
    } else {
      setStatus('error');
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 p-4">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
          DAILY BRIEF
        </span>
        <span className="text-xs font-bold text-white">황금 아이템 뉴스레터</span>
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
        매일 아침 8시, 유료 결제 의향이 포착된 <strong className="text-emerald-300">1인 개발 아이템 TOP 3</strong>를 메일로 보내드립니다.
      </p>

      {status === 'success' ? (
        <div className="rounded-xl bg-emerald-500/15 px-3 py-2 text-center text-xs font-semibold text-emerald-300">
          ✅ 구독 완료! 내일 아침부터 받아보실 수 있어요.
        </div>
      ) : (
        <form onSubmit={handleSubscribe} className="space-y-2">
          <input
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status !== 'idle') setStatus('idle');
            }}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {status === 'loading' ? '등록 중...' : '📩 무료로 아이템 받아보기'}
          </button>
          {status === 'duplicate' && (
            <p className="text-center text-[11px] text-amber-300">
              이미 구독 중인 이메일입니다!
            </p>
          )}
          {status === 'error' && (
            <p className="text-center text-[11px] text-rose-400">
              등록 중 오류가 발생했습니다. 다시 시도해 주세요.
            </p>
          )}
        </form>
      )}
    </div>
  );
}