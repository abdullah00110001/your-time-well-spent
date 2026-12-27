import { useEffect, useRef, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function requiredSquatsFor(count = 3, difficulty: string = 'medium') {
  const per = difficulty === 'hard' ? 15 : difficulty === 'easy' ? 5 : 10;
  return Math.max(1, count) * per;
}

interface Props {
  onComplete: () => void;
  requiredSquats: number;
}

export function SquatsMission({ onComplete, requiredSquats }: Props) {
  const [squats, setSquats] = useState(0);
  const [sensorOk, setSensorOk] = useState<boolean | null>(null);
  const [stage, setStage] = useState<'standing' | 'down'>('standing');
  const done = useRef(false);
  const squatsRef = useRef(0);

  const addSquat = () => {
    if (done.current) return;
    squatsRef.current += 1;
    setSquats(squatsRef.current);
    try { navigator.vibrate?.([40, 30, 40]); } catch { /* noop */ }

    // TTS announcement of count
    try {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance(String(squatsRef.current));
        u.rate = 1.2;
        window.speechSynthesis.speak(u);
      }
    } catch { /* noop */ }

    if (squatsRef.current >= requiredSquats) {
      done.current = true;
      setTimeout(onComplete, 600);
    }
  };

  useEffect(() => {
    let baselineY = 9.8;
    let downDetected = false;
    let lastRepTime = 0;
    let gotEvent = false;

    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.y == null) return;
      gotEvent = true;

      const y = Math.abs(a.y);
      const now = Date.now();

      // Dip threshold: user drops hips down
      if (!downDetected && y < 6.5) {
        downDetected = true;
        setStage('down');
      } 
      // Return to standing: user pushes back up
      else if (downDetected && y > 9.2) {
        downDetected = false;
        setStage('standing');
        const gap = now - lastRepTime;
        if (gap > 700 && gap < 4000) {
          addSquat();
        } else if (gap >= 4000) {
          lastRepTime = now;
        }
        lastRepTime = now;
      }
    };

    const start = async () => {
      const DM: any = (window as any).DeviceMotionEvent;
      try {
        if (DM?.requestPermission) {
          const r = await DM.requestPermission();
          if (r !== 'granted') { setSensorOk(false); return; }
        }
      } catch { /* noop */ }
      window.addEventListener('devicemotion', onMotion);
      setTimeout(() => setSensorOk(gotEvent), 2500);
    };

    void start();
    return () => window.removeEventListener('devicemotion', onMotion);
  }, []);

  const pct = Math.min(100, (squats / requiredSquats) * 100);

  return (
    <div className="flex flex-col h-full items-center justify-between p-6 select-none bg-background text-foreground">
      <div className="pt-10 flex flex-col items-center text-center">
        <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mb-4 text-amber-400">
          <Dumbbell className="h-8 w-8 animate-pulse" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Squat Challenge</h2>
        <p className="text-xs text-muted-foreground mt-1 max-w-xs">
          Hold phone at chest height. Lower your hips down, then stand tall.
        </p>
      </div>

      <div className="flex flex-col items-center">
        <div className="relative w-44 h-44 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" className="stroke-muted/20" strokeWidth="8" fill="none" />
            <circle
              cx="50" cy="50" r="42"
              className="stroke-amber-400 transition-all duration-300"
              strokeWidth="8"
              strokeDasharray={264}
              strokeDashoffset={264 - (264 * pct) / 100}
              strokeLinecap="round"
              fill="none"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-5xl font-black tabular-nums">{squats}</span>
            <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
              of {requiredSquats} squats
            </span>
          </div>
        </div>

        <div className="mt-4 px-3 py-1 rounded-full bg-card/60 border border-border text-xs font-semibold text-muted-foreground">
          {stage === 'down' ? '⬆️ Stand up' : '⬇️ Lower hips'}
        </div>
      </div>

      <div className="w-full pb-6 flex flex-col items-center gap-2">
        {sensorOk === false && (
          <Button variant="outline" size="sm" onClick={addSquat} className="text-xs text-muted-foreground">
            Tap to count squat (sensor fallback)
          </Button>
        )}
      </div>
    </div>
  );
}
