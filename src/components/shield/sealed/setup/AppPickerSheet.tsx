import React from 'react';
import { AppDot, PrimaryButton, Sheet } from '../ui';
import { useSealed } from '../store';

export function AppPickerSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { draft, setDraft, apps } = useSealed();
  const toggle = (id: string) =>
    setDraft((d) => ({
      ...d,
      allowedAppIds: d.allowedAppIds.includes(id) ? d.allowedAppIds.filter((x) => x !== id) : [...d.allowedAppIds, id],
    }));
  return (
    <Sheet open={open} onClose={onClose} title="Select Allowed Apps">
      <div className="max-h-[60vh] overflow-y-auto space-y-1">
        {apps.map((app) => {
          const on = draft.allowedAppIds.includes(app.id);
          return (
            <button key={app.id} type="button" onClick={() => toggle(app.id)}
              className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-muted/40 text-left">
              <div className="flex items-center gap-2">
                <AppDot app={app} />
                <div>
                  <p className="text-xs font-bold text-foreground">{app.name}</p>
                  <p className="text-[10px] text-muted-foreground">{app.category}</p>
                </div>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded ${on ? 'bg-primary/20 text-primary font-bold' : 'text-muted-foreground'}`}>
                {on ? 'Allowed' : 'Sealed'}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-3"><PrimaryButton onClick={onClose}>Done</PrimaryButton></div>
    </Sheet>
  );
}
