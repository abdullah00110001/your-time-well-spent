import React, { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sparkles, Volume2, Wind, CheckCircle2,
  Play, Pause
} from "lucide-react";
import { SleepCoachNotes } from "./SleepCoachNotes";
import { parseHM, formatClock } from "./timeMath";
import type { NightToRiseConfig } from "./types";

interface SleepRitualsTabProps {
  config: NightToRiseConfig;
  update: (patch: Partial<NightToRiseConfig>) => void;
  riseAlarmTime: string | null;
  averageSleepMinutes: number | null;
  strictLocked?: boolean;
}

type SoundType = "rain" | "brown" | "ocean" | "breeze";

const SOUNDS: { id: SoundType; name: string; emoji: string; desc: string }[] = [
  { id: "rain", name: "Gentle Rain", emoji: "🌧️", desc: "Soft pitter-patter for deep relaxation" },
  { id: "brown", name: "Brown Noise", emoji: "☕", desc: "Deep warm low-frequency roar" },
  { id: "ocean", name: "Ocean Tide", emoji: "🌊", desc: "Rhythmic calming waves" },
  { id: "breeze", name: "Night Breeze", emoji: "🌲", desc: "Gentle whisper of night trees" },
];

const TIMER_OPTIONS = [15, 30, 45, 60];

const DEFAULT_CHECKLIST = [
  { id: "water", label: "Drink a glass of water", done: false },
  { id: "lights", label: "Dim bedroom lights & use warm glow", done: false },
  { id: "phone", label: "Place phone face-down away from bed", done: false },
  { id: "mind", label: "Reflect on 1 positive win from today", done: false },
];

export function SleepRitualsTab({
  config,
  update,
  riseAlarmTime,
  averageSleepMinutes,
  strictLocked,
}: SleepRitualsTabProps) {
  const sleepHM = parseHM(config.sleepTime);
  const wakeHM = parseHM(riseAlarmTime ?? "06:00");

  let sleepMin = sleepHM[0] * 60 + sleepHM[1];
  let wakeMin = wakeHM[0] * 60 + wakeHM[1];
  if (wakeMin <= sleepMin) wakeMin += 24 * 60;

  const totalSleepMinutes = wakeMin - sleepMin;
  const sleepHours = Math.floor(totalSleepMinutes / 60);
  const sleepMinutesRem = totalSleepMinutes % 60;
  const cycles = (totalSleepMinutes / 90).toFixed(1);

  const [activeSound, setActiveSound] = useState<SoundType>("rain");
  const [isPlaying, setIsPlaying] = useState(false);
  const [timerMinutes, setTimerMinutes] = useState(30);
  const [timeLeftSec, setTimeLeftSec] = useState<number | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  const stopAudio = () => {
    try {
      if (noiseNodeRef.current) {
        (noiseNodeRef.current as any).stop?.();
        noiseNodeRef.current.disconnect();
        noiseNodeRef.current = null;
      }
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch (e) {}
    setIsPlaying(false);
    setTimeLeftSec(null);
  };

  const startAudio = (sound: SoundType) => {
    stopAudio();
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);

      if (sound === "brown") {
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.5;
        }
      } else {
        for (let i = 0; i < bufferSize; i++) {
          output[i] = Math.random() * 2 - 1;
        }
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = buffer;
      whiteNoise.loop = true;

      const filter = ctx.createBiquadFilter();
      if (sound === "rain") {
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(800, ctx.currentTime);
      } else if (sound === "brown") {
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(400, ctx.currentTime);
      } else if (sound === "ocean") {
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(500, ctx.currentTime);
        filter.Q.setValueAtTime(1.2, ctx.currentTime);
      } else {
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(650, ctx.currentTime);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.18, ctx.currentTime);

      if (sound === "ocean") {
        const lfo = ctx.createOscillator();
        lfo.frequency.setValueAtTime(0.12, ctx.currentTime);
        const lfoGain = ctx.createGain();
        lfoGain.gain.setValueAtTime(0.12, ctx.currentTime);
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        lfo.start();
      }

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      whiteNoise.start();
      noiseNodeRef.current = whiteNoise;
      gainNodeRef.current = gain;

      setIsPlaying(true);
      setTimeLeftSec(timerMinutes * 60);
    } catch (err) {
      console.error("Web Audio error:", err);
    }
  };

  useEffect(() => {
    if (!isPlaying || timeLeftSec === null) return;
    if (timeLeftSec <= 0) {
      stopAudio();
      return;
    }
    const timer = setInterval(() => {
      setTimeLeftSec((prev) => (prev && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, timeLeftSec]);

  useEffect(() => {
    return () => stopAudio();
  }, []);

  const [breathingActive, setBreathingActive] = useState(false);
  const [breathStage, setBreathStage] = useState<"inhale" | "hold" | "exhale">("inhale");
  const [breathTimer, setBreathTimer] = useState(4);

  useEffect(() => {
    if (!breathingActive) return;
    const interval = setInterval(() => {
      setBreathTimer((prev) => {
        if (prev > 1) return prev - 1;
        if (breathStage === "inhale") {
          setBreathStage("hold");
          return 7;
        } else if (breathStage === "hold") {
          setBreathStage("exhale");
          return 8;
        } else {
          setBreathStage("inhale");
          return 4;
        }
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [breathingActive, breathStage]);

  const [checklist, setChecklist] = useState(DEFAULT_CHECKLIST);
  const toggleCheck = (id: string) => {
    setChecklist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  return (
    <div className="space-y-4">
      {/* Circadian Rhythm & Sleep Cycle */}
      <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span>Circadian Rhythm & Sleep Debt</span>
            </CardTitle>
            <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
              {cycles} Cycles
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl bg-muted/20 border border-border/50 p-3">
              <p className="text-[11px] text-muted-foreground uppercase font-bold">Planned Sleep</p>
              <p className="text-xl font-black text-foreground">
                {sleepHours}h {sleepMinutesRem > 0 ? `${sleepMinutesRem}m` : ""}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {formatClock(sleepHM)} → {formatClock(wakeHM)}
              </p>
            </div>

            <div className="rounded-xl bg-muted/20 border border-border/50 p-3">
              <p className="text-[11px] text-muted-foreground uppercase font-bold">Sleep Quality</p>
              <p className="text-xl font-black text-emerald-400">
                {Number(cycles) >= 5 ? "Optimal" : "Short"}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {Number(cycles) >= 5 ? "5-6 full 90m REM cycles" : "Aim for 7.5+ hours"}
              </p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Human sleep operates in 90-minute ultradian cycles. Waking at the end of a cycle ensures you wake up refreshed without morning brain fog.
          </p>
        </CardContent>
      </Card>

      {/* Ambient Soundscapes */}
      <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-primary" />
              <span>Ambient Soundscapes</span>
            </CardTitle>
            {isPlaying && (
              <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {timeLeftSec != null ? `${Math.floor(timeLeftSec / 60)}:${String(timeLeftSec % 60).padStart(2, "0")}` : "Playing"}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Calming, offline soothing sounds to help you drift off naturally without phone scrolling.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {SOUNDS.map((s) => {
              const active = activeSound === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSound(s.id);
                    if (isPlaying) startAudio(s.id);
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    active
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border/60 bg-muted/20 text-muted-foreground hover:bg-muted/40"
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <span>{s.emoji}</span>
                    <span className="text-foreground">{s.name}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5 truncate">{s.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/50">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Timer:</span>
              <div className="flex gap-1">
                {TIMER_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setTimerMinutes(m);
                      if (isPlaying) setTimeLeftSec(m * 60);
                    }}
                    className={`h-7 px-2 rounded-lg text-xs font-mono transition-colors ${
                      timerMinutes === m
                        ? "bg-primary text-primary-foreground font-bold"
                        : "bg-muted/40 text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <Button
              size="sm"
              variant={isPlaying ? "destructive" : "default"}
              className="rounded-xl h-8 text-xs gap-1.5 px-4 font-semibold"
              onClick={() => (isPlaying ? stopAudio() : startAudio(activeSound))}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Play</span>
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 4-7-8 Breathing Pacer */}
      <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Wind className="h-4 w-4 text-sky-400" />
              <span>4-7-8 Wind-Down Breathing</span>
            </CardTitle>
            <Badge variant="secondary" className="text-xs">
              Vagus Nerve Reset
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Inhale for 4s, hold for 7s, exhale for 8s to calm the nervous system before sleep.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col items-center justify-center py-4">
            <div
              className={`relative flex items-center justify-center rounded-full transition-all duration-1000 ${
                breathingActive
                  ? breathStage === "inhale"
                    ? "h-32 w-32 bg-primary/20 border-2 border-primary scale-110 shadow-lg shadow-primary/20"
                    : breathStage === "hold"
                    ? "h-32 w-32 bg-amber-400/20 border-2 border-amber-400 scale-105"
                    : "h-24 w-24 bg-sky-400/20 border-2 border-sky-400 scale-90"
                  : "h-24 w-24 bg-muted/40 border border-border"
              }`}
            >
              <div className="text-center">
                <p className="text-xs uppercase tracking-wider font-bold text-muted-foreground">
                  {breathingActive ? breathStage : "Ready"}
                </p>
                <p className="text-2xl font-black font-mono text-foreground">
                  {breathingActive ? breathTimer : "4-7-8"}
                </p>
              </div>
            </div>

            <Button
              size="sm"
              variant={breathingActive ? "outline" : "secondary"}
              className="mt-4 rounded-xl text-xs gap-1.5"
              onClick={() => {
                setBreathingActive(!breathingActive);
                setBreathStage("inhale");
                setBreathTimer(4);
              }}
            >
              {breathingActive ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Stop Exercise</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Start 2-Min Reset</span>
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Pre-Bed Checklist */}
      <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span>Pre-Bed Calm Checklist</span>
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Simple micro-habits to prepare your mind for uninterrupted restorative rest.
          </p>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {checklist.map((item) => (
            <div
              key={item.id}
              onClick={() => toggleCheck(item.id)}
              className="flex items-center gap-3 p-2.5 rounded-xl border border-border/60 bg-muted/10 hover:bg-muted/30 cursor-pointer transition-colors"
            >
              <Checkbox checked={item.done} onCheckedChange={() => toggleCheck(item.id)} />
              <span className={`text-xs ${item.done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {item.label}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Sleep Coach Notes */}
      <SleepCoachNotes
        config={config}
        update={update}
        averageSleepMinutes={averageSleepMinutes}
        disabled={strictLocked}
      />
    </div>
  );
}
