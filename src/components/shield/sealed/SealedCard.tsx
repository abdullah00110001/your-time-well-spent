/**
 * SEALED HOURS — the card that lives on the Focus Shield Home screen,
 * above "Guard the doors". Three states:
 *   • idle    — tagline + "Seal now" + link to History
 *   • active  — live countdown, points ticker, "Open session"
 *   • result  — the latest finished session, "See result"
 */
import { Lock, Clock, ChevronRight, History } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSealed } from './store';
import { copy } from './copy';
import { earnedSoFar, fmtClock, fmtCountdown, fmtRelative, potentialPoints } from './points';
import { durationShort } from './store';
import type { Session } from './types';

export function SealedCard() {
  const { now, state, open } = useSealed();
  const c = copy.card;
  const active = state.active;

  /* ---- live session ---- */
  if (active) {
    const left = active.emergencyUntil && now < active.emergencyUntil ? 0 : active.endsAt - now;
    const streak = state.stats.streakDays;
    const earned = earnedSoFar(active, now, streak);
    const potential = potentialPoints(active, streak);
    return (
      <button
        type="button"
        onClick={() => open('session')}
        className="lantern-panel shield-tap relative w-full overflow-hidden p-4 text-left"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary lantern-breathe" />
            <h2 className="text-sm font-bold text-foreground">{c.title}</h2>
            <span className="lantern-label !mb-0 text-primary">{c.active}</span>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="font-mono text-4xl font-bold leading-none tabular-nums text-foreground">
              {fmtCountdown(left)}
            </p>
            <p className="lantern-label mt-2 !mb-0">
              {c.endsAt} · {fmtClock(active.endsAt)}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-lg font-bold tabular-nums text-primary">
              {earned}
              <span className="text-xs text-muted-foreground"> / {potential} {copy.common.points}</span>
            </p>
            <p className="lantern-label mt-1 !mb-0">{copy.session.earned}</p>
          </div>
        </div>
      </button>
    );
  }

  /* ---- latest finished session (result state) ---- */
  const last = state.sessions[0];
  const recent = last && now - last.endsAt < 10 * 60000;

  return (
    <div className="lantern-panel relative overflow-hidden p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">{c.title}</h2>
        </div>
        <button
          type="button"
          onClick={() => open('history')}
          className="flex items-center gap-1 rounded-lg bg-muted/60 px-2.5 py-1.5 text-[11px] font-semibold text-foreground"
        >
          <History className="h-3.5 w-3.5" />
          {c.history}
        </button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{c.tagline}</p>

      {recent && last ? (
        <button
          type="button"
          onClick={() => open('session')}
          className="shield-tap mt-3 flex w-full items-center justify-between rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-left"
        >
          <span className="text-sm font-semibold text-foreground">
            {c.seeResult} · {last.label}
          </span>
          <span className="font-mono text-xs tabular-nums text-primary">
            {statusWord(last)}
          </span>
        </button>
      ) : last ? (
        <p className="mt-3 text-[11px] text-muted-foreground">
          {c.last}: {last.label} · {statusWord(last)} · {fmtRelative(now - last.endsAt)} ago
        </p>
      ) : (
        <p className="mt-3 text-[11px] text-muted-foreground">{c.noSessions}</p>
      )}

      <button
        type="button"
        onClick={() => open('setup')}
        className="shield-tap mt-3 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground"
      >
        {c.sealNow}
      </button>
    </div>
  );
}

function statusWord(s: Session): string {
  const map: Record<string, string> = {
    kept: copy.card.kept,
    ended_early: copy.card.endedEarly,
    released: copy.card.released,
    broken: copy.card.broken,
  };
  return map[s.status] ?? s.status;
}
