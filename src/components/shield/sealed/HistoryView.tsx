import React from 'react';
import { Screen, MicroLabel } from './ui';
import { useSealed, durationShort } from './store';
import { copy } from './copy';
import { fmtClock } from './points';
import { Clock, ShieldCheck, Award } from 'lucide-react';

export function HistoryView() {
  const { state, back } = useSealed();
  const c = copy.history;

  return (
    <Screen title={c.title} onBack={back}>
      {/* Top summary stats */}
      <div className="grid grid-cols-3 gap-2">
        <div className="lantern-panel p-3 text-center">
          <p className="lantern-label !mb-0">Keep Score</p>
          <p className="font-mono text-lg font-bold text-primary">{state.stats.keepScore}</p>
        </div>
        <div className="lantern-panel p-3 text-center">
          <p className="lantern-label !mb-0">Streak</p>
          <p className="font-mono text-lg font-bold text-foreground">{state.stats.streakDays}d</p>
        </div>
        <div className="lantern-panel p-3 text-center">
          <p className="lantern-label !mb-0">Sealed</p>
          <p className="font-mono text-lg font-bold text-foreground">{Math.round(state.stats.savedMinutes / 60)}h</p>
        </div>
      </div>

      {/* Sessions list */}
      <div className="lantern-panel p-4">
        <MicroLabel>Recent Seals</MicroLabel>
        <div className="mt-3 space-y-2">
          {state.sessions.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">{c.empty}</p>
          ) : (
            state.sessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                <div>
                  <p className="text-xs font-bold text-foreground">{s.label}</p>
                  <p className="text-[10px] text-muted-foreground">{fmtClock(s.startedAt)} · {s.status}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs font-bold text-primary">+{s.pointsEarned} pts</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </Screen>
  );
}
