import React from 'react';
import { AppDot, MicroLabel } from '../ui';
import { useSealed } from '../store';
import { copy } from '../copy';
import { ChevronRight } from 'lucide-react';

export function AccessSection({ onConfigure }: { onConfigure: () => void }) {
  const { draft, apps } = useSealed();
  return (
    <div className="lantern-panel p-4">
      <div className="flex items-center justify-between">
        <MicroLabel>{copy.setup.sections.access}</MicroLabel>
        <button type="button" onClick={onConfigure} className="text-xs font-bold text-primary hover:underline flex items-center gap-1">
          Configure ({draft.allowedAppIds.length} allowed) <ChevronRight className="h-3 w-3" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {apps.filter((a) => draft.allowedAppIds.includes(a.id)).slice(0, 6).map((app) => (
          <div key={app.id} className="flex items-center gap-2 rounded-lg bg-muted/50 px-2 py-1 text-xs">
            <AppDot app={app} className="h-4 w-4 rounded-md text-[10px]" />
            <span className="truncate max-w-[80px]">{app.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
