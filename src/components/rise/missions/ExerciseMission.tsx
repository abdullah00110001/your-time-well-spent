import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Flashlight, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  flipExerciseCamera,
  onExerciseComplete,
  onExerciseCount,
  onExerciseCountdown,
  onExerciseFormError,
  onExerciseLowLight,
  onExercisePoseReady,
  setExercisePreviewBounds,
  setExerciseTorch,
  setExerciseVoiceEnabled,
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
  onComplete: (result?: { count: number; durationMs: number; formScore?: number; skipped?: boolean }) => void;
  standalone?: boolean;
}

export function ExerciseMission({ type, target, onComplete, standalone = false }: ExerciseMissionProps) {
  const { language } = useLanguage();
  const bn = language === 'bn';

  const [count, setCount] = useState(0);
  const [poseReady, setPoseReady] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [lowLight, setLowLight] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);
  const [formScore, setFormScore] = useState<number | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const slotRef = useRef<HTMLDivElement | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  const syncBounds = () => {
    const el = slotRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width > 40 && r.height > 40) {
      void setExercisePreviewBounds({
        x: Math.round(r.left),
        y: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height),
      });
    }
  };

  useEffect(() => {
    let active = true;
    const unsubs: Array<() => void> = [];

    const setup = async () => {
      unsubs.push(await onExercisePoseReady(() => {
        if (active) setPoseReady(true);
      }));

      unsubs.push(await onExerciseCountdown((s) => {
        if (active) setCountdown(s);
      }));

      unsubs.push(await onExerciseLowLight((isLow) => {
        if (active) setLowLight(isLow);
      }));

      unsubs.push(await onExerciseCount((n) => {
        if (!active) return;
        setCount(n);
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
        if (typeof data.formScore === 'number') setFormScore(data.formScore);
        recordExerciseDay({
          status: 'completed',
          type,
          count: data.count,
          durationMs: data.durationMs,
        });
        window.setTimeout(() => {
          onCompleteRef.current({ count: data.count, durationMs: data.durationMs, formScore: data.formScore, skipped: false });
        }, 450);
      }));

      const res = await startExercise(type, target);
      if (!active) return;
      if (res.ok === false) {
        setErrorCode(res.code);
        setErrorText(res.message);
        return;
      }
      window.setTimeout(syncBounds, 80);
      window.setTimeout(syncBounds, 320);
    };

    void setup();
    window.addEventListener('resize', syncBounds);

    return () => {
      active = false;
      window.removeEventListener('resize', syncBounds);
      if (hintTimerRef.current) window.clearTimeout(hintTimerRef.current);
      unsubs.forEach((fn) => fn());
      void stopExercise();
    };
  }, [type, target, bn]);

  const handleToggleVoice = async () => {
    const next = !voiceOn;
    setVoiceOn(next);
    await setExerciseVoiceEnabled(next);
  };

  const handleFlip = async () => {
    setTorchOn(false);
    await flipExerciseCamera();
  };

  const handleTorch = async () => {
    const actual = await setExerciseTorch(!torchOn);
    setTorchOn(actual);
  };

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
    <div className="flex h-full flex-col justify-between bg-background p-4 text-foreground select-none">
      {/* Header + Live Counter */}
      <div className="flex items-center justify-between gap-3 pt-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <p className="text-[11px] text-muted-foreground">
            {countdown > 0
              ? (bn ? `শুরু হচ্ছে ${countdown}…` : `Starting in ${countdown}…`)
              : !poseReady && !errorCode
                ? (bn ? 'ক্যামেরা চালু হচ্ছে… পুরো শরীর ফ্রেমে রাখুন' : 'Starting camera… keep full body visible')
                : formScore !== null
                  ? (bn ? `সম্পন্ন! ফর্ম স্কোর ${formScore}%` : `Done! Form Score ${formScore}%`)
                  : standalone
                    ? (bn ? 'AI কাউন্টিং চালু (অ্যালার্ম ছাড়া)' : 'AI tracking active')
                    : (bn ? 'অ্যালার্ম নরম আছে — রেপ শেষ করুন' : 'Alarm ducked — finish reps')}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-3.5 py-2">
          <span className="text-3xl font-black tabular-nums leading-none">{count}</span>
          <span className="text-xs font-semibold text-muted-foreground">/ {target}</span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted/40">
        <div
          className="h-full rounded-full bg-primary transition-all duration-200"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Middle slot — Native Camera Card + Skeleton Overlay sits here */}
      <div ref={slotRef} className="relative my-3 flex-1 min-h-[260px] rounded-2xl border border-border/50 bg-card/30">
        {errorCode && (
          <div className="flex h-full flex-col items-center justify-center p-5 text-center">
            <AlertTriangle className="mb-2 h-9 w-9 text-amber-400" />
            <p className="text-sm font-semibold">
              {errorCode === 'CAMERA_DENIED'
                ? (bn ? 'ক্যামেরা অনুমতি দেওয়া হয়নি।' : 'Camera permission was denied.')
                : errorCode === 'MODEL_MISSING'
                  ? (bn ? 'AI মডেল ফাইলটি (pose_landmarker_lite.task) পাওয়া যায়নি।' : 'AI model file (pose_landmarker_lite.task) is missing.')
                  : (bn ? 'ক্যামেরা চালু করা যায়নি।' : 'Could not start camera detection.')}
            </p>
            {errorText && <p className="mt-1 text-xs text-muted-foreground">{errorText}</p>}
            <Button className="mt-4 w-full max-w-xs" onClick={handleSkip}>
              {bn ? 'আজকের জন্য বাদ দিন' : 'Skip this exercise today'}
            </Button>
          </div>
        )}
      </div>

      {/* Hints + Controls */}
      <div className="flex flex-col gap-2 pb-2">
        <div className="flex min-h-[26px] items-center justify-center">
          {formHint ? (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
              {formHint}
            </span>
          ) : lowLight ? (
            <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
              {bn ? 'আলো কম — লাইট জ্বালান' : 'Low light — turn on a light'}
            </span>
          ) : poseReady ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
              <Camera className="h-3 w-3" /> {bn ? 'AI স্কেলেটন সক্রিয়' : 'AI skeleton active'}
            </span>
          ) : null}
        </div>

        {!errorCode && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Button type="button" size="icon" variant="secondary" onClick={handleFlip} aria-label="Flip camera">
                <RefreshCw className="h-4 w-4" />
              </Button>
              <Button type="button" size="icon" variant="secondary" onClick={handleToggleVoice} aria-label="Toggle voice">
                {voiceOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </Button>
              <Button type="button" size="icon" variant={torchOn ? 'default' : 'secondary'} onClick={handleTorch} aria-label="Flashlight">
                <Flashlight className="h-4 w-4" />
              </Button>
            </div>

            <Button variant="ghost" className="text-xs text-muted-foreground" onClick={handleSkip}>
              {standalone ? (bn ? 'বন্ধ করুন' : 'Stop challenge') : (bn ? 'আজকের জন্য বাদ দিন' : 'Skip today')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
