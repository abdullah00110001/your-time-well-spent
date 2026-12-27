import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, Clock, Flame, Shield, Play, Calendar } from 'lucide-react';
import { useSealed, pledgeUnlocked } from './store';
import { copy } from './copy';
import { DURATION_PRESETS, STRENGTHS, pointsEarned } from './points';
import { AnalogClockPicker } from './AnalogClockPicker';
import type { Strength } from './types';

export const SetupSheet: React.FC = () => {
  const { draft, setDraft, startSession, state, back } = useSealed();

  const [durationMin, setDurationMin] = useState<number>(draft.durationMin || 30);
  const [strength, setStrength] = useState<Strength>(draft.strength || 'open');
  const [clockTarget, setClockTarget] = useState<'start' | 'end' | null>(null);

  const pledgeOk = pledgeUnlocked(state.stats.keepScore);

  const now = new Date();
  const [startHours, setStartHours] = useState(now.getHours());
  const [startMinutes, setStartMinutes] = useState(now.getMinutes());

  const endTimestamp = new Date(Date.now() + durationMin * 60000);
  const endHours = endTimestamp.getHours();
  const endMinutes = endTimestamp.getMinutes();

  const formatTime12 = (h: number, m: number) => {
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${String(h12).padStart(2, '0')} : ${String(m).padStart(2, '0')} ${ampm}`;
  };

  const handleStartClockConfirm = (h: number, m: number) => {
    setStartHours(h);
    setStartMinutes(m);
  };

  const handleEndClockConfirm = (h: number, m: number) => {
    const curStartM = startHours * 60 + startMinutes;
    let targetEndM = h * 60 + m;
    if (targetEndM <= curStartM) targetEndM += 24 * 60; // Next day
    const diff = Math.max(5, Math.min(24 * 60, targetEndM - curStartM));
    setDurationMin(diff);
  };

  const handleStart = () => {
    setDraft((prev) => ({
      ...prev,
      durationMin,
      strength,
    }));
    startSession({
      ...draft,
      durationMin,
      strength,
    });
  };

  const pts = pointsEarned(durationMin, strength);

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/80 backdrop-blur-sm sm:items-center sm:justify-center p-0 sm:p-4">
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-border bg-card p-6 shadow-2xl flex flex-col max-h-[92vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Begin Sealed Hours</h2>
          </div>
          <button
            onClick={back}
            className="p-2 -mr-2 rounded-full hover:bg-muted text-muted-foreground transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1.1 Start & End Time Selectors with Analog Clock trigger */}
        <div className="grid grid-cols-2 gap-3 my-4">
          <div className="rounded-2xl border border-border bg-muted/20 p-3.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground block mb-1">
              Start Time
            </span>
            <button
              type="button"
              onClick={() => setClockTarget('start')}
              className="w-full min-h-[48px] px-2 py-1.5 rounded-xl bg-card border border-border text-foreground font-mono text-base font-extrabold flex items-center justify-between hover:border-primary/50 transition-colors"
            >
              <span>{formatTime12(startHours, startMinutes)}</span>
              <Clock className="w-4 h-4 text-primary shrink-0" />
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-muted/20 p-3.5">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground block mb-1">
              End Time
            </span>
            <button
              type="button"
              onClick={() => setClockTarget('end')}
              className="w-full min-h-[48px] px-2 py-1.5 rounded-xl bg-card border border-border text-foreground font-mono text-base font-extrabold flex items-center justify-between hover:border-primary/50 transition-colors"
            >
              <span>{formatTime12(endHours, endMinutes)}</span>
              <Clock className="w-4 h-4 text-primary shrink-0" />
            </button>
          </div>
        </div>

        {/* 1.2 Quick Presses (Responsive, equal spacing, min 48dp target) */}
        <div className="mb-4">
          <label className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-2 block">
            Quick Duration Presets
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {DURATION_PRESETS.map((p) => {
              const selected = durationMin === p.min;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setDurationMin(p.min)}
                  className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl border text-center transition-all px-1 py-1 active:scale-[0.98] ${
                    selected
                      ? 'border-primary bg-primary/15 text-primary font-bold shadow-sm'
                      : 'border-border bg-muted/30 text-foreground hover:bg-muted/60'
                  }`}
                >
                  <span className="text-xs font-semibold leading-tight">{p.label}</span>
                  <span className="text-[10px] font-mono opacity-70">{p.min >= 60 ? `${p.min / 60}h` : `${p.min}m`}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Seal Strength Selection */}
        <div className="mb-4">
          <label className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground mb-2 block">
            Seal Strength
          </label>
          <div className="grid grid-cols-3 gap-2">
            {STRENGTHS.map((s) => {
              const selected = strength === s.id;
              const disabled = s.id === 'pledge' && !pledgeOk;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => setStrength(s.id)}
                  className={`min-h-[52px] p-2.5 rounded-xl border text-left transition-all flex flex-col justify-center ${
                    disabled
                      ? 'opacity-40 border-border bg-muted/10'
                      : selected
                      ? 'border-primary bg-primary/15 text-primary shadow-sm'
                      : 'border-border bg-muted/30 text-foreground hover:bg-muted/60'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-xs capitalize">
                    <Shield className="w-3.5 h-3.5" />
                    {s.name}
                  </div>
                  <span className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">{s.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer info & Start Button */}
        <div className="pt-3 border-t border-border mt-auto flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider block">Potential</span>
            <span className="text-sm font-mono font-bold text-primary">+{pts} pts</span>
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="min-h-[48px] px-6 rounded-2xl bg-primary text-primary-foreground font-bold hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Seal ({durationMin >= 60 ? `${Math.floor(durationMin / 60)}h ${durationMin % 60}m` : `${durationMin}m`})
          </button>
        </div>

        {/* Analog Clock Picker Modal */}
        <AnalogClockPicker
          isOpen={clockTarget !== null}
          initialHours={clockTarget === 'start' ? startHours : endHours}
          initialMinutes={clockTarget === 'start' ? startMinutes : endMinutes}
          title={clockTarget === 'start' ? 'Set Start Time' : 'Set End Time'}
          onConfirm={(h, m) => {
            if (clockTarget === 'start') handleStartClockConfirm(h, m);
            else handleEndClockConfirm(h, m);
          }}
          onClose={() => setClockTarget(null)}
        />
      </motion.div>
    </div>
  );
};
