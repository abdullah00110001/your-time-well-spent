import React, { useState, useEffect } from 'react';
import { useSealed } from './store';
import { ShieldAlert, Wind, Clock, Key, X, ArrowLeft } from 'lucide-react';

export function SealedAppModal() {
  const { sealedPeek, clearSealedPeek, apps, addPeekedToAllowed, open, now } = useSealed();
  const [secondsLeft, setSecondsLeft] = useState(120);

  useEffect(() => {
    if (!sealedPeek) return;
    const diff = Math.max(0, Math.ceil((sealedPeek.waitUntil - now) / 1000));
    setSecondsLeft(diff);
  }, [sealedPeek, now]);

  if (!sealedPeek) return null;

  const app = apps.find((a) => a.id === sealedPeek.appId) || {
    name: 'Sealed App',
    color: '#0B8BD0',
    category: 'Restricted',
  };

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeFormatted = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  const canUnlock = secondsLeft <= 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl border border-primary/30 bg-card/95 p-6 shadow-2xl backdrop-blur-xl relative overflow-hidden">
        <div className="absolute -top-20 -right-20 h-40 w-40 rounded-full bg-primary/20 blur-3xl pointer-events-none" />

        <button
          onClick={clearSealedPeek}
          className="absolute top-4 right-4 p-2 rounded-full text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-lg border border-border"
              style={{ backgroundColor: app.color + '25', borderColor: app.color }}
            >
              <ShieldAlert className="h-8 w-8 text-primary animate-pulse" />
            </div>
          </div>

          <h3 className="text-xl font-bold text-foreground mb-1">{app.name} is Sealed</h3>
          <p className="text-xs text-muted-foreground mb-6">
            Take 3 slow, deep breaths. Notice what impulse drove you to reach for this door.
          </p>

          <div className="w-full rounded-2xl border border-border/80 bg-background/50 p-4 mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Wind className="h-3.5 w-3.5 text-primary" /> Mindful Friction Gate
              </span>
              <span className="font-mono text-sm font-bold text-primary">{timeFormatted}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-1000 ease-linear rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, ((120 - secondsLeft) / 120) * 100))}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground/80">
              {canUnlock
                ? 'Friction window cleared. You may proceed if truly necessary.'
                : 'Pause and reflect before opening. The itch subsides in 2 minutes.'}
            </p>
          </div>

          <div className="w-full space-y-2.5">
            <button
              onClick={() => {
                if (canUnlock) {
                  addPeekedToAllowed();
                }
              }}
              disabled={!canUnlock}
              className={`w-full py-3 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                canUnlock
                  ? 'bg-primary text-primary-foreground shadow-lg hover:opacity-95'
                  : 'bg-muted text-muted-foreground opacity-60 cursor-not-allowed'
              }`}
            >
              <Clock className="h-4 w-4" />
              {canUnlock ? 'Open for 1 Minute Peek' : `Wait ${timeFormatted}`}
            </button>

            <button
              onClick={() => {
                clearSealedPeek();
                open('keyholder');
              }}
              className="w-full py-2.5 rounded-xl border border-border bg-card/60 hover:bg-muted text-xs font-semibold text-foreground flex items-center justify-center gap-2 transition-colors"
            >
              <Key className="h-3.5 w-3.5 text-primary" /> Request Keyholder Release
            </button>

            <button
              onClick={clearSealedPeek}
              className="w-full py-2 text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-1.5 pt-1"
            >
              <ArrowLeft className="h-3 w-3" /> Return to Safe Harbor
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
