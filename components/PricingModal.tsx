'use client';

import { useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';

// 💡 본인의 토스뱅크 계좌번호와 예금주명으로 수정하세요!
const PAYMENT_INFO = {
  priceText: '월 4,900원',
  periodText: '30일 이용권 (자동결제 없음)',
  bankName: '토스뱅크',
  accountNumber: '1002-8853-0164', // ◀ 여기에 실제 토스뱅크 계좌번호 입력
  accountHolder: 'ㅇㅇㅊ',          // ◀ 여기에 예금주 성함 입력
};

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  currentPlan: 'free' | 'pending' | 'pro';
  onLoginRequired: () => void;
  onPlanUpdated: (newPlan: 'free' | 'pending' | 'pro') => void;
}

export default function PricingModal({
  isOpen,
  onClose,
  user,
  currentPlan,
  onLoginRequired,
  onPlanUpdated,
}: PricingModalProps) {
  const [depositorName, setDepositorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);

  if (!isOpen) return null;

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(
        `${PAYMENT_INFO.bankName} ${PAYMENT_INFO.accountNumber}`
      );
      setCopiedAccount(true);
      setTimeout(() => setCopiedAccount(false), 2000);
    } catch {
      alert('계좌번호 복사에 실패했습니다.');
    }
  };

  const handleRequestUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.email) {
      onLoginRequired();
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const res = await fetch('/api/upgrade-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({ depositorName }),
      });

      const result = await res.json();
      if (result.success) {
        onPlanUpdated('pending');
        alert('Pro 업그레이드 신청이 접수되었습니다! 입금 확인 후 즉시 승인됩니다.');
      } else {
        alert('신청 실패: ' + (result.error || '다시 시도해 주세요.'));
      }
    } catch {
      alert('신청 처리 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        {/* 헤더 */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
              MEMBERSHIP
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-white">
              PainPick KR 플랜 안내
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-white"
          >
            ✕ 닫기
          </button>
        </div>

        {/* 플랜 비교 카드 2열 */}
        <div className="grid gap-4 p-6 md:grid-cols-2">
          {/* Free 플랜 */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-5">
            <div>
              <div className="text-xs font-bold text-slate-400">FREE PLAN</div>
              <div className="mt-1 text-2xl font-extrabold text-white">무료</div>
              <p className="mt-1 text-xs text-slate-400">
                실시간 불편함 데이터 탐색용
              </p>

              <ul className="mt-4 space-y-2 border-t border-slate-800 pt-4 text-xs text-slate-300">
                <li>✓ 실시간 페인포인트 피드 열람</li>
                <li>✓ 카테고리 &amp; 토픽 점유율 분석</li>
                <li>✓ 클라우드 찜하기 동기화</li>
                <li className="text-slate-500">✕ 매일 아침 TOP 3 뉴스레터 미제공</li>
                <li className="text-slate-500">✕ AI MVP 프롬프트 일일 3회 제한</li>
              </ul>
            </div>

            <div className="mt-6 rounded-lg border border-slate-800 bg-slate-900 py-2 text-center text-xs font-semibold text-slate-400">
              {currentPlan === 'free' ? '현재 이용 중' : '기본 플랜'}
            </div>
          </div>

          {/* Pro 플랜 */}
          <div className="flex flex-col justify-between rounded-xl border-2 border-amber-500/60 bg-gradient-to-br from-amber-500/10 via-slate-900 to-indigo-950/30 p-5 shadow-lg">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-300">
                  👑 PRO PLAN
                </span>
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-black text-slate-950">
                  추천
                </span>
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-2xl font-extrabold text-white">
                  {PAYMENT_INFO.priceText}
                </span>
                <span className="text-[11px] text-slate-400">
                  / {PAYMENT_INFO.periodText}
                </span>
              </div>
              <p className="mt-1 text-xs text-amber-200/80">
                1인 개발자를 위한 매일 아침 황금 아이템 브리핑
              </p>

              <ul className="mt-4 space-y-2 border-t border-amber-500/20 pt-4 text-xs text-slate-200">
                <li>
                  <strong className="text-emerald-300">✓ 매일 아침 8시 TOP 3 뉴스레터</strong> 자동 발송
                </li>
                <li>
                  <strong className="text-emerald-300">✓ AI MVP 개발 프롬프트</strong> 무제한 복사
                </li>
                <li>✓ 유료 결제 의향 필터 &amp; 전체 데이터 무제한</li>
                <li>✓ 신규 자동화 템플릿 우선 제공</li>
              </ul>
            </div>

            <div className="mt-5">
              {!user ? (
                <button
                  onClick={onLoginRequired}
                  className="w-full rounded-xl bg-white py-2.5 text-xs font-bold text-slate-900 transition hover:bg-slate-200"
                >
                  G Google 로그인 후 Pro 신청하기
                </button>
              ) : currentPlan === 'pro' ? (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-2.5 text-center text-xs font-bold text-emerald-300">
                  👑 현재 Pro 멤버십 이용 중입니다
                </div>
              ) : currentPlan === 'pending' ? (
                <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-center text-xs text-amber-200">
                  <div className="font-bold text-amber-300">
                    ⏳ 입금 확인 및 승인 대기 중입니다
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {PAYMENT_INFO.bankName} {PAYMENT_INFO.accountNumber} ({PAYMENT_INFO.accountHolder})
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestUpgrade} className="space-y-2.5">
                  {/* 토스뱅크 계좌번호 + 원클릭 복사 박스 */}
                  <div className="rounded-xl border border-amber-500/30 bg-slate-950/90 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-300">
                        💳 무통장 입금 안내 ({PAYMENT_INFO.priceText})
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                          copiedAccount
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {copiedAccount ? '✓ 복사됨' : '📋 계좌복사'}
                      </button>
                    </div>
                    <div className="mt-1.5 font-mono text-sm font-extrabold tracking-tight text-white">
                      {PAYMENT_INFO.bankName} {PAYMENT_INFO.accountNumber}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      예금주: <strong className="text-slate-200">{PAYMENT_INFO.accountHolder}</strong> · 입금 후 아래에 입금자명을 적어주세요
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="입금자명 입력 (예: 홍길동)"
                    value={depositorName}
                    onChange={(e) => setDepositorName(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />

                  <p className="text-center text-[11px] leading-relaxed text-slate-400">
                    신청 시{' '}
                    <a
                      href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                    >
                      이용약관·개인정보처리방침 및 환불 규정
                    </a>
                    에 동의한 것으로 간주됩니다.
                  </p>

                  <p className="text-center text-[11px] leading-relaxed text-slate-400">
                    신청 시{' '}
                    <a
                      href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                    >
                      이용약관·개인정보처리방침 및 환불 규정
                    </a>
                    에 동의한 것으로 간주됩니다.
                  </p>

                  <p className="text-center text-[11px] leading-relaxed text-slate-400">
                    신청 시{' '}
                    <a
                      href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                    >
                      이용약관·개인정보처리방침 및 환불 규정
                    </a>
                    에 동의한 것으로 간주됩니다.
                  </p>

                  <p className="text-center text-[11px] leading-relaxed text-slate-400">
                    신청 시{' '}
                    <a
                      href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-amber-300 underline underline-offset-2 hover:text-amber-200"
                    >
                      이용약관·개인정보처리방침 및 환불 규정
                    </a>
                    에 동의한 것으로 간주됩니다.
                  </p>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
                  >
                    {submitting ? '신청 중...' : '👑 입금 완료 및 Pro 승인 요청'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}