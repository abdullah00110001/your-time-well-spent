import React, { useState } from 'react';
import { Screen } from './ui';
import { useSealed } from './store';
import { fmtCountdown, fmtClock } from './points';
import { ShieldCheck, Lock, AlertTriangle, XCircle, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export function SessionView() {
  const { state, now, back, apps, endSession } = useSealed();
  const [showEndConfirm, setShowEndConfirm] = useState(false);

  const active = state.active;
  if (!active) return null;

  const left = Math.max(0, active.endsAt - now);
  const allowedApps = apps.filter((a) => active.allowedAppIds.includes(a.id));

  const handleConfirmEnd = () => {
    setShowEndConfirm(false);
    endSession('left_open');
  };

  return (
    <Screen title="Sealed Hours Active" subtitle={`Ends at ${fmtClock(active.endsAt)}`} onBack={back}>
      <div className="space-y-6 max-w-md mx-auto">
        {/* Countdown Timer Display */}
        <div className="rounded-3xl border border-primary/40 bg-primary/10 p-8 text-center relative overflow-hidden shadow-lg">
          <div className="flex items-center justify-center gap-2 mb-2 text-primary">
            <Lock className="w-4 h-4" />
            <span className="text-xs font-mono uppercase tracking-widest font-bold">Focus Shield Engaged</span>
          </div>

          <div className="font-mono text-5xl sm:text-6xl font-extrabold tracking-tight tabular-nums text-foreground my-2">
            {fmtCountdown(left)}
          </div>
          <p className="text-xs text-muted-foreground">Remaining time in sealed session</p>
        </div>

        {/* 1.3 Shows ONLY Allowed Apps */}
        <div className="rounded-3xl border border-border bg-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-sm text-foreground">Allowed Apps</h3>
            </div>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground font-semibold">
              {allowedApps.length} Accessible
            </span>
          </div>

          {allowedApps.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground font-mono">
              Pure Sanctuary: No apps are allowed during this seal.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {allowedApps.map((app) => (
                <div
                  key={app.id}
                  className="p-3 rounded-2xl border border-border bg-muted/20 flex items-center gap-3"
                >
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs text-white shadow-sm"
                    style={{ backgroundColor: app.color || '#F59E0B' }}
                  >
                    {app.name.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-foreground truncate">{app.name}</p>
                    <span className="text-[10px] text-muted-foreground">Allowed</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 1.4 End Seal Button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setShowEndConfirm(true)}
            className="w-full min-h-[48px] rounded-2xl border border-destructive/40 bg-destructive/10 text-destructive font-bold hover:bg-destructive/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
          >
            <XCircle className="w-4 h-4" /> End Seal Early
          </button>
        </div>

        {/* 1.4 Redesigned Confirmation Dialog */}
        <AnimatePresence>
          {showEndConfirm && (
            <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-background/85 backdrop-blur-md">
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full max-w-sm rounded-3xl border border-destructive/40 bg-card p-6 shadow-2xl text-center space-y-4"
              >
                <div className="w-14 h-14 rounded-2xl bg-destructive/15 text-destructive flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-7 h-7" />
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-lg font-bold text-foreground">Break This Seal?</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Ending early will reset your daily streak and you will forfeit the focus points for this session.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEndConfirm(false)}
                    className="min-h-[48px] rounded-xl border border-border bg-card text-foreground font-semibold hover:bg-muted transition-colors"
                  >
                    Keep Sealing
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmEnd}
                    className="min-h-[48px] rounded-xl bg-destructive text-destructive-foreground font-bold hover:brightness-110 transition-colors shadow-md"
                  >
                    Yes, End Now
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </Screen>
  );
}
