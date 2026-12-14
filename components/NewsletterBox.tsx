'use client';

import { useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';

interface NewsletterBoxProps {
  user?: User | null;
  userPlan: 'free' | 'pending' | 'pro';
  onOpenPricing: () => void;
}

export default function NewsletterBox({
  user,
  userPlan,
  onOpenPricing,
}: NewsletterBoxProps) {
  const [isSubscribedUser, setIsSubscribedUser] = useState(false);
  const [status, setStatus] = useState<
    'idle' | 'loading' | 'subscribed' | 'unsubscribed' | 'error'
  >('idle');

  const isPro = userPlan === 'pro';

  useEffect(() => {
    const checkUserSubscription = async () => {
      if (!user?.email || !isPro) {
        setIsSubscribedUser(false);
        setStatus('idle');
        return;
      }

      const { data } = await supabase
        .from('subscribers')
        .select('email')
        .ilike('email', user.email)
        .maybeSingle();

      setIsSubscribedUser(!!data);
    };

    checkUserSubscription();
  }, [user, isPro]);

  const handleSubscribe = async () => {
    if (!user?.email || !isPro) return;
    const trimmed = user.email.trim().toLowerCase();

    setStatus('loading');
    const { error } = await supabase.from('subscribers').insert({ email: trimmed });

    if (!error || error.code === '23505') {
      setStatus('subscribed');
      setIsSubscribedUser(true);
    } else {
      setStatus('error');
    }
  };

  const handleUnsubscribe = async () => {
    if (!user?.email) return;
    const trimmed = user.email.trim().toLowerCase();

    setStatus('loading');
    const { error } = await supabase
      .from('subscribers')
      .delete()
      .ilike('email', trimmed);

    if (error) {
      setStatus('error');
    } else {
      setStatus('unsubscribed');
      setIsSubscribedUser(false);
    }
  };

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-slate-900 to-slate-900 p-4">
      <div className="mb-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
            PRO BRIEF
          </span>
          <span className="text-xs font-bold text-white">황금 아이템 뉴스레터</span>
        </div>
        {isPro && (
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
            PRO 활성
          </span>
        )}
      </div>

      <p className="mb-3 text-[11px] leading-relaxed text-slate-300">
        매일 아침 8시, 유료 결제 의향이 포착된{' '}
        <strong className="text-amber-300">1인 개발 아이템 TOP 3</strong>를 Pro 멤버에게 메일로 보내드립니다.
      </p>

      {user && isPro ? (
        <div className="space-y-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-[11px] text-slate-400">
            계정: <span className="font-medium text-slate-200">{user.email}</span>
          </div>

          {isSubscribedUser ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
              <span className="text-xs font-semibold text-emerald-300">
                ✅ 매일 아침 수신 중
              </span>
              <button
                type="button"
                disabled={status === 'loading'}
                onClick={handleUnsubscribe}
                className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500 hover:text-white disabled:opacity-50"
              >
                {status === 'loading' ? '처리 중...' : '수신 중지'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={status === 'loading'}
              onClick={handleSubscribe}
              className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              {status === 'loading' ? '등록 중...' : '📩 Pro 뉴스레터 수신 시작하기'}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpenPricing}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400"
        >
          <span>👑</span>
          <span>
            {userPlan === 'pending'
              ? 'Pro 승인 대기 중 (안내 보기)'
              : 'Pro 플랜 구독하고 뉴스레터 받기'}
          </span>
        </button>
      )}

      {status === 'subscribed' && (
        <p className="mt-2 text-center text-[11px] font-medium text-emerald-300">
          ✅ 뉴스레터 수신이 등록되었습니다!
        </p>
      )}
      {status === 'unsubscribed' && (
        <p className="mt-2 text-center text-[11px] font-medium text-slate-300">
          👋 뉴스레터 수신이 중지되었습니다.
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