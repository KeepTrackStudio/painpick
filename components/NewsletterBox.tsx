'use client';

import { useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';

interface NewsletterBoxProps {
  user?: User | null;
}

export default function NewsletterBox({ user }: NewsletterBoxProps) {
  const [email, setEmail] = useState('');
  const [mode, setMode] = useState<'subscribe' | 'unsubscribe'>('subscribe');
  const [isSubscribedUser, setIsSubscribedUser] = useState(false);
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'subscribed' | 'unsubscribed' | 'duplicate' | 'not_found' | 'error'
  >('idle');

  // 로그인한 유저라면 이미 구독 중인지 자동 확인
  useEffect(() => {
    const checkUserSubscription = async () => {
      if (!user?.email) {
        setIsSubscribedUser(false);
        return;
      }
      setEmail(user.email);
      const { data } = await supabase
        .from('subscribers')
        .select('email')
        .eq('email', user.email.toLowerCase())
        .maybeSingle();

      setIsSubscribedUser(!!data);
    };

    checkUserSubscription();
  }, [user]);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) return;

    setStatus('loading');
    const { error } = await supabase.from('subscribers').insert({ email: trimmed });

    if (!error) {
      setStatus('subscribed');
      if (user?.email?.toLowerCase() === trimmed) setIsSubscribedUser(true);
      if (!user) setEmail('');
    } else if (error.code === '23505') {
      setStatus('duplicate');
      if (user?.email?.toLowerCase() === trimmed) setIsSubscribedUser(true);
    } else {
      setStatus('error');
    }
  };

  const handleUnsubscribe = async (targetEmail?: string) => {
    const trimmed = (targetEmail || email).trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) return;

    setStatus('loading');
    const { data, error } = await supabase
      .from('subscribers')
      .delete()
      .eq('email', trimmed)
      .select();

    if (error) {
      setStatus('error');
    } else if (!data || data.length === 0) {
      setStatus('not_found');
    } else {
      setStatus('unsubscribed');
      if (user?.email?.toLowerCase() === trimmed) setIsSubscribedUser(false);
      if (!user) setEmail('');
    }
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/40 via-slate-900 to-slate-900 p-4">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            DAILY BRIEF
          </span>
          <span className="text-xs font-bold text-white">황금 아이템 뉴스레터</span>
        </div>

        {/* 비로그인 상태일 때 구독 / 해지 모드 전환 버튼 */}
        {!user && (
          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === 'subscribe' ? 'unsubscribe' : 'subscribe'));
              setStatus('idle');
            }}
            className="text-[11px] text-slate-400 underline decoration-slate-600 underline-offset-2 hover:text-slate-200"
          >
            {mode === 'subscribe' ? '구독 취소' : '구독하기'}
          </button>
        )}
      </div>

      <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
        매일 아침 8시, 유료 결제 의향이 포착된{' '}
        <strong className="text-emerald-300">1인 개발 아이템 TOP 3</strong>를 메일로 보내드립니다.
      </p>

      {/* 로그인 유저 전용 원클릭 상태 UI */}
      {user ? (
        <div className="space-y-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-400">
            계정: <span className="font-medium text-slate-200">{user.email}</span>
          </div>

          {isSubscribedUser ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
              <span className="text-xs font-semibold text-emerald-300">
                ✅ 현재 구독 중
              </span>
              <button
                type="button"
                disabled={status === 'loading'}
                onClick={() => handleUnsubscribe(user.email)}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500 hover:text-white disabled:opacity-50"
              >
                {status === 'loading' ? '처리 중...' : '구독 취소'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={status === 'loading'}
              onClick={handleSubscribe}
              className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {status === 'loading' ? '등록 중...' : '📩 원클릭 무료 구독하기'}
            </button>
          )}
        </div>
      ) : mode === 'subscribe' ? (
        /* 비로그인: 구독 폼 */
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
        </form>
      ) : (
        /* 비로그인: 구독 취소 폼 */
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleUnsubscribe();
          }}
          className="space-y-2"
        >
          <input
            type="email"
            required
            placeholder="구독 취소할 이메일 입력"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status !== 'idle') setStatus('idle');
            }}
            className="w-full rounded-xl border border-rose-500/40 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            className="w-full rounded-xl bg-rose-600/80 py-2 text-xs font-bold text-white transition hover:bg-rose-600 disabled:opacity-50"
          >
            {status === 'loading' ? '해지 중...' : '구독 취소 확인'}
          </button>
        </form>
      )}

      {/* 안내 피드백 메시지 */}
      {status === 'subscribed' && (
        <p className="mt-2 text-center text-[11px] font-medium text-emerald-300">
          ✅ 구독이 완료되었습니다!
        </p>
      )}
      {status === 'unsubscribed' && (
        <p className="mt-2 text-center text-[11px] font-medium text-slate-300">
          👋 뉴스레터 구독이 정상적으로 취소되었습니다.
        </p>
      )}
      {status === 'duplicate' && (
        <p className="mt-2 text-center text-[11px] text-amber-300">
          이미 구독 중인 이메일입니다!
        </p>
      )}
      {status === 'not_found' && (
        <p className="mt-2 text-center text-[11px] text-amber-300">
          구독 목록에 없는 이메일입니다.
        </p>
      )}
      {status === 'error' && (
        <p className="mt-2 text-center text-[11px] text-rose-400">
          요청 처리 중 오류가 발생했습니다.
        </p>
      )}
    </div>
  );
}