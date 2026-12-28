/**
 * MissionStage — the animated "stage" at the top of every wake-up challenge
 * setup page. Each mission gets its own living illustration that loops a tiny
 * demo of what the real challenge feels like (counter ticks, scan sweeps,
 * a caret typing, AI rep motion…). Semantic tokens only.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

export type MissionKind =
  | 'math'
  | 'shake'
  | 'steps'
  | 'squats'
  | 'squat'
  | 'pushup'
  | 'jumpingjack'
  | 'qr'
  | 'photo'
  | 'typing';

interface Props {
  kind: MissionKind;
  /** Big number the demo counts up to (shakes, steps, reps…). */
  target?: number;
  headline: ReactNode;
  sub?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Loops 0 → target, used by the illustrations' demo counters. */
function useDemoCounter(target: number, ms = 2600) {
  const safeTarget = Math.max(1, target);
  const [n, setN] = useState(0);
  useEffect(() => {
    const step = Math.max(1, Math.round(safeTarget / 24));
    const tick = Math.max(40, ms / Math.max(1, safeTarget / step));
    const id = window.setInterval(
      () => setN((v) => (v + step > safeTarget ? 0 : v + step)),
      tick
    );
    return () => clearInterval(id);
  }, [safeTarget, ms]);
  return n;
}

function Ring({ p }: { p: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90">
      <circle cx="60" cy="60" r={r} fill="none" className="stroke-muted" strokeWidth="5" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        className="stroke-primary"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(1, Math.max(0, p)))}
        style={{ transition: 'stroke-dashoffset 120ms linear' }}
      />
    </svg>
  );
}

function ShakeArt({ target }: { target: number }) {
  const n = useDemoCounter(target);
  return (
    <div className="relative h-36 w-36">
      <Ring p={n / Math.max(1, target)} />
      <motion.div
        className="absolute inset-0 flex items-center justify-center"
        animate={{ rotate: [-14, 14, -14], x: [-4, 4, -4] }}
        transition={{ duration: 0.35, repeat: Infinity }}
      >
        <div className="flex h-16 w-10 items-end justify-center rounded-xl border-[3px] border-primary bg-card pb-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
        </div>
      </motion.div>
      {[-1, 1].map((s) => (
        <motion.span
          key={s}
          className="absolute top-1/2 h-8 w-1 -translate-y-1/2 rounded-full bg-primary/50"
          style={{ left: s < 0 ? 18 : undefined, right: s > 0 ? 18 : undefined }}
          animate={{ opacity: [0.2, 1, 0.2], scaleY: [0.6, 1, 0.6] }}
          transition={{ duration: 0.35, repeat: Infinity, delay: s > 0 ? 0.17 : 0 }}
        />
      ))}
      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2.5 py-0.5 text-xs font-black tabular-nums text-primary-foreground">
        {n}/{target}
      </span>
    </div>
  );
}

type ExerciseDemoKind = 'squat' | 'pushup' | 'jumpingjack';

function DemoLimb({ x1, y1, x2, y2, width = 8 }: { x1: number; y1: number; x2: number; y2: number; width?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="hsl(var(--foreground))" strokeWidth={width + 3} />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="hsl(var(--muted-foreground))" strokeWidth={width - 2} />
    </g>
  );
}

function DemoHead({ x, y }: { x: number; y: number }) {
  return <><circle cx={x} cy={y} r="8" fill="hsl(var(--muted-foreground))" /><path d={`M${x - 5} ${y - 5} Q${x} ${y - 11} ${x + 5} ${y - 5}`} fill="none" stroke="hsl(var(--foreground))" strokeWidth="3" strokeLinecap="round" /></>;
}

function JumpingJackPose({ open }: { open: boolean }) {
  const leftElbow = open ? [60, 29] : [61, 68];
  const rightElbow = open ? [100, 29] : [99, 68];
  const leftHand = open ? [52, 13] : [59, 91];
  const rightHand = open ? [108, 13] : [101, 91];
  const leftKnee = open ? [62, 104] : [74, 105];
  const rightKnee = open ? [98, 104] : [86, 105];
  const leftFoot = open ? [50, 132] : [72, 132];
  const rightFoot = open ? [110, 132] : [88, 132];
  return (
    <g>
      <DemoLimb x1={72} y1={49} x2={leftElbow[0]} y2={leftElbow[1]} />
      <DemoLimb x1={leftElbow[0]} y1={leftElbow[1]} x2={leftHand[0]} y2={leftHand[1]} />
      <DemoLimb x1={88} y1={49} x2={rightElbow[0]} y2={rightElbow[1]} />
      <DemoLimb x1={rightElbow[0]} y1={rightElbow[1]} x2={rightHand[0]} y2={rightHand[1]} />
      <DemoLimb x1={75} y1={80} x2={leftKnee[0]} y2={leftKnee[1]} width={9} />
      <DemoLimb x1={leftKnee[0]} y1={leftKnee[1]} x2={leftFoot[0]} y2={leftFoot[1]} width={9} />
      <DemoLimb x1={85} y1={80} x2={rightKnee[0]} y2={rightKnee[1]} width={9} />
      <DemoLimb x1={rightKnee[0]} y1={rightKnee[1]} x2={rightFoot[0]} y2={rightFoot[1]} width={9} />
      <path d="M72 45 Q80 40 88 45 L90 80 Q80 86 70 80 Z" fill="hsl(var(--primary))" />
      <path d="M74 54 Q80 58 86 54" fill="none" stroke="hsl(var(--primary-foreground) / 0.55)" strokeWidth="2" strokeLinecap="round" />
      <DemoHead x={80} y={31} />
      <circle cx={leftElbow[0]} cy={leftElbow[1]} r="4" fill="hsl(var(--foreground))" />
      <circle cx={rightElbow[0]} cy={rightElbow[1]} r="4" fill="hsl(var(--foreground))" />
      <path d={`M${leftFoot[0] - 5} 136 h10 M${rightFoot[0] - 5} 136 h10`} stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function SquatPose({ down }: { down: boolean }) {
  const head = down ? [69, 43] : [80, 23];
  const shoulder = down ? [71, 58] : [80, 41];
  const hip = down ? [77, 83] : [80, 75];
  const leftKnee = down ? [52, 101] : [74, 101];
  const rightKnee = down ? [94, 98] : [86, 101];
  const leftAnkle = down ? [49, 130] : [73, 130];
  const rightAnkle = down ? [96, 130] : [87, 130];
  const hand = down ? [104, 79] : [91, 73];
  const elbow = down ? [89, 68] : [90, 57];
  return (
    <g>
      <DemoLimb x1={hip[0] - 4} y1={hip[1]} x2={leftKnee[0]} y2={leftKnee[1]} width={9} />
      <DemoLimb x1={leftKnee[0]} y1={leftKnee[1]} x2={leftAnkle[0]} y2={leftAnkle[1]} width={9} />
      <DemoLimb x1={hip[0] + 4} y1={hip[1]} x2={rightKnee[0]} y2={rightKnee[1]} width={9} />
      <DemoLimb x1={rightKnee[0]} y1={rightKnee[1]} x2={rightAnkle[0]} y2={rightAnkle[1]} width={9} />
      <DemoLimb x1={shoulder[0]} y1={shoulder[1]} x2={elbow[0]} y2={elbow[1]} />
      <DemoLimb x1={elbow[0]} y1={elbow[1]} x2={hand[0]} y2={hand[1]} />
      <path d={down ? 'M71 55 Q78 59 82 68 L84 82 Q77 87 70 82 L65 64 Z' : 'M73 40 Q80 37 87 40 L88 75 Q80 80 72 75 Z'} fill="hsl(var(--primary))" />
      <DemoHead x={head[0]} y={head[1]} />
      <circle cx={leftKnee[0]} cy={leftKnee[1]} r="4" fill="hsl(var(--primary))" />
      <circle cx={rightKnee[0]} cy={rightKnee[1]} r="4" fill="hsl(var(--primary))" />
      <path d={`M${leftAnkle[0] - 5} 135 h11 M${rightAnkle[0] - 5} 135 h11`} stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function PushupPose({ down }: { down: boolean }) {
  const shoulderY = down ? 91 : 76;
  const elbow = down ? [101, 108] : [116, 98];
  const wrist = down ? [126, 124] : [129, 124];
  return (
    <g>
      <line x1="14" y1="132" x2="146" y2="132" stroke="hsl(var(--border))" strokeWidth="3" strokeLinecap="round" />
      <DemoLimb x1={116} y1={shoulderY} x2={elbow[0]} y2={elbow[1]} />
      <DemoLimb x1={elbow[0]} y1={elbow[1]} x2={wrist[0]} y2={wrist[1]} />
      <DemoLimb x1={74} y1={shoulderY + 5} x2={49} y2={shoulderY + 7} width={9} />
      <DemoLimb x1={49} y1={shoulderY + 7} x2={24} y2={shoulderY + 8} width={9} />
      <path d={`M115 ${shoulderY - 5} L76 ${shoulderY + 1} L72 ${shoulderY + 12} L116 ${shoulderY + 5} Z`} fill="hsl(var(--primary))" />
      <DemoHead x={135} y={shoulderY - 6} />
      <path d={`M${wrist[0] - 3} 127 h9`} stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 138 h12" stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

function ExerciseDemoArt({ kind }: { kind: ExerciseDemoKind }) {
  const reduceMotion = useReducedMotion();
  const label = kind === 'squat' ? 'Squat' : kind === 'pushup' ? 'Push-up' : 'Jumping jack';
  const cue = kind === 'squat' ? 'STAND  →  SQUAT' : kind === 'pushup' ? 'UP  →  DOWN' : 'CLOSED  →  OPEN';
  const duration = kind === 'jumpingjack' ? 1.5 : kind === 'pushup' ? 2 : 2.3;
  const transition = { duration, repeat: Infinity, ease: 'easeInOut' as const };
  const pose = (active: boolean) => kind === 'squat'
    ? <SquatPose down={active} />
    : kind === 'pushup'
      ? <PushupPose down={active} />
      : <JumpingJackPose open={active} />;

  return (
    <div className="relative flex h-40 w-full max-w-[240px] flex-col items-center justify-center" data-testid={`exercise-demo-${kind}`}>
      <svg viewBox="0 0 160 160" className="h-36 w-40 overflow-visible" role="img" aria-label={`${label} movement demonstration`}>
        <circle cx="80" cy="82" r="62" fill="hsl(var(--primary) / 0.045)" />
        <circle cx="80" cy="82" r="53" fill="none" stroke="hsl(var(--border) / 0.7)" strokeDasharray="2 7" />
        <motion.ellipse cx="80" cy="139" rx="33" ry="4" fill="hsl(var(--primary) / 0.13)"
          animate={reduceMotion ? { scaleX: 1 } : { scaleX: [0.82, 1.08, 0.82], opacity: [0.55, 1, 0.55] }} transition={transition} />
        <motion.g initial={false} animate={{ opacity: reduceMotion ? 1 : [1, 0, 1] }} transition={transition}>
          {pose(false)}
        </motion.g>
        <motion.g initial={false} animate={{ opacity: reduceMotion ? 0 : [0, 1, 0] }} transition={transition}>
          {pose(true)}
        </motion.g>
      </svg>
      <span className="absolute bottom-0 rounded-full border border-primary/20 bg-background/90 px-2.5 py-1 text-[9px] font-bold tracking-[0.14em] text-primary shadow-sm">
        {cue}
      </span>
    </div>
  );
}

function StepsArt({ target }: { target: number }) {
  const n = useDemoCounter(target, 3200);
  return (
    <div className="relative h-40 w-full max-w-[260px]">
      <svg viewBox="0 0 260 120" className="absolute inset-0 h-full w-full">
        <path
          d="M10 110 Q130 -20 250 110"
          fill="none"
          className="stroke-muted"
          strokeWidth="3"
          strokeDasharray="2 8"
          strokeLinecap="round"
        />
      </svg>
      {Array.from({ length: 7 }, (_, i) => {
        const t = (i + 0.5) / 7;
        const x = 10 + 240 * t;
        const y = (1 - t) * (1 - t) * 110 + 2 * (1 - t) * t * -20 + t * t * 110;
        const lit = n / Math.max(1, target) >= t;
        return (
          <motion.span
            key={i}
            className={cn(
              'absolute h-4 w-2.5 rounded-full transition-colors',
              lit ? 'bg-primary' : 'bg-muted-foreground/25'
            )}
            style={{
              left: `${(x / 260) * 100}%`,
              top: `${(y / 120) * 100}%`,
              rotate: `${(t - 0.5) * 80}deg`,
              translateY: i % 2 ? 6 : -6,
            }}
            animate={lit ? { scale: [1, 1.25, 1] } : {}}
            transition={{ duration: 0.4 }}
          />
        );
      })}
      <div className="absolute inset-x-0 bottom-0 text-center">
        <span className="text-3xl font-black tabular-nums text-foreground">{n}</span>
        <span className="text-sm font-bold text-muted-foreground"> / {target} steps</span>
      </div>
    </div>
  );
}

function QrArt() {
  return (
    <div className="relative h-36 w-36 rounded-3xl border-2 border-dashed border-primary/40 p-4">
      <div className="grid h-full w-full grid-cols-5 grid-rows-5 gap-1">
        {Array.from({ length: 25 }, (_, i) => (
          <span
            key={i}
            className={cn(
              'rounded-sm',
              [0, 1, 3, 4, 5, 9, 12, 15, 19, 20, 21, 23, 24, 7, 17].includes(i)
                ? 'bg-foreground/80'
                : 'bg-muted'
            )}
          />
        ))}
      </div>
      <motion.span
        className="absolute inset-x-2 h-0.5 rounded-full bg-primary shadow-[0_0_12px_hsl(var(--primary))]"
        animate={{ top: ['12%', '88%', '12%'] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

function PhotoArt() {
  return (
    <div className="relative h-36 w-28">
      {[
        'left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-xl',
        'right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-xl',
        'left-0 bottom-0 border-l-[3px] border-b-[3px] rounded-bl-xl',
        'right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-xl',
      ].map((c) => (
        <motion.span
          key={c}
          className={cn('absolute h-7 w-7 border-primary', c)}
          animate={{ scale: [1, 0.86, 1] }}
          transition={{ duration: 1.8, repeat: Infinity }}
        />
      ))}
      <motion.div
        className="absolute inset-3 rounded-lg bg-primary/10"
        animate={{ opacity: [0, 0, 1, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, times: [0, 0.6, 0.65, 1] }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <svg viewBox="-12 -12 24 24" className="h-8 w-8 text-primary">
          <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M-6 -1 L0 -7 L6 -1" />
            <path d="M0 -7 L0 6" />
            <path d="M0 6 L4.5 6" />
          </g>
        </svg>
      </div>
    </div>
  );
}

function TypingArt({ phrase }: { phrase: string }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(
      () => setI((v) => (v >= phrase.length + 8 ? 0 : v + 1)),
      90
    );
    return () => clearInterval(id);
  }, [phrase]);
  const shown = phrase.slice(0, Math.min(i, phrase.length));
  return (
    <div className="w-full border-l-2 border-primary pl-4">
      <p className="min-h-[3.5rem] break-words text-left text-2xl font-black leading-relaxed text-foreground">
        <span>{shown}</span>
        <span className="text-muted-foreground/40">{phrase.slice(shown.length)}</span>
        <motion.span
          className="ml-0.5 inline-block h-6 w-0.5 translate-y-1 bg-primary"
          animate={{ opacity: [1, 0, 1] }}
          transition={{ duration: 0.9, repeat: Infinity }}
        />
      </p>
      <div aria-hidden="true" className="mt-5 flex justify-start gap-1.5">
        {'RISE'.split('').map((key, idx) => (
          <motion.span
            key={key}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-primary/30 bg-card text-xs font-black text-foreground"
            animate={{ y: [0, -2, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, delay: idx * 0.18 }}
          >
            {key}
          </motion.span>
        ))}
      </div>
    </div>
  );
}

function MathArt({ children }: { children?: ReactNode }) {
  const ops = ['+', '−', '×', '='];
  return (
    <div className="flex w-full flex-col items-center">
      <div className="mb-3 flex items-center gap-2">
        {ops.map((op, idx) => (
          <motion.span
            key={op}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/30 bg-card text-base font-black text-primary"
            animate={{ y: [0, -4, 0], opacity: [0.65, 1, 0.65] }}
            transition={{ duration: 1.5, repeat: Infinity, delay: idx * 0.2 }}
          >
            {op}
          </motion.span>
        ))}
      </div>
      {children}
    </div>
  );
}

export function MissionStage({ kind, target = 30, headline, sub, children, className }: Props) {
  return (
    <MotionConfig reducedMotion="user">
      <section
        data-mission-stage={kind}
        className={cn('relative w-full shrink-0 overflow-hidden px-3 pb-6 pt-6', className)}
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="relative flex flex-col items-center"
        >
          <div className="flex min-h-[9.5rem] w-full flex-col items-center justify-center">
            {kind === 'shake' && <ShakeArt target={target} />}
            {kind === 'typing' && (
              <TypingArt phrase={typeof headline === 'string' ? headline : 'I am awake'} />
            )}
            {(kind === 'squats' || kind === 'squat') && <ExerciseDemoArt kind="squat" />}
            {kind === 'pushup' && <ExerciseDemoArt kind="pushup" />}
            {kind === 'jumpingjack' && <ExerciseDemoArt kind="jumpingjack" />}
            {kind === 'steps' && <StepsArt target={target} />}
            {kind === 'qr' && <QrArt />}
            {kind === 'photo' && <PhotoArt />}
            {kind === 'math' && <MathArt>{children}</MathArt>}
          </div>

          {kind !== 'typing' && (
            <h3 className="mt-4 text-center text-xl font-black text-foreground">{headline}</h3>
          )}
          {sub && <p className="mt-1 text-center text-sm text-muted-foreground">{sub}</p>}
          {kind !== 'math' && children}
        </motion.div>
      </section>
    </MotionConfig>
  );
}

export default MissionStage;
