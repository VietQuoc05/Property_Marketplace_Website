'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '@/lib/socket';
import {
  DailyQuestsModal,
  DailyTasksOverview,
  getProfessionalScoreTheme,
  ProfessionalTierIcon,
} from './DailyQuestsModal';

export type GamificationEventType =
  | 'DAILY_POST_APPROVED'
  | 'CONTACT_REQUEST_REPLY'
  | 'FORUM_POST_REPLY'
  | 'MODERATION_VIOLATION'
  | 'POSTING_BAN_72H';

export interface GamificationScoreEventPayload {
  logId: string;
  userId?: string;
  type: GamificationEventType;
  category: 'QUEST_COMPLETED' | 'VIOLATION_PENALTY';
  title: string;
  reason: string;
  violationReasons?: string[];
  pointsDelta: number;
  scoreBefore: number;
  scoreAfter: number;
  tierBefore?: { label: string; code: string };
  tierAfter?: { label: string; code: string };
  questProgress?: {
    currentCount: number;
    targetCount: number;
    completed: boolean;
  } | null;
  todayEarnedPoints?: number;
  maxDailyPoints?: number;
  listingId?: string | null;
  forumPostId?: string | null;
  createdAt: string;
}

interface DisplayGamificationPopup {
  id: string;
  category: 'QUEST_COMPLETED' | 'VIOLATION_PENALTY';
  totalPointsDelta: number;
  scoreBefore: number;
  scoreAfter: number;
  items: GamificationScoreEventPayload[];
  todayEarnedPoints?: number;
  maxDailyPoints?: number;
}

function decodeJwtUserId(token: string | null): string | null {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    );
    const payload = JSON.parse(json);
    return payload?.sub || payload?.id || null;
  } catch {
    return null;
  }
}

function getFallbackEventTitle(
  type: GamificationEventType,
  refs?: { listingId?: string | null; forumPostId?: string | null },
): string {
  switch (type) {
    case 'DAILY_POST_APPROVED':
      return 'Đăng tin bất động sản hàng ngày';
    case 'CONTACT_REQUEST_REPLY':
      return 'Phản hồi yêu cầu liên hệ';
    case 'FORUM_POST_REPLY':
      return 'Phản hồi tin đăng cộng đồng';
    case 'MODERATION_VIOLATION':
      return refs?.listingId
        ? 'Tin đăng không vượt qua kiểm duyệt'
        : refs?.forumPostId
          ? 'Bài cộng đồng không vượt qua kiểm duyệt'
          : 'Không vượt qua kiểm duyệt';
    case 'POSTING_BAN_72H':
      return 'Bị khóa tính năng đăng tin / cộng đồng 72 giờ';
    default:
      return 'Cập nhật điểm chuyên nghiệp';
  }
}

export const GamificationEventModal: React.FC = () => {
  const [queue, setQueue] = useState<DisplayGamificationPopup[]>([]);
  const [showQuestsModal, setShowQuestsModal] = useState(false);

  const seenLogIdsRef = useRef<Set<string>>(new Set());
  const currentUserIdRef = useRef<string | null>(null);
  const pendingPenaltiesRef = useRef<GamificationScoreEventPayload[]>([]);
  const penaltyFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

  const getSeenStorageKey = (uid: string) =>
    `haven:gamificationSeenLogs:${uid}`;
  const getCursorStorageKey = (uid: string) =>
    `haven:gamificationCursorAt:${uid}`;

  const syncUserStorage = useCallback((uid: string | null) => {
    if (typeof window === 'undefined') return;
    if (!uid) {
      currentUserIdRef.current = null;
      seenLogIdsRef.current = new Set();
      return;
    }

    if (currentUserIdRef.current === uid) return;
    currentUserIdRef.current = uid;

    try {
      const rawSeen = localStorage.getItem(getSeenStorageKey(uid));
      const parsed: string[] = rawSeen ? JSON.parse(rawSeen) : [];
      seenLogIdsRef.current = new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      seenLogIdsRef.current = new Set();
    }

    const cursorKey = getCursorStorageKey(uid);
    if (!localStorage.getItem(cursorKey)) {
      // Anchor to slightly before current session start so old history never replays
      localStorage.setItem(
        cursorKey,
        new Date(Date.now() - 2500).toISOString(),
      );
    }
  }, []);

  const persistSeenLog = useCallback((uid: string | null, logId: string, createdAt?: string) => {
    seenLogIdsRef.current.add(logId);
    if (typeof window === 'undefined' || !uid) return;

    try {
      const arr = Array.from(seenLogIdsRef.current).slice(-60);
      localStorage.setItem(getSeenStorageKey(uid), JSON.stringify(arr));
      if (createdAt) {
        const cursorKey = getCursorStorageKey(uid);
        const existingCursor = localStorage.getItem(cursorKey);
        if (
          !existingCursor ||
          new Date(createdAt).getTime() > new Date(existingCursor).getTime()
        ) {
          localStorage.setItem(cursorKey, createdAt);
        }
      }
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const flushPendingPenalties = useCallback(() => {
    if (penaltyFlushTimerRef.current) {
      clearTimeout(penaltyFlushTimerRef.current);
      penaltyFlushTimerRef.current = null;
    }
    const batch = pendingPenaltiesRef.current;
    if (batch.length === 0) return;
    pendingPenaltiesRef.current = [];

    const ordered = [...batch].sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    const totalPointsDelta = ordered.reduce(
      (acc, item) => acc + item.pointsDelta,
      0,
    );
    const first = ordered[0];
    const last = ordered[ordered.length - 1];

    const popup: DisplayGamificationPopup = {
      id: ordered.map((i) => i.logId).join('+'),
      category: 'VIOLATION_PENALTY',
      totalPointsDelta,
      scoreBefore: first.scoreBefore,
      scoreAfter: last.scoreAfter,
      items: ordered,
      todayEarnedPoints: last.todayEarnedPoints,
      maxDailyPoints: last.maxDailyPoints,
    };

    setQueue((prev) => [...prev, popup]);
  }, []);

  const ingestScoreEvent = useCallback(
    (event: GamificationScoreEventPayload) => {
      if (!event?.logId) return;

      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('accessToken')
          : null;
      const uid = event.userId || decodeJwtUserId(token);
      syncUserStorage(uid);

      // Guard against showing another user's event
      const activeUid = decodeJwtUserId(token);
      if (activeUid && event.userId && event.userId !== activeUid) {
        return;
      }

      if (seenLogIdsRef.current.has(event.logId)) {
        return;
      }

      persistSeenLog(uid, event.logId, event.createdAt);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('haven:gamification-updated', { detail: event }),
        );
      }

      if (event.category === 'QUEST_COMPLETED' || event.pointsDelta > 0) {
        const popup: DisplayGamificationPopup = {
          id: event.logId,
          category: 'QUEST_COMPLETED',
          totalPointsDelta: event.pointsDelta,
          scoreBefore: event.scoreBefore,
          scoreAfter: event.scoreAfter,
          items: [event],
          todayEarnedPoints: event.todayEarnedPoints,
          maxDailyPoints: event.maxDailyPoints,
        };
        setQueue((prev) => [...prev, popup]);
      } else {
        // Buffer penalty events briefly (450ms) so simultaneous -1 violation + -5 72h ban merge cleanly into 1 popup
        pendingPenaltiesRef.current.push(event);
        if (penaltyFlushTimerRef.current) {
          clearTimeout(penaltyFlushTimerRef.current);
        }
        penaltyFlushTimerRef.current = setTimeout(() => {
          flushPendingPenalties();
        }, 450);
      }
    },
    [flushPendingPenalties, persistSeenLog, syncUserStorage],
  );

  // Fallback catch-up from /gamification/me/daily-tasks in case Socket.IO missed a background moderation job
  const checkRecentUnseenEvents = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('accessToken');
    const uid = decodeJwtUserId(token);
    if (!token || !uid) return;

    syncUserStorage(uid);
    const cursorIso = localStorage.getItem(getCursorStorageKey(uid));
    const cursorMs = cursorIso ? new Date(cursorIso).getTime() : Date.now();

    try {
      const res = await fetch(`${apiUrl}/gamification/me/daily-tasks`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;

      const data: DailyTasksOverview & {
        recentLogs?: Array<{
          id: string;
          type: GamificationEventType;
          pointsDelta: number;
          scoreAfter: number;
          reason: string;
          listingId?: string | null;
          forumPostId?: string | null;
          createdAt: string;
        }>;
      } = await res.json();

      if (!Array.isArray(data.recentLogs) || data.recentLogs.length === 0) {
        return;
      }

      const freshLogs = [...data.recentLogs]
        .filter((log) => {
          if (!log?.id || seenLogIdsRef.current.has(log.id)) return false;
          const logMs = new Date(log.createdAt).getTime();
          return logMs >= cursorMs;
        })
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );

      for (const log of freshLogs) {
        const taskMatch =
          log.type === 'DAILY_POST_APPROVED'
            ? data.tasks?.find((t) => t.id === 'DAILY_POST')
            : log.type === 'CONTACT_REQUEST_REPLY'
              ? data.tasks?.find((t) => t.id === 'CONTACT_REQUEST_REPLY')
              : log.type === 'FORUM_POST_REPLY'
                ? data.tasks?.find((t) => t.id === 'FORUM_POST_REPLY')
                : undefined;

        ingestScoreEvent({
          logId: log.id,
          userId: uid,
          type: log.type,
          category:
            log.pointsDelta > 0 ? 'QUEST_COMPLETED' : 'VIOLATION_PENALTY',
          title: getFallbackEventTitle(log.type, {
            listingId: log.listingId,
            forumPostId: log.forumPostId,
          }),
          reason: log.reason,
          pointsDelta: log.pointsDelta,
          scoreBefore: log.scoreAfter - log.pointsDelta,
          scoreAfter: log.scoreAfter,
          questProgress: taskMatch
            ? {
                currentCount: taskMatch.currentCount,
                targetCount: taskMatch.targetCount,
                completed: taskMatch.completed,
              }
            : null,
          todayEarnedPoints: data.todayEarnedPoints,
          maxDailyPoints: data.maxDailyPoints,
          listingId: log.listingId || null,
          forumPostId: log.forumPostId || null,
          createdAt: log.createdAt,
        });
      }
    } catch {
      // Ignore network errors on background catch-up
    }
  }, [apiUrl, ingestScoreEvent, syncUserStorage]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initCurrentUser = () => {
      const token = localStorage.getItem('accessToken');
      const uid = decodeJwtUserId(token);
      syncUserStorage(uid);
      if (!uid) {
        setQueue([]);
      }
    };

    initCurrentUser();

    const socket = getSocket();
    let delayedCatchUpTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleCatchUp = () => {
      if (delayedCatchUpTimer) clearTimeout(delayedCatchUpTimer);
      delayedCatchUpTimer = setTimeout(() => {
        checkRecentUnseenEvents();
      }, 750);
    };

    const onRealtimeScoreEvent = (payload: GamificationScoreEventPayload) => {
      ingestScoreEvent(payload);
    };

    if (socket) {
      socket.on('gamification:score_event', onRealtimeScoreEvent);
      socket.on('listing:moderated', scheduleCatchUp);
      socket.on('forum_post:moderated', scheduleCatchUp);
      socket.on('connect', scheduleCatchUp);
    }

    const handleUserUpdated = () => {
      initCurrentUser();
      getSocket();
    };

    const handleWindowFocus = () => {
      scheduleCatchUp();
    };

    window.addEventListener('haven:user-updated', handleUserUpdated);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      if (socket) {
        socket.off('gamification:score_event', onRealtimeScoreEvent);
        socket.off('listing:moderated', scheduleCatchUp);
        socket.off('forum_post:moderated', scheduleCatchUp);
        socket.off('connect', scheduleCatchUp);
      }
      if (delayedCatchUpTimer) clearTimeout(delayedCatchUpTimer);
      if (penaltyFlushTimerRef.current) {
        clearTimeout(penaltyFlushTimerRef.current);
      }
      window.removeEventListener('haven:user-updated', handleUserUpdated);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, [checkRecentUnseenEvents, ingestScoreEvent, syncUserStorage]);

  const activePopup = queue[0] || null;

  const dismissActivePopup = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  useEffect(() => {
    if (!activePopup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissActivePopup();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePopup, dismissActivePopup]);

  const renderPopupContent = () => {
    if (!activePopup) return null;

    const isQuest = activePopup.category === 'QUEST_COMPLETED';
    const scoreAfterTheme = getProfessionalScoreTheme(activePopup.scoreAfter);
    const scoreBeforeTheme = getProfessionalScoreTheme(activePopup.scoreBefore);
    const isTierPromoted =
      isQuest && scoreAfterTheme.tierId !== scoreBeforeTheme.tierId;
    const isTierDemoted =
      !isQuest && scoreAfterTheme.tierId !== scoreBeforeTheme.tierId;

    if (isQuest) {
      const questItem = activePopup.items[0];
      const progress = questItem?.questProgress;
      const progressPct =
        progress && progress.targetCount > 0
          ? Math.min(
              100,
              Math.round((progress.currentCount / progress.targetCount) * 100),
            )
          : 100;

      const questIcon =
        questItem?.type === 'DAILY_POST_APPROVED'
          ? 'post_add'
          : questItem?.type === 'FORUM_POST_REPLY'
            ? 'forum'
            : 'mark_chat_read';

      return (
        <div
          className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={dismissActivePopup}
        >
          <div
            className="bg-surface-card w-full max-w-[420px] rounded-3xl border border-border-subtle shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Celebratory Top Banner */}
            <div className="relative px-6 pt-6 pb-5 bg-gradient-to-br from-emerald-500/18 via-emerald-400/8 to-surface-card border-b border-emerald-500/20 flex flex-col items-center text-center">
              <button
                type="button"
                onClick={dismissActivePopup}
                aria-label="Đóng"
                className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-surface-card/85 hover:bg-surface-container border border-border-subtle flex items-center justify-center text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  close
                </span>
              </button>

              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-500/35 text-emerald-700 flex items-center justify-center shadow-xs mb-3">
                <span className="material-symbols-outlined text-[30px]">
                  workspace_premium
                </span>
              </div>

              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Nhiệm vụ hằng ngày
              </span>
              <h3 className="font-headline-sm text-lg sm:text-xl font-bold text-ink-primary mt-0.5">
                Hoàn thành nhiệm vụ!
              </h3>

              <div className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-600 text-white text-sm font-bold shadow-sm">
                <span className="material-symbols-outlined text-[17px]">
                  add_circle
                </span>
                <span>+{activePopup.totalPointsDelta} Điểm chuyên nghiệp</span>
              </div>
            </div>

            {/* Quest Body */}
            <div className="p-5 flex flex-col gap-3.5">
              {/* Completed Quest Card */}
              <div className="p-3.5 rounded-2xl bg-emerald-500/8 border border-emerald-500/25 flex flex-col gap-2.5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-700 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]">
                      {questIcon}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-ink-primary leading-snug">
                      {questItem?.title}
                    </div>
                    {questItem?.reason && (
                      <p className="text-xs text-ink-secondary mt-0.5 leading-relaxed line-clamp-2">
                        {questItem.reason}
                      </p>
                    )}
                  </div>
                </div>

                {progress && (
                  <div className="flex items-center gap-2.5 pt-0.5">
                    <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        style={{ width: `${progressPct}%` }}
                        className="h-full rounded-full bg-emerald-600 transition-all duration-500"
                      />
                    </div>
                    <span className="text-xs font-bold text-emerald-800 shrink-0">
                      {progress.currentCount}/{progress.targetCount}
                    </span>
                  </div>
                )}
              </div>

              {/* Updated Score & Rank Summary */}
              <div className="px-3.5 py-3 rounded-2xl bg-surface-container/50 border border-border-subtle flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${scoreAfterTheme.cardIconWrapClass}`}
                  >
                    <ProfessionalTierIcon
                      tierId={scoreAfterTheme.tierId}
                      className="w-4.5 h-4.5"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] text-ink-tertiary font-medium">
                      Điểm chuyên nghiệp hiện tại
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-bold text-ink-primary">
                        {activePopup.scoreAfter} điểm
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${scoreAfterTheme.badgeClass}`}
                      >
                        <ProfessionalTierIcon
                          tierId={scoreAfterTheme.tierId}
                          className={`w-3 h-3 shrink-0 ${scoreAfterTheme.iconClass}`}
                        />
                        <span>{scoreAfterTheme.tierLabel}</span>
                      </span>
                    </div>
                  </div>
                </div>

                {isTierPromoted ? (
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-800 text-[11px] font-bold shrink-0">
                    Thăng cấp!
                  </span>
                ) : typeof activePopup.todayEarnedPoints === 'number' &&
                  typeof activePopup.maxDailyPoints === 'number' ? (
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-800 text-[11px] font-semibold shrink-0">
                    Nhiệm vụ ngày {activePopup.todayEarnedPoints}/
                    {activePopup.maxDailyPoints}
                  </span>
                ) : null}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    dismissActivePopup();
                    setShowQuestsModal(true);
                  }}
                  className="h-10 px-4 rounded-full bg-surface-card border border-border-strong text-ink-primary hover:bg-surface-container text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  Xem nhiệm vụ
                </button>
                <button
                  type="button"
                  onClick={dismissActivePopup}
                  className="h-10 px-4 rounded-full bg-primary text-on-primary hover:opacity-90 text-xs sm:text-sm font-semibold shadow-sm transition-opacity cursor-pointer"
                >
                  Tuyệt vời
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // VIOLATION_PENALTY Popup
    return (
      <div
        className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
        onClick={dismissActivePopup}
      >
        <div
          className="bg-surface-card w-full max-w-[430px] rounded-3xl border border-rose-500/30 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Warning Top Banner */}
          <div className="relative px-6 pt-6 pb-5 bg-gradient-to-br from-rose-500/18 via-rose-500/8 to-surface-card border-b border-rose-500/20 flex flex-col items-center text-center">
            <button
              type="button"
              onClick={dismissActivePopup}
              aria-label="Đóng"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-surface-card/85 hover:bg-surface-container border border-border-subtle flex items-center justify-center text-ink-secondary hover:text-ink-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>

            <div className="w-14 h-14 rounded-2xl bg-rose-500/18 border border-rose-500/35 text-rose-700 flex items-center justify-center shadow-xs mb-3">
              <span className="material-symbols-outlined text-[30px]">
                gavel
              </span>
            </div>

            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
              Thông báo vi phạm
            </span>
            <h3 className="font-headline-sm text-lg sm:text-xl font-bold text-ink-primary mt-0.5">
              Bị trừ điểm chuyên nghiệp
            </h3>

            <div className="mt-2.5 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-rose-600 text-white text-sm font-bold shadow-sm">
              <span className="material-symbols-outlined text-[17px]">
                do_not_disturb_on
              </span>
              <span>{activePopup.totalPointsDelta} Điểm chuyên nghiệp</span>
            </div>
          </div>

          {/* Violation Body */}
          <div className="p-5 flex flex-col gap-3.5">
            <div className="flex flex-col gap-2">
              {activePopup.items.map((item) => {
                const isBan = item.type === 'POSTING_BAN_72H';
                return (
                  <div
                    key={item.logId}
                    className="p-3.5 rounded-2xl bg-rose-500/8 border border-rose-500/25 flex items-start gap-3"
                  >
                    <div className="w-8 h-8 rounded-xl bg-rose-500/18 text-rose-700 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[18px]">
                        {isBan ? 'lock_clock' : 'report'}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[13.5px] text-ink-primary leading-snug">
                          {item.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 text-[11px] font-bold shrink-0">
                          {item.pointsDelta} điểm
                        </span>
                      </div>
                      {item.reason && (
                        <p className="text-xs text-ink-secondary mt-1 leading-relaxed break-words">
                          {item.reason}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Updated Score & Rank Summary */}
            <div className="px-3.5 py-3 rounded-2xl bg-surface-container/50 border border-border-subtle flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${scoreAfterTheme.cardIconWrapClass}`}
                >
                  <ProfessionalTierIcon
                    tierId={scoreAfterTheme.tierId}
                    className="w-4.5 h-4.5"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] text-ink-tertiary font-medium">
                    Điểm chuyên nghiệp còn lại
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-ink-primary">
                      {activePopup.scoreAfter} điểm
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${scoreAfterTheme.badgeClass}`}
                    >
                      <ProfessionalTierIcon
                        tierId={scoreAfterTheme.tierId}
                        className={`w-3 h-3 shrink-0 ${scoreAfterTheme.iconClass}`}
                      />
                      <span>{scoreAfterTheme.tierLabel}</span>
                    </span>
                  </div>
                </div>
              </div>

              {isTierDemoted && (
                <span className="px-2.5 py-1 rounded-full bg-rose-500/15 text-rose-700 text-[11px] font-semibold shrink-0">
                  Giảm cấp độ
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={dismissActivePopup}
              className="w-full h-10 px-5 rounded-full bg-primary text-on-primary hover:opacity-90 text-sm font-semibold shadow-sm transition-opacity cursor-pointer mt-0.5"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {renderPopupContent()}
      <DailyQuestsModal
        isOpen={showQuestsModal}
        onClose={() => setShowQuestsModal(false)}
      />
    </>
  );
};
