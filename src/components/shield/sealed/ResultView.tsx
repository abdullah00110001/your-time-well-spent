import React, { useEffect, useState } from 'react';
import { Screen } from './ui';
import { useSealed } from './store';
import { Award, Flame, CheckCircle2, XCircle, Clock, Zap } from 'lucide-react';
import { motion } from 'framer-motion';

export function ResultView() {
  const { state, back } = useSealed();
  const session = state.sessions[0];
  const [confettiActive, setConfettiActive] = useState(false);

  const isKept = session?.status === 'kept';

  useEffect(() => {
    if (isKept) {
      setConfettiActive(true);
      const timer = setTimeout(() => setConfettiActive(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isKept]);

  if (!session) return null;

  const currentStreak = state.stats.streakDays;
  const totalSavedHours = (state.stats.savedMinutes / 60).toFixed(1);
  const sessionSavedHours = (session.durationMin / 60).toFixed(1);

  return (
    <Screen title={isKept ? 'Seal Completed!' : 'Seal Ended'} onBack={back}>
      <div className="relative space-y-5 max-w-md mx-auto">
        {/* Simple celebratory particle animation */}
        {confettiActive && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden flex justify-center z-10">
            {Array.from({ length: 24 }).map((_, i) => (
              <motion.div
                key={i}
                initial={{ y: -20, x: (i - 12) * 15, opacity: 1, rotate: 0 }}
                animate={{ y: 280, opacity: 0, rotate: 360 }}
                transition={{ duration: 2.2, ease: 'easeOut', delay: (i % 6) * 0.1 }}
                className="w-2.5 h-2.5 rounded-sm"
                style={{
                  backgroundColor: ['#FFD166', '#FF8C42', '#06D6A0', '#118AB2', '#EF476F'][i % 5],
                }}
              />
            ))}
          </div>
        )}

        {/* Hero Card */}
        <div className="rounded-3xl border border-border bg-card p-6 text-center space-y-3 shadow-md">
          <div
            className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
              isKept ? 'bg-primary/20 text-primary' : 'bg-destructive/15 text-destructive'
            }`}
          >
            {isKept ? <CheckCircle2 className="w-10 h-10" /> : <XCircle className="w-10 h-10" />}
          </div>

          <div>
            <h2 className="text-2xl font-extrabold text-foreground">
              {isKept ? 'Congratulations! 🎉' : 'Session Ended Early'}
            </h2>
            <p className="text-xs text-muted-foreground mt-1">
              {isKept
                ? 'You protected your attention without breaking the seal.'
                : 'Stay resilient. Each attempt builds mental fortitude.'}
            </p>
          </div>

          {/* 1.5 Statistics Grid */}
          <div className="grid grid-cols-3 gap-2.5 pt-3">
            <div className="rounded-2xl border border-border bg-muted/20 p-3">
              <div className="flex items-center justify-center gap-1 text-primary text-[10px] font-mono uppercase mb-1">
                <Flame className="w-3.5 h-3.5" /> Streak
              </div>
              <p className="font-mono text-xl font-extrabold text-foreground">{currentStreak}d</p>
            </div>

            <div className="rounded-2xl border border-border bg-muted/20 p-3">
              <div className="flex items-center justify-center gap-1 text-primary text-[10px] font-mono uppercase mb-1">
                <Clock className="w-3.5 h-3.5" /> Session
              </div>
              <p className="font-mono text-xl font-extrabold text-foreground">{sessionSavedHours}h</p>
            </div>

            <div className="rounded-2xl border border-border bg-muted/20 p-3">
              <div className="flex items-center justify-center gap-1 text-primary text-[10px] font-mono uppercase mb-1">
                <Zap className="w-3.5 h-3.5" /> Total Saved
              </div>
              <p className="font-mono text-xl font-extrabold text-foreground">{totalSavedHours}h</p>
            </div>
          </div>
        </div>

        {/* Done Button */}
        <button
          type="button"
          onClick={back}
          className="w-full min-h-[48px] rounded-2xl bg-primary text-primary-foreground font-bold hover:brightness-110 active:scale-[0.98] transition-all shadow-md flex items-center justify-center"
        >
          Done
        </button>
      </div>
    </Screen>
  );
}
