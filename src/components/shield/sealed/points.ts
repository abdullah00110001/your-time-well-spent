/**
 * SEALED HOURS — points economy + time formatting.
 *
 * Point rules (one place, so the setup preview can never drift from what
 * the store actually credits):
 *   • Open seal   — 0.1 pts per minute
 *   • Locked seal — 0.15 pts per minute
 *   • Pledge seal — locked rate, plus the staked points held on top
 *   • Group seal  — ×1.25
 *   • Streak      — +2 per consecutive kept day (capped at 7)
 * Accrual is linear across the session: earnedSoFar = potential × elapsed.
 */
import type { Session, Strength } from './types';

/* ---------------------------------------------------------------- limits */

/** Longest seal the setup screen may produce (minutes). */
export const MAX_TOTAL_MIN = 1440;
/** Allowed-app cap for Locked seals (Open seals are uncapped). */
export const LOCKED_APP_CAP = 6;
/** Minimum points a Pledge seal can stake. */
export const STAKE_MIN = 10;
/** Keep Score needed before Pledge seals unlock. */
export const PLEDGE_UNLOCK_SCORE = 50;

/** Highest stake a user may pledge, scaled by what they have earned. */
export const stakeMax = (keepScore: number): number =>
  Math.max(STAKE_MIN, Math.min(Math.floor(keepScore) || 0, 300));

/* ------------------------------------------------------------ setup presets */

/** Named duration presets offered by the setup sheet (SetupSheet chips). */
export const DURATION_PRESETS: { label: string; min: number }[] = [
  { label: 'Spark', min: 15 },
  { label: 'Ember', min: 30 },
  { label: 'Focus', min: 60 },
  { label: 'Forge', min: 120 },
  { label: 'Monolith', min: 240 },
  { label: 'Vault', min: 1440 },
];

/** Seal-strength choices for the setup sheet chips. */
export const STRENGTHS: { id: Strength; name: string; desc: string }[] = [
  { id: 'open', name: 'Open seal', desc: 'End early, scaled points' },
  { id: 'locked', name: 'Locked seal', desc: 'No early exit, max points' },
  { id: 'pledge', name: 'Pledge seal', desc: 'Stake points on the line' },
];

/** Points preview for the setup footer (no stake/group/streak yet). */
export const pointsEarned = (durationMin: number, strength: Strength): number =>
  potentialPointsCore(durationMin, strength, 0, false, 0);

/* --------------------------------------------------------------- helpers */

export const round1 = (n: number): number => Math.round(n * 10) / 10;

/** Local-day key used for streak bookkeeping ("2026-10-25" style). */
export const dayKey = (t: number): string => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

/* ---------------------------------------------------------------- points */

/** Core pricing rule — everything else routes through this. */
const potentialPointsCore = (
  durationMin: number,
  strength: Strength,
  stake: number,
  isGroup: boolean,
  streak: number,
): number => {
  const rate = strength === 'open' ? 0.1 : 0.15;
  let pts = durationMin * rate;
  if (strength === 'pledge') pts += Math.max(STAKE_MIN, stake);
  if (isGroup) pts *= 1.25;
  pts += Math.min(Math.max(0, streak), 7) * 2;
  return round1(pts);
};

/** Session-shaped convenience overload. */
export function potentialPoints(session: Session, streak: number): number;
export function potentialPoints(
  durationMin: number,
  strength: Strength,
  stake: number,
  isGroup: boolean,
  streak: number,
): number;
export function potentialPoints(
  a: Session | number,
  b: Strength | number,
  c?: number,
  d?: boolean,
  e?: number,
): number {
  if (typeof a === 'object') {
    const s = a;
    return potentialPointsCore(s.durationMin, s.strength, s.stake, !!s.groupId, b as number);
  }
  return potentialPointsCore(a, b as Strength, c ?? 0, d ?? false, e ?? 0);
}

/**
 * Points accrued so far in a running session (linear, capped at potential).
 * The store multiplies this by 0.5 when a seal is released early.
 */
export function earnedSoFar(startedAt: number, endsAt: number, now: number, potential: number): number;
export function earnedSoFar(session: Session, now: number, streak: number): number;
export function earnedSoFar(
  a: Session | number,
  b: number,
  c: number,
  d?: number,
): number {
  let startedAt: number;
  let endsAt: number;
  let now: number;
  let potential: number;
  if (typeof a === 'object') {
    const s = a;
    startedAt = s.startedAt;
    endsAt = s.endsAt;
    now = b;
    potential = potentialPoints(s, c);
  } else {
    startedAt = a;
    endsAt = b;
    now = c;
    potential = d ?? 0;
  }
  if (now <= startedAt) return 0;
  const frac = Math.max(0, Math.min(1, (now - startedAt) / (endsAt - startedAt || 1)));
  return round1(potential * frac);
}

/* ----------------------------------------------------------- formatting */

/** "9:41 PM" style wall clock for absolute timestamps. */
export const fmtClock = (ms: number): string =>
  new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Countdown "3:07:42" (h:mm:ss), clamped at zero. */
export const fmtCountdown = (msLeft: number): string => {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** Coarse relative size of a duration ("5m", "3h", "2d") for "… ago". */
export const fmtRelative = (ms: number): string => {
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
};
