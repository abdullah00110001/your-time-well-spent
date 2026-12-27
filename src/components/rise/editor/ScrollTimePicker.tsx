import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ─── Clock-dial Time Picker ──────────────────────────────────────────────────
// A round clock face. Tap/drag the hour, it auto-switches to minutes (5-min
// steps, drag snaps to 1 min while held). The knob is the Life OS mark —
// a ring with an upward arrow that always points outward along the hand.

const DIAL = 280;               // px, viewBox size
const R_NUM = 104;              // radius of the numbers
const CX = DIAL / 2;

export function ScrollTimePicker({ value, onSaveTime, onClose }: { value: string; onSaveTime: (t: string) => void; onClose: () => void }) {
  const [h24, m0] = value.split(':').map(Number);
  const [hour, setHour] = useState(h24 % 12 || 12);
  const [minute, setMinute] = useState(m0 || 0);
  const [ampm, setAmpm] = useState<'AM' | 'PM'>(h24 >= 12 ? 'PM' : 'AM');
  const [mode, setMode] = useState<'hour' | 'minute'>('hour');
  const svgRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const lastVal = useRef<number | null>(null);

  const angleFromEvent = (e: React.PointerEvent) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    let deg = (Math.atan2(y, x) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;
    return { deg, dist: Math.hypot(x, y) / (r.width / 2) };
  };

  const apply = (deg: number, fine: boolean) => {
    if (mode === 'hour') {
      const h = Math.round(deg / 30) % 12 || 12;
      if (h !== lastVal.current) { lastVal.current = h; setHour(h); navigator.vibrate?.(4); }
    } else {
      const step = fine ? 1 : 5;
      const mm = (Math.round(deg / (6 * step)) * step) % 60;
      if (mm !== lastVal.current) { lastVal.current = mm; setMinute(mm); navigator.vibrate?.(3); }
    }
  };

  const onDown = (e: React.PointerEvent) => {
    const point = angleFromEvent(e);
    if (!point) return;
    const { deg, dist } = point;
    if (dist < 0.22) return;                 // ignore taps on the centre
    dragging.current = true;
    lastVal.current = null;
    e.currentTarget.setPointerCapture(e.pointerId);
    apply(deg, false);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const point = angleFromEvent(e);
    if (point) apply(point.deg, mode === 'minute');
  };
  const onUp = () => {
    if (!dragging.current) return;
    dragging.current = false;
    if (mode === 'hour') setMode('minute');
  };

  const handleComplete = () => {
    let h = hour % 12;
    if (ampm === 'PM') h += 12;
    onSaveTime(`${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    onClose();
  };

  const selDeg = mode === 'hour' ? (hour % 12) * 30 : minute * 6;
  const rad = ((selDeg - 90) * Math.PI) / 180;
  const kx = CX + R_NUM * Math.cos(rad);
  const ky = CX + R_NUM * Math.sin(rad);
  const labels = mode === 'hour'
    ? Array.from({ length: 12 }, (_, i) => ({ v: i === 0 ? 12 : i, deg: i * 30, text: String(i === 0 ? 12 : i) }))
    : Array.from({ length: 12 }, (_, i) => ({ v: i * 5, deg: i * 30, text: String(i * 5).padStart(2, '0') }));
  const isSel = (v: number) => (mode === 'hour' ? v === hour : v === minute);

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-end justify-center bg-background/70 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="w-full max-w-md max-h-[100dvh] overflow-y-auto bg-card text-card-foreground border-t border-border rounded-t-3xl overflow-hidden shadow-2xl animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0px)' }}
      >
        <div className="flex justify-center pt-3 pb-1"><div className="bg-muted w-10 h-1 rounded-full" /></div>

        {/* Live preview — tap hour / minute to switch dial mode */}
        <div className="flex items-end justify-center gap-1 pt-2">
          <button onClick={() => setMode('hour')} className={cn('text-5xl font-black tabular-nums rounded-xl px-2 transition-colors', mode === 'hour' ? 'text-primary bg-primary/10' : 'text-foreground')}>
            {String(hour).padStart(2, '0')}
          </button>
          <span className="text-5xl font-black text-muted-foreground pb-0.5">:</span>
          <button onClick={() => setMode('minute')} className={cn('text-5xl font-black tabular-nums rounded-xl px-2 transition-colors', mode === 'minute' ? 'text-primary bg-primary/10' : 'text-foreground')}>
            {String(minute).padStart(2, '0')}
          </button>
          <div className="ml-2 flex flex-col gap-1 pb-1">
            {(['AM', 'PM'] as const).map((p) => (
              <button key={p} onClick={() => setAmpm(p)} className={cn('h-7 w-12 rounded-full text-xs font-bold transition-all', ampm === p ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
                {p}
              </button>
            ))}
          </div>
        </div>
        <p className="text-center text-xs text-muted-foreground mt-1">
          {mode === 'hour' ? 'Hour' : 'Minute'}
        </p>

        <div className="flex justify-center py-3">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${DIAL} ${DIAL}`}
            className="w-[min(78vw,300px)] h-auto touch-none select-none"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={() => { dragging.current = false; }}
          >
            <defs>
              <linearGradient id="rise-dial-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.55" />
                <stop offset="100%" stopColor="hsl(var(--primary))" />
              </linearGradient>
            </defs>
            {/* face */}
            <circle cx={CX} cy={CX} r={CX - 4} className="fill-muted/50" />
            <circle cx={CX} cy={CX} r={CX - 4} fill="none" stroke="url(#rise-dial-grad)" strokeWidth="3" opacity="0.5" />
            {/* minute ticks */}
            {Array.from({ length: 60 }, (_, i) => {
              const a = ((i * 6 - 90) * Math.PI) / 180;
              const r1 = CX - 12, r2 = i % 5 === 0 ? CX - 20 : CX - 15;
              return <line key={i} x1={CX + r1 * Math.cos(a)} y1={CX + r1 * Math.sin(a)} x2={CX + r2 * Math.cos(a)} y2={CX + r2 * Math.sin(a)} className="stroke-muted-foreground" strokeOpacity={i % 5 === 0 ? 0.5 : 0.2} strokeWidth="1.5" strokeLinecap="round" />;
            })}
            {/* hand */}
            <line x1={CX} y1={CX} x2={kx} y2={ky} stroke="url(#rise-dial-grad)" strokeWidth="3" strokeLinecap="round" />
            <circle cx={CX} cy={CX} r="5" className="fill-primary" />
            {/* numbers */}
            {labels.map((l) => {
              const a = ((l.deg - 90) * Math.PI) / 180;
              const x = CX + R_NUM * Math.cos(a), y = CX + R_NUM * Math.sin(a);
              return (
                <text key={l.text} x={x} y={y} textAnchor="middle" dominantBaseline="central"
                  className={cn('text-[17px] font-bold pointer-events-none transition-colors', isSel(l.v) ? 'fill-primary-foreground' : 'fill-foreground')}>
                  {l.text}
                </text>
              );
            })}
            {/* knob — the Life OS mark, arrow pointing outward along the hand */}
            <g transform={`translate(${kx} ${ky}) rotate(${selDeg})`} className="pointer-events-none" style={{ transition: dragging.current ? 'none' : 'transform 160ms ease-out' }}>
              <circle r="22" className="fill-primary" />
              <circle r="22" fill="none" className="stroke-primary-foreground" strokeOpacity="0.35" strokeWidth="2" />
              {!labels.some((l) => isSel(l.v)) ? (
                <g className="stroke-primary-foreground" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none">
                  <path d="M-7 -1 L0 -8 L7 -1" /><path d="M0 -8 L0 7" /><path d="M0 7 L5 7" />
                </g>
              ) : null}
            </g>
            {/* re-draw selected number on top of knob when it sits on a label */}
            {labels.filter((l) => isSel(l.v)).map((l) => (
              <text key={'s' + l.text} x={kx} y={ky} textAnchor="middle" dominantBaseline="central" className="text-[17px] font-black fill-primary-foreground pointer-events-none">{l.text}</text>
            ))}
          </svg>
        </div>

        <div className="px-4 pb-4 pt-1 flex gap-2">
          <Button variant="ghost" onClick={onClose} className="flex-1 h-12 rounded-2xl font-semibold">Cancel</Button>
          <Button onClick={handleComplete} className="flex-1 h-12 rounded-2xl font-bold">Set Time</Button>
        </div>
      </div>
    </div>,
    document.querySelector('[data-rise-editor-host]') ?? document.body,
  );
}
