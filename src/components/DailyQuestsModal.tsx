'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export interface ProfessionalScoreTheme {
  tierId: 'GRAY' | 'YELLOW' | 'ORANGE' | 'PURPLE' | 'DEEP_BLUE' | 'NEON_CYAN';
  tierLabel: string;
  badgeClass: string;
  iconClass: string;
  cardClass: string;
  cardIconWrapClass: string;
  cardTextAccentClass: string;
  heroBannerClass: string;
  heroTierPillClass: string;
}

/**
 * Minimalist custom vector emblem for each of the 6 professional tiers.
 */
export const ProfessionalTierIcon: React.FC<{
  tierId: ProfessionalScoreTheme['tierId'];
  className?: string;
}> = ({ tierId, className = 'w-4 h-4' }) => {
  switch (tierId) {
    case 'NEON_CYAN':
      // Huyền thoại (300+): Minimalist 3-peak crown
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M3.75 17L5.5 7.5L9.75 11.5L12 5.25L14.25 11.5L18.5 7.5L20.25 17H3.75Z"
            fill="currentColor"
            fillOpacity="0.22"
          />
          <path d="M4.75 19.75H19.25" />
        </svg>
      );

    case 'DEEP_BLUE':
      // Chuyên gia (100+): Minimalist faceted diamond gem
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M6.75 4.5H17.25L20.75 9.5L12 20.25L3.25 9.5L6.75 4.5Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M3.5 9.5H20.5" />
          <path d="M9.5 4.5L8.25 9.5L12 20.25L15.75 9.5L14.5 4.5" />
        </svg>
      );

    case 'PURPLE':
      // Uy tín (50+): Minimalist verified crest shield
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12 2.75L19.25 5.85V11.65C19.25 16.25 16.15 19.75 12 21.25C7.85 19.75 4.75 16.25 4.75 11.65V5.85L12 2.75Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M9 12.15L11.1 14.25L15.25 10" />
        </svg>
      );

    case 'ORANGE':
      // Chuyên nghiệp (20+): Minimalist hexagon rank emblem with chevron
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12 2.75L19.75 7.25V16.75L12 21.25L4.25 16.75V7.25L12 2.75Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path d="M8.75 13.5L12 10.25L15.25 13.5" />
        </svg>
      );

    case 'YELLOW':
      // Tích cực (5+): Minimalist 4-point spark star
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12 3L14.45 9.55L21 12L14.45 14.45L12 21L9.55 14.45L3 12L9.55 9.55L12 3Z"
            fill="currentColor"
            fillOpacity="0.24"
          />
        </svg>
      );

    case 'GRAY':
    default:
      // Khởi đầu (<5): Minimalist ring with inner diamond core
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8.5" />
          <path
            d="M12 8.5L15.5 12L12 15.5L8.5 12L12 8.5Z"
            fill="currentColor"
            fillOpacity="0.2"
          />
        </svg>
      );
  }
};

export interface MilestoneTierInfo {
  id: ProfessionalScoreTheme['tierId'];
  rangeLabel: string;
  title: string;
  minScore: number | null;
  sampleScore: number;
  dotClass: string;
  requirementText: string;
}

export const MILESTONE_TIERS: MilestoneTierInfo[] = [
  {
    id: 'GRAY',
    rangeLabel: '<5',
    title: 'Khởi đầu',
    minScore: null,
    sampleScore: 0,
    dotClass: 'bg-neutral-400',
    requirementText: 'Dưới 5 điểm chuyên nghiệp',
  },
  {
    id: 'YELLOW',
    rangeLabel: '5+',
    title: 'Tích cực',
    minScore: 5,
    sampleScore: 5,
    dotClass: 'bg-[#FACC15]',
    requirementText: 'Từ 5 đến 19 điểm chuyên nghiệp',
  },
  {
    id: 'ORANGE',
    rangeLabel: '20+',
    title: 'Chuyên nghiệp',
    minScore: 20,
    sampleScore: 20,
    dotClass: 'bg-[#FF6B00]',
    requirementText: 'Từ 20 đến 49 điểm chuyên nghiệp',
  },
  {
    id: 'PURPLE',
    rangeLabel: '50+',
    title: 'Uy tín',
    minScore: 50,
    sampleScore: 50,
    dotClass: 'bg-[#D946EF]',
    requirementText: 'Từ 50 đến 99 điểm chuyên nghiệp',
  },
  {
    id: 'DEEP_BLUE',
    rangeLabel: '100+',
    title: 'Chuyên gia',
    minScore: 100,
    sampleScore: 100,
    dotClass: 'bg-[#0052FF]',
    requirementText: 'Từ 100 đến 299 điểm chuyên nghiệp',
  },
  {
    id: 'NEON_CYAN',
    rangeLabel: '300+',
    title: 'Huyền thoại',
    minScore: 300,
    sampleScore: 300,
    dotClass: 'bg-[#00F5D4]',
    requirementText: 'Từ 300 điểm chuyên nghiệp trở lên',
  },
];

/**
 * Maps professionalScore to the 6 milestone color tiers:
 * - < 5: Khởi đầu (Màu xám)
 * - 5 - 19: Tích cực (Màu vàng)
 * - 20 - 49: Chuyên nghiệp (Màu cam)
 * - 50 - 99: Uy tín (Màu tím)
 * - 100 - 299: Chuyên gia (Màu xanh đậm)
 * - 300+: Huyền thoại (Màu xanh neon)
 */
export function getProfessionalScoreTheme(score: number): ProfessionalScoreTheme {
  if (score >= 300) {
    return {
      tierId: 'NEON_CYAN',
      tierLabel: 'Huyền thoại',
      badgeClass:
        'bg-[#00F5D4]/22 border-[#00C9B1]/60 text-[#0B6B63] hover:bg-[#00F5D4]/32 shadow-[0_0_12px_rgba(0,245,212,0.32)]',
      iconClass: 'text-[#00A896]',
      cardClass:
        'bg-[#00F5D4]/14 hover:bg-[#00F5D4]/22 border-[#00C9B1]/50 shadow-[0_0_14px_rgba(0,245,212,0.2)]',
      cardIconWrapClass: 'bg-[#00F5D4]/30 text-[#0B6B63]',
      cardTextAccentClass: 'text-[#0B6B63]',
      heroBannerClass:
        'bg-gradient-to-br from-[#00F5D4]/25 via-[#72EFDD]/15 to-surface-container/50 border-[#00C9B1]/50',
      heroTierPillClass: 'bg-[#00F5D4]/35 text-[#075E54]',
    };
  }

  if (score >= 100) {
    return {
      tierId: 'DEEP_BLUE',
      tierLabel: 'Chuyên gia',
      badgeClass:
        'bg-[#0052FF]/14 border-[#0052FF]/40 text-[#1D4ED8] hover:bg-[#0052FF]/22',
      iconClass: 'text-[#0052FF]',
      cardClass: 'bg-[#0052FF]/8 hover:bg-[#0052FF]/14 border-[#0052FF]/30',
      cardIconWrapClass: 'bg-[#0052FF]/18 text-[#1D4ED8]',
      cardTextAccentClass: 'text-[#1D4ED8]',
      heroBannerClass:
        'bg-gradient-to-br from-[#0052FF]/16 via-blue-500/8 to-surface-container/50 border-[#0052FF]/35',
      heroTierPillClass: 'bg-[#0052FF]/18 text-[#1E40AF]',
    };
  }

  if (score >= 50) {
    return {
      tierId: 'PURPLE',
      tierLabel: 'Uy tín',
      badgeClass:
        'bg-[#D946EF]/15 border-[#C026D3]/40 text-[#86198F] hover:bg-[#D946EF]/24',
      iconClass: 'text-[#C026D3]',
      cardClass: 'bg-[#D946EF]/9 hover:bg-[#D946EF]/15 border-[#C026D3]/30',
      cardIconWrapClass: 'bg-[#D946EF]/20 text-[#A21CAF]',
      cardTextAccentClass: 'text-[#86198F]',
      heroBannerClass:
        'bg-gradient-to-br from-[#D946EF]/18 via-purple-500/8 to-surface-container/50 border-[#C026D3]/35',
      heroTierPillClass: 'bg-[#D946EF]/22 text-[#86198F]',
    };
  }

  if (score >= 20) {
    return {
      tierId: 'ORANGE',
      tierLabel: 'Chuyên nghiệp',
      badgeClass:
        'bg-[#FF6B00]/15 border-[#FF6B00]/42 text-[#C2410C] hover:bg-[#FF6B00]/24',
      iconClass: 'text-[#FF6B00]',
      cardClass: 'bg-[#FF6B00]/9 hover:bg-[#FF6B00]/15 border-[#FF6B00]/32',
      cardIconWrapClass: 'bg-[#FF6B00]/20 text-[#EA580C]',
      cardTextAccentClass: 'text-[#C2410C]',
      heroBannerClass:
        'bg-gradient-to-br from-[#FF6B00]/18 via-orange-500/8 to-surface-container/50 border-[#FF6B00]/35',
      heroTierPillClass: 'bg-[#FF6B00]/22 text-[#9A3412]',
    };
  }

  if (score >= 5) {
    return {
      tierId: 'YELLOW',
      tierLabel: 'Tích cực',
      badgeClass:
        'bg-[#FACC15]/25 border-[#EAB308]/55 text-[#854D0E] hover:bg-[#FACC15]/35',
      iconClass: 'text-[#CA8A04]',
      cardClass: 'bg-[#FACC15]/14 hover:bg-[#FACC15]/22 border-[#EAB308]/40',
      cardIconWrapClass: 'bg-[#FACC15]/30 text-[#A16207]',
      cardTextAccentClass: 'text-[#854D0E]',
      heroBannerClass:
        'bg-gradient-to-br from-[#FACC15]/24 via-amber-400/10 to-surface-container/50 border-[#EAB308]/45',
      heroTierPillClass: 'bg-[#FACC15]/35 text-[#854D0E]',
    };
  }

  // Default: < 5 points -> Khởi đầu (Màu xám)
  return {
    tierId: 'GRAY',
    tierLabel: 'Khởi đầu',
    badgeClass:
      'bg-neutral-500/12 border-neutral-400/40 text-neutral-600 hover:bg-neutral-500/18',
    iconClass: 'text-neutral-500',
    cardClass:
      'bg-neutral-500/8 hover:bg-neutral-500/13 border-neutral-400/30',
    cardIconWrapClass: 'bg-neutral-500/15 text-neutral-600',
    cardTextAccentClass: 'text-neutral-600',
    heroBannerClass:
      'bg-gradient-to-br from-neutral-500/12 via-surface-container/60 to-surface-container/30 border-neutral-400/35',
    heroTierPillClass: 'bg-neutral-500/15 text-neutral-700',
  };
}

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
    code: string;
  };
  dayKey: string;
  todayEarnedPoints: number;
  maxDailyPoints: number;
  tasks: DailyTaskItem[];
  penalties: PenaltyRuleItem[];
  recentLogs?: ScoreLogItem[];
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
  const [inspectedTierId, setInspectedTierId] =
    useState<ProfessionalScoreTheme['tierId'] | null>(null);

  useEffect(() => {
    if (initialOverview) {
      setOverview(initialOverview);
    }
  }, [initialOverview]);

  useEffect(() => {
    if (!isOpen) {
      setInspectedTierId(null);
      return;
    }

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
  const scoreTheme = getProfessionalScoreTheme(score);
  const tierLabel = scoreTheme.tierLabel;
  const todayEarned = overview?.todayEarnedPoints ?? 0;
  const maxDaily = overview?.maxDailyPoints ?? 5;

  const activeInspectId = inspectedTierId || scoreTheme.tierId;
  const inspectedMilestone =
    MILESTONE_TIERS.find((m) => m.id === activeInspectId) || MILESTONE_TIERS[0];
  const inspectedTheme = getProfessionalScoreTheme(
    inspectedMilestone.sampleScore,
  );
  const isCurrentTier = inspectedMilestone.id === scoreTheme.tierId;
  const pointsNeeded =
    inspectedMilestone.minScore != null
      ? Math.max(0, inspectedMilestone.minScore - score)
      : 0;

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
            <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]">
                military_tech
              </span>
            </div>
            <div>
              <h2 className="font-headline-sm text-base sm:text-lg font-bold text-ink-primary leading-tight">
                Nhiệm vụ trong ngày
              </h2>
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
          <div
            className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${scoreTheme.heroBannerClass}`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <span className="text-xs font-medium text-ink-secondary">
                  Điểm chuyên nghiệp của bạn
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span
                    className={`font-headline-md text-2xl sm:text-3xl font-bold ${scoreTheme.cardTextAccentClass}`}
                  >
                    {score}
                  </span>
                  <span className="text-xs font-semibold text-ink-secondary">
                    điểm
                  </span>
                  <span
                    className={`ml-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${scoreTheme.heroTierPillClass}`}
                  >
                    <ProfessionalTierIcon
                      tierId={scoreTheme.tierId}
                      className={`w-3.5 h-3.5 shrink-0 ${scoreTheme.iconClass}`}
                    />
                    <span>{tierLabel}</span>
                  </span>
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-surface-card/90 border border-border-subtle text-right">
                <div className="text-[11px] text-ink-tertiary">Nhận hôm nay</div>
                <div className="text-sm font-bold text-emerald-700">
                  {todayEarned} / {maxDaily} điểm
                </div>
              </div>
            </div>

            {/* Interactive Milestone Explorer (click any milestone to view higher/lower tiers) */}
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                {MILESTONE_TIERS.map((m) => {
                  const isUserCurrent = m.id === scoreTheme.tierId;
                  const isSelected = m.id === activeInspectId;
                  const mTheme = getProfessionalScoreTheme(m.sampleScore);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setInspectedTierId(m.id)}
                      title={`Xem mốc ${m.title} (${m.rangeLabel})`}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${isSelected
                        ? 'bg-surface-card border-ink-primary/45 text-ink-primary shadow-xs ring-1 ring-ink-primary/15'
                        : isUserCurrent
                          ? 'bg-surface-card/90 border-ink-primary/25 text-ink-primary'
                          : 'bg-surface-card/55 hover:bg-surface-card/85 border-border-subtle text-ink-secondary'
                        }`}
                    >
                      <ProfessionalTierIcon
                        tierId={m.id}
                        className={`w-3 h-3 shrink-0 ${mTheme.iconClass}`}
                      />
                      <span>{m.rangeLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Preview Box for Selected Milestone */}
              <div className="px-3 py-2 rounded-xl bg-surface-card/85 border border-border-subtle/80 flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold shrink-0 ${inspectedTheme.badgeClass}`}
                  >
                    <ProfessionalTierIcon
                      tierId={inspectedMilestone.id}
                      className={`w-3.5 h-3.5 shrink-0 ${inspectedTheme.iconClass}`}
                    />
                    <span>{inspectedMilestone.title}</span>
                  </span>
                  <span className="text-ink-secondary text-[11.5px] truncate">
                    {inspectedMilestone.requirementText}
                  </span>
                </div>

                {(isCurrentTier || pointsNeeded === 0) && (
                  <span className="text-[11px] font-semibold shrink-0 text-emerald-700">
                    {isCurrentTier ? 'Mốc hiện tại ✓' : 'Đã đạt ✓'}
                  </span>
                )}
              </div>
            </div>

            <p className="text-xs text-ink-secondary leading-relaxed flex items-start gap-1.5 pt-1 border-t border-border-subtle/60">
              <span
                className={`material-symbols-outlined text-[15px] shrink-0 mt-0.5 ${scoreTheme.iconClass}`}
              >
                trending_up
              </span>
              <span>
                Điểm chuyên nghiệp càng cao giúp tăng tương tác cho các tin đăng của bạn.
              </span>
            </p>
          </div>

          {/* Daily Tasks List (Compact) */}
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-secondary px-0.5">
              Danh sách nhiệm vụ hôm nay
            </h3>

            {loading && !overview ? (
              <div className="py-8 flex flex-col items-center justify-center gap-2 text-ink-tertiary text-xs">
                <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                <span>Đang tải nhiệm vụ...</span>
              </div>
            ) : (
              (overview?.tasks || []).map((task) => {
                const pct =
                  task.targetCount > 0
                    ? Math.min(
                      100,
                      Math.round(
                        (task.currentCount / task.targetCount) * 100,
                      ),
                    )
                    : 0;

                const taskIcon = task.completed
                  ? 'check_circle'
                  : task.id === 'DAILY_POST'
                    ? 'post_add'
                    : task.id === 'FORUM_POST_REPLY'
                      ? 'forum'
                      : 'mark_chat_read';

                return (
                  <div
                    key={task.id}
                    className={`p-3 rounded-2xl border transition-all flex flex-col gap-2 ${task.completed
                      ? 'bg-emerald-500/8 border-emerald-500/25'
                      : 'bg-surface-container/40 border-border-subtle'
                      }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${task.completed
                          ? 'bg-emerald-500/20 text-emerald-700'
                          : 'bg-primary/10 text-primary'
                          }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {taskIcon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-[13.5px] text-ink-primary">
                            {task.title}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[11px] font-bold">
                            +{task.rewardPerStep} điểm
                          </span>
                        </div>
                        {task.description && (
                          <p className="text-[11.5px] text-ink-secondary mt-0.5 leading-snug">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Progress bar + Action */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 flex items-center gap-2.5">
                        <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${task.completed ? 'bg-emerald-600' : 'bg-primary'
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
                  title: 'Bị khóa tính năng đăng tin / cộng đồng 72 giờ',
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
        </div>
      </div>
    </div>
  );
};
