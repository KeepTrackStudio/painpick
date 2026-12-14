'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/utils/supabase';

interface AdminStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AdminStatsModal({ isOpen, onClose }: AdminStatsModalProps) {
  const [slotCounts, setSlotCounts] = useState<Record<string, number>>({});
  const [totalClicks, setTotalClicks] = useState(0);
  const [subscribers, setSubscribers] = useState<{ email: string; created_at: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    const loadAdminData = async () => {
      setLoading(true);
      const [{ data: clicks }, { data: subs }] = await Promise.all([
        supabase.from('ad_clicks').select('slot'),
        supabase
          .from('subscribers')
          .select('email, created_at')
          .order('created_at', { ascending: false }),
      ]);

      if (clicks) {
        setTotalClicks(clicks.length);
        const counts: Record<string, number> = {};
        clicks.forEach((c) => {
          counts[c.slot] = (counts[c.slot] || 0) + 1;
        });
        setSlotCounts(counts);
      }

      if (subs) {
        setSubscribers(subs);
      }
      setLoading(false);
    };

    loadAdminData();
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-indigo-500/40 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-white">
              📈 KeepTrackStudio 관리자 리포트
            </h2>
            <p className="text-xs text-slate-400">
              어필리에이트 슬롯별 클릭 및 뉴스레터 구독 현황
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            ✕ 닫기
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">데이터 불러오는 중...</div>
        ) : (
          <div className="space-y-6">
            {/* 제휴 클릭 통계 */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-300">
                  💰 어필리에이트 클릭 현황
                </span>
                <span className="rounded bg-indigo-500/20 px-2 py-0.5 text-xs font-bold text-indigo-300">
                  총 {totalClicks}클릭
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { key: 'sidebarMain', label: '좌측 메인 배너' },
                  { key: 'feedNative', label: '피드 4번째 카드' },
                  { key: 'promptAction', label: '프롬프트 복사 직후' },
                  { key: 'bottom', label: '하단 푸터 배너' },
                ].map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2.5 text-xs"
                  >
                    <span className="text-slate-300">{s.label}</span>
                    <span className="font-mono font-bold text-white">
                      {slotCounts[s.key] || 0}회
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 뉴스레터 구독자 */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-300">
                  📩 뉴스레터 구독자 목록
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs font-bold text-emerald-300">
                  총 {subscribers.length}명
                </span>
              </div>
              <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                {subscribers.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    아직 등록된 구독자가 없습니다.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {subscribers.map((sub) => (
                      <li
                        key={sub.email}
                        className="flex items-center justify-between text-slate-300"
                      >
                        <span>{sub.email}</span>
                        <span className="text-[11px] text-slate-500">
                          {new Date(sub.created_at).toLocaleDateString('ko-KR')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}