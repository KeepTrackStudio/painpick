'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/utils/supabase';

interface AdminStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ClickStat {
  slot: string;
  count: number;
}

interface UserPlanRow {
  user_id: string;
  email: string;
  plan: 'free' | 'pending' | 'pro';
  depositor_name: string | null;
  pro_expires_at?: string | null;
  pro_used_at?: string | null;
  pro_used_action?: string | null;
  updated_at: string;
}

export default function AdminStatsModal({ isOpen, onClose }: AdminStatsModalProps) {
  const [clickStats, setClickStats] = useState<ClickStat[]>([]);
  const [totalClicks, setTotalClicks] = useState(0);
  const [subscribers, setSubscribers] = useState<{ email: string; created_at: string }[]>([]);
  const [userPlans, setUserPlans] = useState<UserPlanRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    setLoading(true);

    const { data: clicks } = await supabase
      .from('ad_clicks')
      .select('slot')
      .order('created_at', { ascending: false });

    if (clicks) {
      setTotalClicks(clicks.length);
      const grouped: Record<string, number> = {};
      clicks.forEach((row) => {
        grouped[row.slot] = (grouped[row.slot] || 0) + 1;
      });
      setClickStats(
        Object.entries(grouped)
          .map(([slot, count]) => ({ slot, count }))
          .sort((a, b) => b.count - a.count)
      );
    }

    const { data: subs } = await supabase
      .from('subscribers')
      .select('email, created_at')
      .order('created_at', { ascending: false });

    if (subs) setSubscribers(subs);

    const { data: plans } = await supabase
      .from('user_plans')
      .select('*')
      .order('updated_at', { ascending: false });

    if (plans) setUserPlans(plans as UserPlanRow[]);

    setLoading(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    fetchStats();
  }, [isOpen]);

  const handleChangePlan = async (userId: string, email: string, nextPlan: 'free' | 'pro') => {
    const now = new Date();
    const expiresAt =
      nextPlan === 'pro'
        ? new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString() // 정확히 30일 타이머 시작
        : null;

    const { error } = await supabase
      .from('user_plans')
      .update({
        plan: nextPlan,
        pro_expires_at: expiresAt,
        ...(nextPlan === 'pro' ? { pro_used_at: null, pro_used_action: null } : {}),
        updated_at: now.toISOString(),
      })
      .eq('user_id', userId);

    if (!error) {
      // Pro 승인 시 뉴스레터 구독 목록에도 자동 등록
      if (nextPlan === 'pro') {
        await supabase
          .from('subscribers')
          .upsert({ email: email.toLowerCase() }, { onConflict: 'email' });
      }
      await fetchStats();
    } else {
      alert('등급 변경 중 오류가 발생했습니다.');
    }
  };

  const getRemainingDaysLabel = (expiresAt?: string | null) => {
    if (!expiresAt) return null;
    const diffMs = new Date(expiresAt).getTime() - Date.now();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return '만료됨';
    return `D-${diffDays}`;
  };

  if (!isOpen) return null;

  const slotLabels: Record<string, string> = {
    sidebarMain: '좌측 사이드바 메인 배너',
    feedNative: '메인 피드 4번째 네이티브 카드',
    promptAction: '프롬프트 복사 직후 인라인 추천',
    bottom: '최하단 푸터 배너',
  };

  const proCount = userPlans.filter((u) => u.plan === 'pro').length;
  const pendingCount = userPlans.filter((u) => u.plan === 'pending').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
              ADMIN ONLY
            </span>
            <h2 className="mt-1 text-lg font-extrabold text-white">
              📈 KeepTrackStudio 수익 · 멤버십 · 구독 통계
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-white"
          >
            ✕ 닫기
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-sm text-slate-400">
            실시간 통계를 불러오는 중...
          </div>
        ) : (
          <div className="space-y-6">
            {/* 요약 카드 4개 */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
                <div className="text-[11px] text-amber-300">👑 Pro 회원</div>
                <div className="mt-1 text-xl font-extrabold text-white">
                  {proCount}명
                </div>
              </div>
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
                <div className="text-[11px] text-rose-300">⏳ 승인 대기</div>
                <div className="mt-1 text-xl font-extrabold text-white">
                  {pendingCount}건
                </div>
              </div>
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5">
                <div className="text-[11px] text-indigo-300">제휴 링크 클릭</div>
                <div className="mt-1 text-xl font-extrabold text-white">
                  {totalClicks}회
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                <div className="text-[11px] text-emerald-300">뉴스레터 구독자</div>
                <div className="mt-1 text-xl font-extrabold text-white">
                  {subscribers.length}명
                </div>
              </div>
            </div>

            {/* 멤버십 신청 및 등급 관리 (원클릭 승인 + 30일 만료/환불여부 표시) */}
            <div>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                👑 멤버십 신청 및 회원 등급 관리
              </h3>
              {userPlans.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-500">
                  아직 플랜 신청 또는 등록된 회원이 없습니다.
                </p>
              ) : (
                <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  {userPlans.map((u) => {
                    const remainingLabel = getRemainingDaysLabel(u.pro_expires_at);
                    return (
                      <div
                        key={u.user_id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/70 px-3 py-2.5 text-xs"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-200">{u.email}</span>
                            {u.plan === 'pro' && (
                              <>
                                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                                  PRO {remainingLabel ? `(${remainingLabel})` : ''}
                                </span>
                                {u.pro_used_at ? (
                                  <span
                                    title={`사용일시: ${new Date(u.pro_used_at).toLocaleString('ko-KR')}`}
                                    className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300"
                                  >
                                    사용완료 ({u.pro_used_action || '이용됨'})
                                  </span>
                                ) : (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                    미사용 (환불가능)
                                  </span>
                                )}
                              </>
                            )}
                            {u.plan === 'pending' && (
                              <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                입금확인 대기
                              </span>
                            )}
                            {u.plan === 'free' && (
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                                FREE
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            {u.depositor_name && (
                              <span>
                                입금자명: <strong className="text-slate-200">{u.depositor_name}</strong>
                              </span>
                            )}
                            {u.plan === 'pro' && u.pro_expires_at && (
                              <span>
                                · 만료일:{' '}
                                <strong className="text-slate-300">
                                  {new Date(u.pro_expires_at).toLocaleDateString('ko-KR')}
                                </strong>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {u.plan !== 'pro' ? (
                            <button
                              onClick={() => handleChangePlan(u.user_id, u.email, 'pro')}
                              className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400"
                            >
                              ✓ Pro 승인 (30일)
                            </button>
                          ) : (
                            <button
                              onClick={() => handleChangePlan(u.user_id, u.email, 'free')}
                              className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-400 hover:border-rose-500 hover:text-rose-300"
                            >
                              Free로 변경
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 슬롯별 클릭 분포 */}
            <div>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                제휴 배너 위치별 클릭 현황
              </h3>
              {clickStats.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-500">
                  아직 기록된 제휴 링크 클릭이 없습니다.
                </p>
              ) : (
                <div className="space-y-2">
                  {clickStats.map((item) => (
                    <div
                      key={item.slot}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs"
                    >
                      <span className="font-medium text-slate-200">
                        {slotLabels[item.slot] || item.slot}
                      </span>
                      <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 font-bold text-indigo-300">
                        {item.count}회
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 최근 뉴스레터 구독자 목록 */}
            <div>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                뉴스레터 수신 등록 목록 ({subscribers.length}명)
              </h3>
              {subscribers.length === 0 ? (
                <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-500">
                  아직 등록된 구독자가 없습니다.
                </p>
              ) : (
                <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  {subscribers.map((sub) => (
                    <div
                      key={sub.email}
                      className="flex items-center justify-between border-b border-slate-800/60 pb-1.5 text-xs last:border-none last:pb-0"
                    >
                      <span className="font-medium text-slate-200">{sub.email}</span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(sub.created_at).toLocaleDateString('ko-KR')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}