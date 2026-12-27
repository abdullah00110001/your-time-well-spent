import React from 'react';
import { MicroLabel } from '../ui';
import { useSealed, durationShort } from '../store';
import { copy } from '../copy';
import { fmtClock } from '../points';

export function DurationSection() {
  const { draft, setDraft, now } = useSealed();
  const c = copy.setup;
  const endsAt = now + draft.durationMin * 60000;
  return (
    <div className="lantern-panel p-4">
      <MicroLabel>{c.sections.duration}</MicroLabel>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {c.presets.map((p) => {
          const active = draft.durationMin === p.minutes;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setDraft((d) => ({ ...d, durationMin: p.minutes, presetName: p.name }))}
              className={`rounded-xl border p-3 text-left transition-colors ${
                active ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card hover:bg-muted/40'
              }`}
            >
              <p className="font-bold text-foreground text-sm">{p.name}</p>
              <p className="text-xs text-muted-foreground">{durationShort(p.minutes)}</p>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground text-right">{c.endsAt}: {fmtClock(endsAt)}</p>
    </div>
  );
}
