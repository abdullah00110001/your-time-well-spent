import React, { useState } from 'react';
import { useSealed } from './store';
import { Wrench, FastForward, AlertOctagon, RotateCcw } from 'lucide-react';

export function DemoPanel() {
  const { speed, setSpeed, skipToLastTenSeconds, tamper, resetAll, state } = useSealed();
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-20 right-4 z-50">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="grid h-10 w-10 place-items-center rounded-full bg-primary/20 text-primary border border-primary/30 backdrop-blur-md shadow-lg"
        aria-label="Demo controls"
      >
        <Wrench className="h-4 w-4" />
      </button>

      {open && (
        <div className="absolute bottom-12 right-0 w-64 rounded-2xl border border-border bg-card/95 p-3 shadow-2xl backdrop-blur-xl text-xs space-y-2 animate-in fade-in zoom-in-95">
          <p className="font-bold text-foreground text-[11px] uppercase tracking-wider">Dev / Demo Sandbox</p>

          <div>
            <p className="text-[10px] text-muted-foreground mb-1">Virtual Speed</p>
            <div className="grid grid-cols-3 gap-1">
              {[1, 60, 600].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s as 1 | 60 | 600)}
                  className={`py-1 rounded font-mono text-[11px] border ${
                    speed === s ? 'border-primary bg-primary/20 text-primary font-bold' : 'border-border'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          {state.active && (
            <div className="space-y-1 pt-1 border-t border-border">
              <button
                type="button"
                onClick={skipToLastTenSeconds}
                className="w-full py-1.5 rounded bg-muted/60 text-foreground font-bold flex items-center justify-center gap-1"
              >
                <FastForward className="h-3 w-3" /> Skip to end (10s)
              </button>
              <button
                type="button"
                onClick={() => tamper('force_stop')}
                className="w-full py-1.5 rounded bg-destructive/10 text-destructive font-bold flex items-center justify-center gap-1"
              >
                <AlertOctagon className="h-3 w-3" /> Simulate Tamper
              </button>
            </div>
          )}

          <div className="pt-1 border-t border-border">
            <button
              type="button"
              onClick={resetAll}
              className="w-full py-1 rounded text-muted-foreground hover:text-foreground flex items-center justify-center gap-1"
            >
              <RotateCcw className="h-3 w-3" /> Reset all data
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
