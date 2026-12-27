import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, X, Check, Minus, Plus } from 'lucide-react';

interface AnalogClockPickerProps {
  isOpen: boolean;
  initialHours?: number; // 0-23
  initialMinutes?: number; // 0-59
  title?: string;
  onConfirm: (hours24: number, minutes: number) => void;
  onClose: () => void;
}

export const AnalogClockPicker: React.FC<AnalogClockPickerProps> = ({
  isOpen,
  initialHours = 9,
  initialMinutes = 30,
  title = 'Select Time',
  onConfirm,
  onClose,
}) => {
  const [stage, setStage] = useState<'hour' | 'minute'>('hour');
  const [isPM, setIsPM] = useState<boolean>(initialHours >= 12);
  const [selectedHour12, setSelectedHour12] = useState<number>(() => {
    const h = initialHours % 12;
    return h === 0 ? 12 : h;
  });
  const [selectedMinute, setSelectedMinute] = useState<number>(initialMinutes);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dialRef = useRef<HTMLDivElement>(null);

  // Sync state whenever the picker opens or initial props change
  useEffect(() => {
    if (isOpen) {
      setStage('hour');
      setIsPM(initialHours >= 12);
      const h = initialHours % 12;
      setSelectedHour12(h === 0 ? 12 : h);
      setSelectedMinute(initialMinutes);
    }
  }, [isOpen, initialHours, initialMinutes]);

  const hoursList = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const minutesList = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  const hourAngle = useMemo(() => {
    const idx = hoursList.indexOf(selectedHour12);
    return idx * 30;
  }, [selectedHour12]);

  const minuteAngle = useMemo(() => {
    return selectedMinute * 6;
  }, [selectedMinute]);

  const updateFromPointer = useCallback((clientX: number, clientY: number) => {
    if (!dialRef.current) return;
    const rect = dialRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = clientX - centerX;
    const dy = clientY - centerY;

    let deg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (deg < 0) deg += 360;

    if (stage === 'hour') {
      const rawH = Math.round(deg / 30) % 12;
      const h = rawH === 0 ? 12 : rawH;
      setSelectedHour12(h);
    } else {
      const m = Math.round(deg / 6) % 60;
      setSelectedMinute(m);
    }
  }, [stage]);

  const handlePointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
      } catch {}
      if (stage === 'hour') {
        setStage('minute');
      }
    }
  };

  const handleSave = () => {
    let h24 = selectedHour12 % 12;
    if (isPM) h24 += 12;
    onConfirm(h24, selectedMinute);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 15 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl text-foreground"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              <span className="font-semibold text-sm tracking-wide">{title}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 -mr-2 rounded-full hover:bg-muted text-muted-foreground transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* AM / PM Toggle Side-by-Side on Top */}
          <div className="flex items-center justify-center mt-4">
            <div className="grid grid-cols-2 p-1 rounded-2xl border border-border bg-muted/40 w-44 shadow-inner">
              <button
                type="button"
                onClick={() => setIsPM(false)}
                className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                  !isPM
                    ? 'bg-primary text-primary-foreground shadow-md'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                AM
              </button>
              <button
                type="button"
                onClick={() => setIsPM(true)}
                className={`py-1.5 rounded-xl text-xs font-bold transition-all ${
                  isPM
                    ? 'bg-primary text-primary-foreground shadow-md'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                PM
              </button>
            </div>
          </div>

          {/* Time Display with 1-Minute Fine Stepper */}
          <div className="flex items-center justify-center gap-2 my-4">
            {/* Hour Block */}
            <button
              type="button"
              onClick={() => setStage('hour')}
              className={`font-mono text-4xl font-extrabold px-3 py-1.5 rounded-2xl transition-all ${
                stage === 'hour'
                  ? 'bg-primary/20 text-primary border border-primary/40 shadow-inner'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {String(selectedHour12).padStart(2, '0')}
            </button>

            <span className="font-mono text-3xl font-extrabold text-muted-foreground animate-pulse">:</span>

            {/* Minute Block with Stepper */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedMinute((m) => (m - 1 + 60) % 60)}
                className="w-7 h-7 rounded-lg bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center text-xs font-bold transition-colors"
                title="Minus 1 minute"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setStage('minute')}
                className={`font-mono text-4xl font-extrabold px-3 py-1.5 rounded-2xl transition-all ${
                  stage === 'minute'
                    ? 'bg-primary/20 text-primary border border-primary/40 shadow-inner'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {String(selectedMinute).padStart(2, '0')}
              </button>
              <button
                type="button"
                onClick={() => setSelectedMinute((m) => (m + 1) % 60)}
                className="w-7 h-7 rounded-lg bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center text-xs font-bold transition-colors"
                title="Plus 1 minute"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Fine-Tuning Chips */}
          <div className="flex items-center justify-center gap-1.5 mb-3">
            {[1, 5, 10, 15].map((step) => (
              <button
                key={step}
                type="button"
                onClick={() => setSelectedMinute((m) => (m + step) % 60)}
                className="px-2 py-0.5 rounded-lg border border-border bg-muted/30 hover:bg-muted text-[10px] font-mono text-muted-foreground hover:text-foreground transition-all"
              >
                +{step}m
              </button>
            ))}
          </div>

          {/* Analog Clock Dial with Drag Support */}
          <div
            ref={dialRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative mx-auto my-2 w-64 h-64 rounded-full border border-border/80 bg-muted/20 flex items-center justify-center shadow-inner select-none cursor-pointer touch-none"
          >
            {/* 60 Minute Tick Marks for complete fine minute selection */}
            {stage === 'minute' &&
              Array.from({ length: 60 }).map((_, i) => {
                const angle = (i * 6 - 90) * (Math.PI / 180);
                const isMajor = i % 5 === 0;
                const r = 112;
                const x = Math.round(r * Math.cos(angle));
                const y = Math.round(r * Math.sin(angle));
                return (
                  <div
                    key={`tick-${i}`}
                    className={`absolute rounded-full pointer-events-none ${
                      isMajor ? 'w-1.5 h-1.5 bg-primary/40' : 'w-0.5 h-0.5 bg-muted-foreground/30'
                    }`}
                    style={{
                      transform: `translate(${x}px, ${y}px)`,
                    }}
                  />
                );
              })}

            {/* Center Pivot */}
            <div className="absolute w-3.5 h-3.5 rounded-full bg-primary z-20 shadow-md border border-background pointer-events-none" />

            {/* Smooth Clock Hand */}
            <div
              className={`absolute top-1/2 left-1/2 w-1 bg-primary origin-bottom rounded-full z-10 pointer-events-none ${
                isDragging ? '' : 'transition-transform duration-200'
              }`}
              style={{
                height: stage === 'hour' ? '70px' : '92px',
                transform: `translate(-50%, -100%) rotate(${stage === 'hour' ? hourAngle : minuteAngle}deg)`,
              }}
            >
              <div className="w-4 h-4 rounded-full bg-primary -top-2 -left-1.5 absolute shadow-lg ring-2 ring-primary/30" />
            </div>

            {/* Numbers around the clock */}
            {stage === 'hour'
              ? hoursList.map((h, i) => {
                  const angle = (i * 30 - 90) * (Math.PI / 180);
                  const radius = 92;
                  const x = Math.round(radius * Math.cos(angle));
                  const y = Math.round(radius * Math.sin(angle));
                  const isSelected = selectedHour12 === h;

                  return (
                    <div
                      key={h}
                      className={`absolute w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold pointer-events-none ${
                        isSelected
                          ? 'bg-primary text-primary-foreground font-bold shadow-lg scale-110 z-15'
                          : 'text-foreground/90'
                      }`}
                      style={{
                        transform: `translate(${x}px, ${y}px)`,
                      }}
                    >
                      {h}
                    </div>
                  );
                })
              : minutesList.map((m, i) => {
                  const angle = (i * 30 - 90) * (Math.PI / 180);
                  const radius = 92;
                  const x = Math.round(radius * Math.cos(angle));
                  const y = Math.round(radius * Math.sin(angle));
                  const isSelected = selectedMinute === m;

                  return (
                    <div
                      key={m}
                      className={`absolute w-9 h-9 rounded-full flex items-center justify-center text-xs font-mono font-semibold pointer-events-none ${
                        isSelected
                          ? 'bg-primary text-primary-foreground font-bold shadow-lg scale-110 z-15'
                          : 'text-foreground/90'
                      }`}
                      style={{
                        transform: `translate(${x}px, ${y}px)`,
                      }}
                    >
                      {String(m).padStart(2, '0')}
                    </div>
                  );
                })}
          </div>

          {/* Stage Prompt */}
          <div className="text-center text-xs text-muted-foreground my-2">
            {stage === 'hour'
              ? 'Drag or tap to pick hour (1-12)'
              : 'Drag smoothly for any minute (0-59), or use +/-'}
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-border bg-card text-muted-foreground font-semibold hover:bg-muted active:scale-[0.98] transition-all"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="min-h-[48px] rounded-xl bg-primary text-primary-foreground font-bold hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 shadow-md"
            >
              <Check className="w-4 h-4" /> OK
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
