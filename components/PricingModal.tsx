'use client';

import { useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/utils/supabase';

// 본인의 토스뱅크 계좌번호와 예금주명으로 수정하세요!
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
  proExpiresAt?: string | null;
  onLoginRequired: () => void;
  onPlanUpdated: (newPlan: 'free' | 'pending' | 'pro') => void;
}

export default function PricingModal({
  isOpen,
  onClose,
  user,
  currentPlan,
  proExpiresAt,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#E4E1D8] bg-white shadow-[0_16px_40px_rgba(25,24,23,0.16)]">
        {/* 헤더 */}
        <div className="flex items-center justify-between border-b border-[#E4E1D8] px-6 py-4">
          <div>
            <span className="rounded bg-[#F7E8E0] px-2 py-0.5 text-[10px] font-bold text-[#A03A17]">
              MEMBERSHIP
            </span>
            <h2 className="mt-1 text-lg font-bold text-[#191817]">
              PainPick KR 플랜 안내
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-[#E4E1D8] px-2.5 py-1 text-xs text-[#6E6A5E] hover:text-[#191817]"
          >
            ✕ 닫기
          </button>
        </div>

        {/* 플랜 비교 카드 2열 */}
        <div className="grid gap-4 p-6 md:grid-cols-2">
          {/* Free 플랜 */}
          <div className="flex flex-col justify-between rounded-md border border-[#E4E1D8] bg-[#FAF9F6] p-5">
            <div>
              <div className="text-xs font-bold text-[#6E6A5E]">FREE PLAN</div>
              <div className="mt-1 text-2xl font-bold text-[#191817]">무료</div>
              <p className="mt-1 text-xs text-[#6E6A5E]">
                실시간 불편함 데이터 탐색용
              </p>

              <ul className="mt-4 space-y-2 border-t border-[#E4E1D8] pt-4 text-xs text-[#45423A]">
                <li>✓ 실시간 페인포인트 피드 열람</li>
                <li>✓ 카테고리·토픽·유료의향 필터</li>
                <li>✓ 찜하기 (Google 로그인 시 기기 간 동기화)</li>
                <li className="text-[#767264]">✕ 매일 아침 TOP 3 뉴스레터 미제공</li>
                <li className="text-[#767264]">
                  상세 프롬프트 하루 3회 (이후 기본 프롬프트)
                </li>
              </ul>
            </div>

            <div className="mt-6 rounded-lg border border-[#E4E1D8] bg-[#FAF9F6] py-2 text-center text-xs font-semibold text-[#6E6A5E]">
              {currentPlan === 'free' ? '현재 이용 중' : '기본 플랜'}
            </div>
          </div>

          {/* Pro 플랜 */}
          <div className="flex flex-col justify-between rounded-md border-2 border-[#E3C2B0] p-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#A03A17]">
                  PRO PLAN
                </span>
                <span className="rounded-full bg-[#B3401E] px-2 py-0.5 text-[10px] font-bold text-white">
                  추천
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="whitespace-nowrap text-2xl font-bold text-[#191817]">
                  {PAYMENT_INFO.priceText}
                </span>
                <span className="whitespace-nowrap text-[11px] text-[#6E6A5E]">
                  / {PAYMENT_INFO.periodText}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#A03A17]">
                1인 개발자를 위한 매일 아침 주목 문제 브리핑
              </p>

              <ul className="mt-4 space-y-2 border-t border-[#E3C2B0] pt-4 text-xs text-[#191817]">
                <li>
                  <strong className="text-[#2F6B4F]">✓ 매일 아침 8시 TOP 3 뉴스레터</strong> 자동 발송
                </li>
                <li>
                  <strong className="text-[#2F6B4F]">✓ AI MVP 개발 프롬프트</strong> 무제한 복사
                </li>
                <li className="text-[#6E6A5E]">
                  검색·필터·찜하기는 Free 플랜에서도 동일하게 이용할 수 있습니다.
                </li>
              </ul>
            </div>

            <div className="mt-5">
              {!user ? (
                <button
                  onClick={onLoginRequired}
                  className="w-full rounded-md border border-[#D2CEC2] bg-white py-2.5 text-xs font-bold text-[#191817] transition hover:bg-[#F1EEE6]"
                >
                  G Google 로그인 후 Pro 신청하기
                </button>
              ) : currentPlan === 'pro' ? (
                <div className="space-y-1 rounded-md border border-[#BCD2C4] bg-[#E7F0EA] p-3 text-center text-xs font-bold text-[#2F6B4F]">
                  <div>현재 Pro 멤버십 이용 중입니다</div>
                  {proExpiresAt && (
                    <div className="text-[11px] font-medium text-[#2F6B4F]">
                      남은 기간:{' '}
                      <strong className="text-[#191817]">
                        {Math.max(
                          1,
                          Math.ceil(
                            (new Date(proExpiresAt).getTime() - Date.now()) /
                              (1000 * 60 * 60 * 24)
                          )
                        )}
                        일
                      </strong>{' '}
                      ({new Date(proExpiresAt).toLocaleDateString('ko-KR')} 만료)
                    </div>
                  )}
                </div>
              ) : currentPlan === 'pending' ? (
                <div className="space-y-2 rounded-md border border-[#E3C2B0] bg-[#F7E8E0] p-3 text-center text-xs text-[#A03A17]">
                  <div className="font-bold text-[#A03A17]">
                    입금 확인 및 승인 대기 중입니다
                  </div>
                  <div className="text-[11px] text-[#45423A]">
                    {PAYMENT_INFO.bankName} {PAYMENT_INFO.accountNumber} ({PAYMENT_INFO.accountHolder})
                  </div>
                </div>
              ) : (
                <form onSubmit={handleRequestUpgrade} className="space-y-2.5">
                  {/* 토스뱅크 계좌번호 + 원클릭 복사 박스 */}
                  <div className="rounded-md border border-[#E3C2B0] bg-[#FAF9F6] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#A03A17]">
                        무통장 입금 안내 ({PAYMENT_INFO.priceText})
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAccount}
                        className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                          copiedAccount
                            ? 'bg-[#2F6B4F] text-white'
                            : 'bg-[#F1EEE6] text-[#191817] hover:bg-[#E4E1D8]'
                        }`}
                      >
                        {copiedAccount ? '✓ 복사됨' : '계좌복사'}
                      </button>
                    </div>
                    <div className="mt-1.5 font-mono text-sm font-bold tracking-tight text-[#191817]">
                      {PAYMENT_INFO.bankName} {PAYMENT_INFO.accountNumber}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6E6A5E]">
                      예금주: <strong className="text-[#191817]">{PAYMENT_INFO.accountHolder}</strong> · 입금 후 아래에 입금자명을 적어주세요
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    placeholder="입금자명 입력 (예: 홍길동)"
                    value={depositorName}
                    onChange={(e) => setDepositorName(e.target.value)}
                    className="w-full rounded-lg border border-[#E4E1D8] bg-[#FAF9F6] px-3 py-2 text-xs text-[#191817] placeholder-[#96917F] focus:border-[#B3401E] focus:outline-none"
                  />

                  <p className="text-center text-[11px] leading-relaxed text-[#6E6A5E]">
                    신청 시{' '}
                    <a
                      href="https://pepper-hyssop-169.notion.site/PainPick-KR-436baf2da3bc80459ae3f15f00d58047"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#A03A17] underline underline-offset-2 hover:text-[#A03A17]"
                    >
                      이용약관·개인정보처리방침 및 환불 규정
                    </a>
                    에 동의한 것으로 간주됩니다.
                  </p>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-md bg-[#B3401E] py-2.5 text-xs font-bold text-white transition hover:bg-[#97340F] disabled:opacity-50"
                  >
                    {submitting ? '신청 중...' : '입금 완료 및 Pro 승인 요청'}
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