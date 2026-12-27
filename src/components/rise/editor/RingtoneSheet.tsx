import { lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// Lazy: the ringtone sheet pulls in Supabase, Capacitor Filesystem and the
// native ringtone bridge at module scope. Loading it only when the user opens
// the sheet keeps the alarm editor itself snappy to open.
const RingtonePicker = lazy(() =>
  import('@/components/rise/RingtonePicker').then((m) => ({ default: m.RingtonePicker })),
);

function PickerFallback() {
  return (
    <div className="h-full flex items-center justify-center">
      <div className="h-6 w-6 rounded-full border-2 border-border border-t-primary animate-spin" />
    </div>
  );
}

export function RingtoneSheet({ selectedId, onSelect, onClose }: { selectedId?: string; onSelect: (uri: string, name: string, id: string) => void; onClose: () => void }) {
  return createPortal(
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 99999, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', background: 'rgba(0,0,0,0.5)', pointerEvents: 'auto' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="bg-background text-foreground border-t border-border"
        style={{ width: '100%', maxWidth: 480, borderRadius: '24px 24px 0 0', height: '85dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 -8px 40px rgba(0,0,0,0.3)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3 border-b border-border shrink-0">
          <div>
            <p className="font-bold text-base">Ringtones</p>
            <p className="text-xs text-muted-foreground">Select your wake-up sound</p>
          </div>
          <button onClick={onClose} aria-label="Close ringtones" className="h-8 w-8 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <Suspense fallback={<PickerFallback />}>
            <RingtonePicker selectedId={selectedId} onSelect={(uri, rt) => onSelect(uri, rt.name, rt.id)} />
          </Suspense>
        </div>
      </div>
    </div>,
    document.querySelector('[data-rise-editor-host]') ?? document.body,
  );
}
