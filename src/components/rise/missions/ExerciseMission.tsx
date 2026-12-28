import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Dumbbell, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  onExerciseComplete,
  onExerciseCount,
  onExerciseFormError,
  onExercisePoseReady,
  startExercise,
  stopExercise,
  type ExerciseType,
} from '@/lib/capacitor/exerciseDetectorBridge';
import { recordExerciseDay } from '@/lib/rise/exerciseStreak';

const FORM_HINTS: Record<string, { en: string; bn: string }> = {
  hip_sag: { en: 'Keep your back straight', bn: 'পিঠ ও কোমর সোজা রাখুন' },
  lean_forward: { en: 'Keep your chest up', bn: 'বুক উঁচু রেখে বসুন' },
  too_fast: { en: 'Slow down for a full rep', bn: 'একটু ধীরে সম্পূর্ণ রেপ করুন' },
  pose_lost: { en: 'Step back so full body is visible', bn: 'পুরো শরীর দেখা যায় এমন দূরত্বে যান' },
};

const LABELS: Record<ExerciseType, { en: string; bn: string }> = {
  pushup: { en: 'Push-ups', bn: 'পুশ-আপ' },
  squat: { en: 'Squats', bn: 'স্কোয়াট' },
  jumpingjack: { en: 'Jumping Jacks', bn: 'জাম্পিং জ্যাক' },
};

export interface ExerciseMissionProps {
  type: ExerciseType;
  target: number;
  onComplete: (result?: { count: number; durationMs: number; skipped?: boolean }) => void;
  /** True when launched from Challenges instead of an alarm */
  standalone?: boolean;
}

export function ExerciseMission({ type, target, onComplete, standalone = false }: ExerciseMissionProps) {
  const { language } = useLanguage();
  const bn = language === 'bn';

  const [count, setCount] = useState(0);
  const [pulse, setPulse] = useState(false);
  const [poseReady, setPoseReady] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    let active = true;
    const unsubs: Array<() => void> = [];

    const setup = async () => {
      unsubs.push(await onExercisePoseReady(() => {
        if (active) setPoseReady(true);
      }));

      unsubs.push(await onExerciseCount((n) => {
        if (!active) return;
        setCount(n);
        setPulse(true);
        if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = window.setTimeout(() => setPulse(false), 260);
        try { navigator.vibrate?.(35); } catch { /* noop */ }
      }));

      unsubs.push(await onExerciseFormError((err, msg) => {
        if (!active) return;
        if (err === 'MODEL_MISSING' || err === 'CAMERA_FAILED' || err === 'INIT_FAILED' || err === 'DETECTOR_ERROR') {
          setErrorCode(err);
          setErrorText(msg || err);
          return;
        }
        const hint = FORM_HINTS[err];
        setFormHint(hint ? (bn ? hint.bn : hint.en) : err);
        if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => setFormHint(null), 1500);
      }));

      unsubs.push(await onExerciseComplete((data) => {
        if (!active || doneRef.current) return;
        doneRef.current = true;
        recordExerciseDay({
          status: 'completed',
          type,
          count: data.count,
          durationMs: data.durationMs,
        });
        onComplete({ count: data.count, durationMs: data.durationMs, skipped: false });
      }));

      const res = await startExercise(type, target);
      if (!active) return;
      if (!res.ok) {
        setErrorCode(res.code);
        setErrorText(res.message);
      }
    };

    void setup();

    return () => {
      active = false;
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
      unsubs.forEach((fn) => fn());
      void stopExercise();
    };
  }, [type, target, bn, onComplete]);

  const handleSkip = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    void stopExercise();
    recordExerciseDay({ status: 'partial', type, count, durationMs: 0 });
    onComplete({ count, durationMs: 0, skipped: true });
  };

  const pct = Math.min(100, Math.round((count / Math.max(1, target)) * 100));
  const title = bn ? LABELS[type].bn : LABELS[type].en;

  return (
    <div className="flex h-full flex-col justify-between bg-background px-4 pb-5 pt-3 text-foreground select-none">
      {/* Top compact HUD above native camera + skeleton card */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/80 px-4 py-2.5 shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/30 bg-primary/15 text-primary">
            <Dumbbell className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold leading-tight">{title}</h2>
            <p className="truncate text-[11px] text-muted-foreground">
              {!poseReady && !errorCode
                ? (bn ? 'ক্যামেরা চালু হচ্ছে…' : 'Starting camera…')
                : standalone
                  ? (bn ? 'AI চ্যালেঞ্জ চলছে' : 'AI challenge live')
                  : (bn ? 'রেপ শেষ হলে অ্যালার্ম বন্ধ হবে' : 'Finish reps to dismiss alarm')}
            </p>
          </div>
        </div>

        <div
          className={`flex shrink-0 items-baseline gap-1 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 transition-transform duration-200 ${
            pulse ? 'scale-110' : 'scale-100'
          }`}
        >
          <span className="text-2xl font-black tabular-nums leading-none text-primary">{count}</span>
          <span className="text-xs font-semibold text-muted-foreground">/ {target}</span>
        </div>
      </div>

      {/* Progress strip */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Center area reserved for the native CameraX PreviewView + glowing PoseOverlayView */}
      <div className="flex min-h-[260px] flex-1 items-center justify-center py-3">
        {errorCode ? (
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/30 bg-card/95 p-5 text-center shadow-lg">
            <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-amber-400" />
            <p className="text-sm font-semibold">
              {errorCode === 'CAMERA_DENIED'
                ? (bn ? 'ক্যামেরা অনুমতি দেওয়া হয়নি।' : 'Camera permission was denied.')
                : errorCode === 'MODEL_MISSING'
                  ? (bn ? 'AI মডেল ফাইলটি (pose_landmarker_lite.task) পাওয়া যায়নি।' : 'AI model file (pose_landmarker_lite.task) is missing.')
                  : (bn ? 'ক্যামেরা চালু করা যায়নি।' : 'Could not start camera detection.')}
            </p>
            {errorText && <p className="mt-1 text-xs text-muted-foreground">{errorText}</p>}
            <Button className="mt-4 w-full" onClick={handleSkip}>
              {bn ? 'আজকের জন্য বাদ দিন' : 'Skip this exercise today'}
            </Button>
          </div>
        ) : null}
      </div>

      {/* Bottom HUD below native camera + skeleton card */}
      <div className="flex flex-col items-center gap-2">
        <div className="flex min-h-[30px] items-center justify-center">
          {formHint ? (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3.5 py-1 text-xs font-semibold text-amber-400">
              {formHint}
            </span>
          ) : poseReady && !errorCode ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-medium text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" /> {bn ? 'AI ট্র্যাকিং সক্রিয়' : 'AI tracking active'}
            </span>
          ) : !errorCode ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3.5 py-1 text-xs text-muted-foreground">
              <Camera className="h-3.5 w-3.5" /> {bn ? 'পুরো শরীর ফ্রেমে রাখুন' : 'Keep full body in frame'}
            </span>
          ) : null}
        </div>

        {!errorCode && (
          <Button variant="outline" className="w-full max-w-sm rounded-full text-xs" onClick={handleSkip}>
            {standalone ? (bn ? 'বন্ধ করুন' : 'Stop challenge') : (bn ? 'আজকের জন্য বাদ দিন' : 'Skip this exercise today')}
          </Button>
        )}
      </div>
    </div>
  );
}
