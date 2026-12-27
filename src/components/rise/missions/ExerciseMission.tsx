import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Dumbbell } from 'lucide-react';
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
  const [poseReady, setPoseReady] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);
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
        try { navigator.vibrate?.(35); } catch { /* noop */ }
      }));

      unsubs.push(await onExerciseFormError((err, msg) => {
        if (!active) return;
        if (err === 'MODEL_MISSING' || err === 'CAMERA_FAILED' || err === 'INIT_FAILED') {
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
    <div className="flex h-full flex-col items-center justify-between bg-background/70 p-6 text-foreground backdrop-blur-[2px] select-none">
      <div className="flex flex-col items-center pt-8 text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary">
          <Dumbbell className="h-7 w-7" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {!poseReady && !errorCode
            ? (bn ? 'ক্যামেরা চালু হচ্ছে — পুরো শরীর ফ্রেমে রাখুন…' : 'Starting camera — keep your full body in frame…')
            : standalone
              ? (bn ? 'চ্যালেঞ্জ চলছে (AI কাউন্টিং)' : 'Standalone challenge (AI tracking)')
              : (bn ? 'অ্যালার্ম বন্ধ করতে রেপ শেষ করুন' : 'Complete reps to dismiss alarm')}
        </p>
      </div>

      {errorCode ? (
        <div className="w-full max-w-sm rounded-2xl border border-amber-500/30 bg-card/90 p-5 text-center">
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
      ) : (
        <div className="flex flex-col items-center">
          <div className="relative flex h-44 w-44 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="42" className="stroke-muted/30" strokeWidth="8" fill="none" />
              <circle
                cx="50"
                cy="50"
                r="42"
                className="stroke-primary transition-all duration-200"
                strokeWidth="8"
                strokeDasharray={264}
                strokeDashoffset={264 - (264 * pct) / 100}
                strokeLinecap="round"
                fill="none"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-black tabular-nums">{count}</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                / {target}
              </span>
            </div>
          </div>

          <div className="mt-4 min-h-[28px]">
            {formHint ? (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                {formHint}
              </span>
            ) : poseReady ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                <Camera className="h-3 w-3" /> {bn ? 'AI সক্রিয়' : 'AI active'}
              </span>
            ) : null}
          </div>
        </div>
      )}

      <div className="w-full max-w-sm pb-6">
        {!errorCode && (
          <Button variant="ghost" className="w-full text-xs text-muted-foreground" onClick={handleSkip}>
            {standalone ? (bn ? 'বন্ধ করুন' : 'Stop challenge') : (bn ? 'আজকের জন্য বাদ দিন' : 'Skip this exercise today')}
          </Button>
        )}
      </div>
    </div>
  );
}
