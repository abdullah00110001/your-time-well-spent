import React from 'react';
import { PrimaryButton, Sheet } from '../ui';
import { useSealed, durationShort } from '../store';
import { copy } from '../copy';
import { fmtClock, potentialPoints } from '../points';

export function ReviewSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { draft, startSession, state, now } = useSealed();
  const c = copy.setup;
  const endsAt = now + draft.durationMin * 60000;
  const potential = potentialPoints(draft.durationMin, draft.strength, draft.stake, !!draft.groupId, state.stats.streakDays);
  const rows: [string, React.ReactNode][] = [
    [c.review.duration, durationShort(draft.durationMin)],
    [c.review.endsAt, fmtClock(endsAt)],
    [c.review.strength, <span className="uppercase text-primary">{draft.strength}</span>],
    [c.review.points, <span className="font-mono text-primary">+{potential}</span>],
  ];
  return (
    <Sheet open={open} onClose={onClose} title={c.review.title}>
      <div className="space-y-2 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between border-b border-border py-1">
            <span className="text-muted-foreground">{k}</span>
            <span className="font-bold">{v}</span>
          </div>
        ))}
        <div className="pt-3">
          <PrimaryButton onClick={() => { onClose(); startSession(draft); }}>Confirm & Seal</PrimaryButton>
        </div>
      </div>
    </Sheet>
  );
}
