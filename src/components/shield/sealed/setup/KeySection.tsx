import React from 'react';
import { MicroLabel } from '../ui';
import { useSealed } from '../store';
import { copy } from '../copy';

export function KeySection() {
  const { draft, setDraft, members } = useSealed();
  const base = 'w-full text-left p-3 rounded-xl border';
  return (
    <div className="lantern-panel p-4">
      <MicroLabel>{copy.setup.sections.key}</MicroLabel>
      <div className="mt-3 space-y-2">
        <button
          type="button"
          onClick={() => setDraft((d) => ({ ...d, keyHolderId: null }))}
          className={`${base} ${!draft.keyHolderId ? 'border-primary bg-primary/10' : 'border-border'}`}
        >
          <p className="text-xs font-bold">No key holder</p>
          <p className="text-[11px] text-muted-foreground">Self-contained seal</p>
        </button>
        {members.slice(0, 3).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setDraft((d) => ({ ...d, keyHolderId: m.id }))}
            className={`${base} ${draft.keyHolderId === m.id ? 'border-primary bg-primary/10' : 'border-border'}`}
          >
            <p className="text-xs font-bold">{m.name}</p>
            <p className="text-[11px] text-muted-foreground">{m.role}</p>
          </button>
        ))}
      </div>
    </div>
  );
}
