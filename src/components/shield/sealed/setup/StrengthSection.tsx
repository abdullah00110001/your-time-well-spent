import React from 'react';
import { ChoiceCard, MicroLabel } from '../ui';
import { useSealed, pledgeUnlocked, stakeBounds } from '../store';
import { copy } from '../copy';

export function StrengthSection() {
  const { draft, setDraft, state } = useSealed();
  const c = copy.setup;
  const pUnlocked = pledgeUnlocked(state.stats.keepScore);
  const { min: minStake, max: maxStake } = stakeBounds(state.stats.keepScore);
  return (
    <div className="lantern-panel p-4 space-y-2">
      <MicroLabel>{c.sections.strength}</MicroLabel>
      <ChoiceCard
        selected={draft.strength === 'open'}
        title={c.strength.open.title}
        body={c.strength.open.body}
        onClick={() => setDraft((d) => ({ ...d, strength: 'open' }))}
      />
      <ChoiceCard
        selected={draft.strength === 'locked'}
        title={c.strength.locked.title}
        body={c.strength.locked.body}
        onClick={() => setDraft((d) => ({ ...d, strength: 'locked' }))}
      />
      <ChoiceCard
        selected={draft.strength === 'pledge'}
        disabled={!pUnlocked}
        title={c.strength.pledge.title}
        body={pUnlocked ? c.strength.pledge.body : c.strength.pledge.lockedNote(10)}
        onClick={() => pUnlocked && setDraft((d) => ({ ...d, strength: 'pledge' }))}
      />
      {draft.strength === 'pledge' && (
        <div className="mt-3 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <div className="flex justify-between text-xs font-bold">
            <span>{c.strength.pledge.stakeLabel}</span>
            <span className="font-mono text-primary">{draft.stake} {copy.common.points}</span>
          </div>
          <input
            type="range"
            min={minStake}
            max={maxStake}
            value={draft.stake}
            onChange={(e) => setDraft((d) => ({ ...d, stake: Number(e.target.value) }))}
            className="mt-2 w-full accent-primary"
          />
        </div>
      )}
    </div>
  );
}
