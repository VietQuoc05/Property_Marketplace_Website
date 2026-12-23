'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export interface DailyTaskItem {
  id: string;
  title: string;
  description: string;
  rewardPerStep: number;
  currentCount: number;
  targetCount: number;
  earnedToday: number;
  maxPointsToday: number;
  completed: boolean;
  actionHref?: string;
  actionLabel?: string;
}

export interface PenaltyRuleItem {
  id: string;
  title: string;
  pointsDelta: number;
}

export interface ScoreLogItem {
  id: string;
  type: string;
  pointsDelta: number;
  scoreAfter: number;
  reason: string;
  createdAt: string;
}

export interface DailyTasksOverview {
  professionalScore: number;
  tier: {
    label: string;
    code: 'WARNING' | 'STARTER' | 'ACTIVE' | 'TRUSTED' | 'EXPERT';
  };
  dayKey: string;
  todayEarnedPoints: number;
  maxDailyPoints: number;
  tasks: DailyTaskItem[];
  penalties: PenaltyRuleItem[];
  recentLogs: ScoreLogItem[];
}

interface DailyQuestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialOverview?: DailyTasksOverview | null;
  onOverviewLoaded?: (overview: DailyTasksOverview) => void;
}

export const DailyQuestsModal: React.FC<DailyQuestsModalProps> = ({
  isOpen,
  onClose,
  initialOverview,
  onOverviewLoaded,
}) => {
  const router = useRouter();
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  const [overview, setOverview] = useState<DailyTasksOverview | null>(
    initialOverview || null,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialOverview) {
      setOverview(initialOverview);
    }
  }, [initialOverview]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem('accessToken') : null;
    if (!token) {
      return () => window.removeEventListener('keydown', handleKey);
    }

    let cancelled = false;
    async function loadDailyTasks() {
      setLoading(true);
      try {
        const res = await fetch(`${apiUrl}/gamification/me/daily-tasks`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && !cancelled) {
          const data: DailyTasksOverview = await res.json();
          setOverview(data);
          onOverviewLoaded?.(data);
        }
      } catch {
        // fallback to existing state
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDailyTasks();

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, apiUrl]);

  if (!isOpen) return null;

  const score = overview?.professionalScore ?? 0;
  const tierLabel = overview?.tier?.label || 'Thành viên mới';
  const todayEarned = overview?.todayEarnedPoints ?? 0;
  const maxDaily = overview?.maxDailyPoints ?? 4;

  const formatLogTime = (iso: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-surface-card rounded-3xl border border-border-subtle shadow-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between bg-surface-card shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-amber-500/15 text-amber-700 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                workspace_premium
              </span>
            </div>
            <div>
              <h2 className="font-headline-sm text-base sm:text-lg font-bold text-ink-primary leading-tight">
                Nhiệm vụ trong ngày
              </h2>
              <p className="text-xs text-ink-tertiary">
                Làm mới mỗi ngày lúc 00:00 (GMT+7)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink-primary hover:bg-surface-container transition-colors cursor-pointer"
            title="Đóng"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {/* Score Hero Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/12 via-surface-parchment/80 to-surface-container/60 border border-amber-500/25 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <span className="text-xs font-medium text-ink-secondary">
                  Điểm chuyên nghiệp của bạn
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span
                    className={`font-headline-md text-2xl sm:text-3xl font-bold ${
                      score < 0 ? 'text-rose-600' : 'text-ink-primary'
                    }`}
                  >
                    {score}
                  </span>
                  <span className="text-xs font-semibold text-ink-secondary">
                    điểm
                  </span>
                  <span
                    className={`ml-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      score < 0
                        ? 'bg-rose-500/15 text-rose-700'
                        : 'bg-amber-500/20 text-amber-800'
                    }`}
                  >
                    {tierLabel}
                  </span>
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-surface-card/90 border border-border-subtle text-right">
                <div className="text-[11px] text-ink-tertiary">Nhận hôm nay</div>
                <div className="text-sm font-bold text-emerald-700">
                  +{todayEarned} / +{maxDaily} điểm
                </div>
              </div>
            </div>

            <p className="text-xs text-ink-secondary leading-relaxed flex items-start gap-1.5 pt-1 border-t border-border-subtle/60">
              <span className="material-symbols-outlined text-[15px] text-amber-700 shrink-0 mt-0.5">
                trending_up
              </span>
              <span>
                Điểm chuyên nghiệp càng cao sẽ trực tiếp cộng thêm vào điểm tương tác (<strong>interaction score</strong>), giúp các tin đăng của bạn được ưu tiên hiển thị cao hơn trên bảng tin.
              </span>
            </p>
          </div>

          {/* Daily Tasks List */}
          <div className="flex flex-col gap-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary px-0.5">
              Danh sách nhiệm vụ hôm nay
            </h3>

            {loading && !overview ? (
              <div className="py-10 flex flex-col items-center justify-center gap-2 text-ink-tertiary text-xs">
                <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                <span>Đang tải nhiệm vụ...</span>
              </div>
            ) : (
              (overview?.tasks || []).map((task) => {
                const pct =
                  task.targetCount > 0
                    ? Math.min(
                        100,
                        Math.round((task.currentCount / task.targetCount) * 100),
                      )
                    : 0;

                return (
                  <div
                    key={task.id}
                    className={`p-3.5 rounded-2xl border transition-all flex flex-col gap-2.5 ${
                      task.completed
                        ? 'bg-emerald-500/8 border-emerald-500/25'
                        : 'bg-surface-container/40 border-border-subtle'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            task.completed
                              ? 'bg-emerald-500/20 text-emerald-700'
                              : 'bg-primary/10 text-primary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {task.completed
                              ? 'check_circle'
                              : task.id === 'DAILY_POST'
                                ? 'post_add'
                                : 'mark_chat_read'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-ink-primary">
                              {task.title}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[11px] font-bold">
                              +{task.rewardPerStep} điểm / lượt
                            </span>
                          </div>
                          <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                            {task.description}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Progress bar + Action */}
                    <div className="flex items-center justify-between gap-3 pt-0.5">
                      <div className="flex-1 flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${
                              task.completed ? 'bg-emerald-600' : 'bg-primary'
                            }`}
                          />
                        </div>
                        <span className="text-xs font-semibold text-ink-secondary shrink-0">
                          {task.currentCount}/{task.targetCount}
                        </span>
                      </div>

                      {task.completed ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 text-[11px] font-bold shrink-0">
                          Đã hoàn thành ✓
                        </span>
                      ) : task.actionHref ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            router.push(task.actionHref!);
                          }}
                          className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity shrink-0 cursor-pointer"
                        >
                          {task.actionLabel || 'Thực hiện'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Penalty Rules Notice */}
          <div className="p-3.5 rounded-2xl bg-rose-500/8 border border-rose-500/20 flex flex-col gap-1.5">
            <div className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">
                gavel
              </span>
              <span>Quy định trừ điểm vi phạm</span>
            </div>
            <ul className="text-xs text-ink-secondary space-y-1 pl-1">
              {(overview?.penalties || [
                {
                  id: 'MODERATION_VIOLATION',
                  title: 'Đăng tin hoặc bài cộng đồng không vượt qua kiểm duyệt',
                  pointsDelta: -1,
                },
                {
                  id: 'POSTING_BAN_72H',
                  title: 'Bị khóa đăng tin / cộng đồng 72 giờ (vi phạm từ 3 lần trong 72h)',
                  pointsDelta: -5,
                },
              ]).map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span>• {p.title}</span>
                  <span className="font-bold text-rose-600 shrink-0">
                    {p.pointsDelta} điểm
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recent Score History */}
          {overview?.recentLogs && overview.recentLogs.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary px-0.5">
                Lịch sử điểm gần đây
              </h3>
              <div className="rounded-2xl border border-border-subtle divide-y divide-border-subtle/60 overflow-hidden bg-surface-container/25">
                {overview.recentLogs.slice(0, 6).map((log) => {
                  const isPositive = log.pointsDelta > 0;
                  return (
                    <div
                      key={log.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-ink-primary truncate">
                          {log.reason}
                        </div>
                        <div className="text-[11px] text-ink-tertiary">
                          {formatLogTime(log.createdAt)}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold shrink-0 ${
                          isPositive
                            ? 'bg-emerald-500/15 text-emerald-700'
                            : 'bg-rose-500/15 text-rose-600'
                        }`}
                      >
                        {isPositive ? `+${log.pointsDelta}` : log.pointsDelta}{' '}
                        điểm
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
