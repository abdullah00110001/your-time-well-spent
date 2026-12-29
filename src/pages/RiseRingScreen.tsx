import { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Bed,
  Sun,
  Calculator,
  Footprints,
  Keyboard,
  QrCode,
  Camera,
  Smartphone,
  Sparkles,
  Quote,
  ArrowRight,
  AlarmClock
} from 'lucide-react';
import { MathMission }    from '@/components/rise/missions/MathMission';
import { ShakeMission }   from '@/components/rise/missions/ShakeMission';
import { BarcodeMission } from '@/components/rise/missions/BarcodeMission';
import { PhotoMission }   from '@/components/rise/missions/PhotoMission';
import { TypingMission }  from '@/components/rise/missions/TypingMission';
import { StepMission, requiredStepsFor } from '@/components/rise/missions/StepMission';
import { SquatsMission, requiredSquatsFor } from '@/components/rise/missions/SquatsMission';
import { ExerciseMission } from '@/components/rise/missions/ExerciseMission';
import { Flame } from 'lucide-react';
import { WakeStatusModal }      from '@/components/rise/WakeStatusModal';
import { LocationPrivacySheet } from '@/components/rise/LocationPrivacySheet';

import { isNative } from '@/lib/capacitor/platform';
import { cancelAlarmByUuid, scheduleAlarm, uuidToNumericId } from '@/lib/capacitor/nativeAlarm';
import { readLocalAlarms, updateLocalAlarm } from '@/lib/rise/localAlarms';
import { toast } from 'sonner';
import { stopNativeRinging, clearRingingAlarmId, baseAlarmUuid, scheduleOneShotAlarm } from '@/lib/capacitor/riseAlarmBridge';
import { setPresence } from '@/hooks/useLifeosLive';
import { supabase } from '@/integrations/supabase/client';
import { App } from '@capacitor/app';
import { format } from 'date-fns';
import { recordWakeEvent } from '@/lib/rise/recordWakeEvent';

interface LocalAlarm {
  id: string;
  alarm_time: string;
  label: string | null;
  intention: string | null;
  verification_type: string;
  snooze_limit: number;
  snooze_interval_minutes: number;
  vibration_enabled?: boolean;
  extra_loud?: boolean;
  wallpaper_url?: string | null;
  ringtone_url?: string | null;
  mission_config?: {
    difficulty: 'easy' | 'medium' | 'hard';
    count: number;
    targetBarcode?: string;
    photoLocation?: string;
    photoDataUrl?: string;
    photos?: string[];
    typingPhrase?: string;
  };
}

const PER_PROBLEM_SECONDS: Record<string, number> = { easy: 120, medium: 60, hard: 30 };
const VALID_MISSIONS = ['math', 'shake', 'qr', 'barcode', 'photo', 'typing', 'steps', 'squats', 'squat', 'pushup', 'jumpingjack'];

export default function RiseRingScreen() {
  const { id: rawId } = useParams<{ id: string }>();
  const id = baseAlarmUuid(rawId) || rawId;
  const navigate = useNavigate();

  const [alarm,            setAlarm]            = useState<LocalAlarm | null>(null);
  const [phase,            setPhase]            = useState<'wake' | 'mission'>('wake');
  const [showStatusModal,  setShowStatusModal]  = useState(false);
  const [statusBusy,       setStatusBusy]       = useState(false);
  const [showPrivacySheet, setShowPrivacySheet] = useState(false);
  const [snoozesLeft,      setSnoozesLeft]      = useState(0);
  const [now,              setNow]              = useState(new Date());

  const isCompletedRef = useRef(false);
  const audioRef       = useRef<HTMLAudioElement | null>(null);
  const vibrationTimer = useRef<number | null>(null);

  useEffect(() => {
    setPresence({ status: phase === 'wake' ? 'waking' : 'in_rise_mission' });
  }, [phase]);

  // Back button suppressed while ringing
  useEffect(() => {
    let cancelled = false;
    const handles: Array<{ remove: () => void }> = [];

    App.addListener('backButton', () => {
      if (isCompletedRef.current) return;
      toast.error('Complete the mission to dismiss', { duration: 1000 });
    }).then((h) => {
      if (cancelled) { h.remove(); return; }
      handles.push(h);
    });

    return () => {
      cancelled = true;
      handles.forEach((h) => h.remove());
    };
  }, []);

  // Alarm load
  useEffect(() => {
    try {
      const stored = readLocalAlarms();
      const found  = stored.find((a: any) => String(a.id) === String(id));
      if (found) {
        let cfg = found.mission_config ?? null;
        if (!cfg) {
          try {
            const raw = localStorage.getItem(`rise_mission_cfg_${found.verification_type}`);
            if (raw) cfg = JSON.parse(raw);
          } catch {}
        }
        setAlarm({ ...found, mission_config: cfg });
        setSnoozesLeft(found.snooze_limit ?? 3);
      } else {
        setAlarm({
          id: id || 'fallback',
          alarm_time: new Date().toTimeString().slice(0, 5),
          label: 'Wake Up',
          intention: 'Time to rise and seize the day',
          verification_type: 'none',
          snooze_limit: 3,
          snooze_interval_minutes: 5,
          vibration_enabled: true,
        });
        setSnoozesLeft(3);
      }
    } catch (e) {
      console.error('Error loading alarm:', e);
    }
  }, [id]);

  // Clock tick on minute boundary
  useEffect(() => {
    let timer: number;
    const tick = () => {
      setNow(new Date());
      const msToNextMinute = 60000 - (Date.now() % 60000);
      timer = window.setTimeout(tick, msToNextMinute + 20);
    };
    const msToNextMinute = 60000 - (Date.now() % 60000);
    timer = window.setTimeout(tick, msToNextMinute + 20);
    return () => clearTimeout(timer);
  }, []);

  // Web audio fallback (with synthesized tone if ringtone_url is absent)
  useEffect(() => {
    if (!alarm || isNative) return;
    const extraLoud = alarm.extra_loud === true;
    let synthInterval: number | null = null;
    try {
      if (alarm.ringtone_url) {
        const audio = new Audio(alarm.ringtone_url);
        audio.loop = true;
        audio.volume = 1.0;
        if (extraLoud && typeof window !== 'undefined') {
          try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioCtx) {
              const ctx = new AudioCtx();
              const source = ctx.createMediaElementSource(audio);
              const gainNode = ctx.createGain();
              gainNode.gain.setValueAtTime(1.8, ctx.currentTime);
              source.connect(gainNode);
              gainNode.connect(ctx.destination);
            }
          } catch {
            audio.volume = 1.0;
          }
        } else {
          audio.volume = 0.7;
        }
        audio.play().catch(() => {});
        audioRef.current = audio;
      } else {
        // Fallback Web Audio beeper for desktop/browser preview
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const playBeep = () => {
          try {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(880, ctx.currentTime);
            gain.gain.setValueAtTime(extraLoud ? 0.3 : 0.15, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.35);
          } catch {}
        };
        playBeep();
        synthInterval = window.setInterval(playBeep, 800);
      }
    } catch {}

    return () => {
      if (synthInterval) clearInterval(synthInterval);
      audioRef.current?.pause();
      audioRef.current = null;
    };
  }, [alarm]);

  const stopAlarm = async () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (vibrationTimer.current) {
      clearInterval(vibrationTimer.current);
      vibrationTimer.current = null;
    }
    try { await stopNativeRinging(); } catch {}
    try { await clearRingingAlarmId(); } catch {}
  };

  const handleMissionComplete = async () => {
    isCompletedRef.current = true;
    try { await stopAlarm(); } catch {}
    try { await setPresence({ status: 'idle' }); } catch {}

    if (alarm?.id && alarm.id !== 'fallback') {
      try {
        await cancelAlarmByUuid(`${alarm.id}-snooze`);
        await cancelAlarmByUuid(`${alarm.id}-followup`);
      } catch {}
    }

    (async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        await recordWakeEvent({ userId: user.id, missionType: alarm?.verification_type, alarmLabel: alarm?.label });
        const groupId = (alarm as any)?.groupId;
        if (groupId) {
          void Promise.resolve(supabase.rpc('record_group_wake' as any, { _group_id: groupId })).catch(() => {});
        }
      } catch {}
    })();

    toast.success('Alarm dismissed. Have an energized day! ☀️');
    navigate('/rise', { replace: true });
  };

  const handleSnooze = async () => {
    if (!alarm) return;
    if (snoozesLeft <= 0) {
      toast.error('No snoozes remaining');
      setPhase('mission');
      return;
    }
    await stopAlarm();

    const mins = alarm.snooze_interval_minutes ?? 5;
    const next = new Date(Date.now() + mins * 60 * 1000);

    try {
      if (isNative) {
        await scheduleOneShotAlarm(`${alarm.id}-snooze`, next, {
          title: alarm.label || 'Rise Alarm',
          body: alarm.intention || 'Snooze finished!',
          extraLoud: alarm.extra_loud ?? false,
          soundUri: alarm.ringtone_url ?? null,
        });
      } else {
        await scheduleAlarm({
          id: uuidToNumericId(`${alarm.id}-snooze`),
          title: alarm.label || 'Rise Alarm',
          body: alarm.intention || 'Snooze finished!',
          scheduledAt: next,
          missionType: (alarm.verification_type as any) ?? 'none',
          extraLoud: alarm.extra_loud ?? false,
          snoozeMinutes: mins,
          alarmDbId: alarm.id,
        });
      }
    } catch (e) {
      console.error('[Rise] snooze schedule failed', e);
    }

    updateLocalAlarm(alarm.id, { snooze_limit: Math.max(0, snoozesLeft - 1) });
    setSnoozesLeft(n => Math.max(0, n - 1));
    toast.success(`Snoozed for ${mins} minutes`);
    isCompletedRef.current = true;
    navigate('/rise', { replace: true });
  };

  const handleStatusSubmit = async (text: string) => {
    if (statusBusy) return;
    setStatusBusy(true);
    try {
      const grpId = (alarm as any)?.groupId;
      if (!grpId) return;
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { toast.error('Not authenticated'); return; }
      const today = format(new Date(), 'yyyy-MM-dd');
      const nowIso = new Date().toISOString();
      const { data: sessionRow } = await supabase.from('group_wake_sessions').select('id').eq('group_id', grpId).eq('session_date', today).maybeSingle();
      let sessionId = sessionRow?.id;
      if (!sessionId) {
        const { data: alarmRow } = await supabase.from('group_wake_alarms').select('id').eq('group_id', grpId).eq('is_active', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
        if (alarmRow) {
          const { data: newSession } = await supabase.from('group_wake_sessions').insert({ group_alarm_id: alarmRow.id, group_id: grpId, session_date: today }).select('id').single();
          sessionId = newSession?.id;
        }
      }
      if (sessionId) {
        await supabase.from('group_wake_member_status').upsert({
          session_id: sessionId, group_id: grpId, user_id: user.id,
          status: 'mission_done', status_text: text,
          mission_completed_at: nowIso, status_updated_at: nowIso,
        }, { onConflict: 'session_id,user_id' });
      }
      toast.success('Status shared ☀️');
      setShowStatusModal(false);
      isCompletedRef.current = true;
      navigate('/rise', { replace: true });
    } catch {
      toast.error('Could not share status');
    } finally {
      setStatusBusy(false);
    }
  };

  const hours    = now.getHours();
  const minutes  = now.getMinutes();
  const ampm     = hours >= 12 ? 'PM' : 'AM';
  const displayH = hours > 12 ? hours - 12 : hours === 0 ? 12 : hours;
  const timeFormatted = `${displayH}:${minutes.toString().padStart(2, '0')}`;
  const dayName  = now.toLocaleDateString(undefined, { weekday: 'long' });
  const dateStr  = now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  const missionType    = alarm?.verification_type || 'none';
  const isValidMission = VALID_MISSIONS.includes(missionType);
  const cfg            = alarm?.mission_config;

  const missionInfo = useMemo(() => {
    switch (missionType) {
      case 'math': {
        const count = cfg?.count ?? 3;
        const diff = cfg?.difficulty ?? 'medium';
        return {
          title: 'Math Challenge',
          desc: `${count} problem${count > 1 ? 's' : ''} (${diff})`,
          icon: Calculator,
          color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30',
        };
      }
      case 'shake': {
        const shakes = (cfg?.count ?? 3) * (cfg?.difficulty === 'hard' ? 15 : cfg?.difficulty === 'easy' ? 5 : 10);
        return {
          title: 'Shake Device',
          desc: `${shakes} energetic shakes`,
          icon: Smartphone,
          color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30',
        };
      }
      case 'squats':
      case 'squat': {
        const sq = requiredSquatsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium');
        return {
          title: 'Squat Challenge',
          desc: `${sq} squats (${cfg?.difficulty ?? 'medium'})`,
          icon: Flame,
          color: 'from-amber-500/20 to-yellow-500/20 text-amber-400 border-amber-500/30',
        };
      }
      case 'pushup': {
        const reps = requiredSquatsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium');
        return {
          title: 'Push-up Challenge',
          desc: `${reps} push-ups (${cfg?.difficulty ?? 'medium'})`,
          icon: Flame,
          color: 'from-orange-500/20 to-red-500/20 text-orange-400 border-orange-500/30',
        };
      }
      case 'jumpingjack': {
        const reps = requiredSquatsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium');
        return {
          title: 'Jumping Jacks',
          desc: `${reps} jumping jacks (${cfg?.difficulty ?? 'medium'})`,
          icon: Flame,
          color: 'from-sky-500/20 to-cyan-500/20 text-sky-400 border-sky-500/30',
        };
      }
      case 'steps': {
        const steps = requiredStepsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium');
        return {
          title: 'Step Mission',
          desc: `${steps} physical steps`,
          icon: Footprints,
          color: 'from-cyan-500/20 to-blue-500/20 text-cyan-400 border-cyan-500/30',
        };
      }
      case 'typing': {
        const count = cfg?.count ?? 1;
        return {
          title: 'Typing Affirmation',
          desc: `${count} repetition${count > 1 ? 's' : ''}`,
          icon: Keyboard,
          color: 'from-violet-500/20 to-purple-500/20 text-violet-400 border-violet-500/30',
        };
      }
      case 'qr':
      case 'barcode': {
        return {
          title: 'Scan Code',
          desc: 'Scan registered barcode/QR',
          icon: QrCode,
          color: 'from-pink-500/20 to-rose-500/20 text-pink-400 border-pink-500/30',
        };
      }
      case 'photo': {
        return {
          title: 'Photo Verification',
          desc: cfg?.photoLocation ? `Capture ${cfg.photoLocation}` : 'Match reference photo',
          icon: Camera,
          color: 'from-blue-500/20 to-indigo-500/20 text-sky-400 border-sky-500/30',
        };
      }
      default: {
        return {
          title: 'Standard Wake',
          desc: 'Tap button to dismiss',
          icon: Sun,
          color: 'from-sky-500/20 to-primary/20 text-sky-300 border-sky-500/30',
        };
      }
    }
  }, [missionType, cfg]);

  // Announce Time and Label reminder via Speech Synthesis
  useEffect(() => {
    if (!alarm) return;
    try {
      if ('speechSynthesis' in window) {
        const parts: string[] = [];
        if ((alarm as any).time_reminder) {
          parts.push(`It is ${timeFormatted} ${ampm}. Time to wake up.`);
        }
        if ((alarm as any).label_reminder && alarm.label) {
          parts.push(`Reminder: ${alarm.label}`);
        }
        if (parts.join(' ').trim().length > 0) {
          const utter = new SpeechSynthesisUtterance(parts.join(' '));
          utter.rate = 1.0;
          setTimeout(() => window.speechSynthesis.speak(utter), 1000);
        }
      }
    } catch {}
  }, [alarm]);

  if (!alarm) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center text-foreground">
        <Sun className="h-10 w-10 text-primary animate-spin mb-4" />
        <p className="text-sm text-muted-foreground font-medium">Preparing wake sequence...</p>
      </div>
    );
  }

  // Active mission solver phase
  if (phase === 'mission') {
    return (
      <div className="fixed inset-0 z-[200] bg-background">
        {missionType === 'math' && (
          <MathMission
            onComplete={handleMissionComplete}
            requiredSolves={cfg?.count ?? 3}
            perProblemSeconds={PER_PROBLEM_SECONDS[cfg?.difficulty ?? 'medium']}
            difficulty={cfg?.difficulty ?? 'medium'}
          />
        )}
        {missionType === 'shake' && (
          <ShakeMission
            onComplete={handleMissionComplete}
            requiredShakes={(cfg?.count ?? 3) * (cfg?.difficulty === 'hard' ? 15 : cfg?.difficulty === 'easy' ? 5 : 10)}
          />
        )}
        {(missionType === 'qr' || missionType === 'barcode') && (
          <BarcodeMission
            onComplete={handleMissionComplete}
            targetBarcode={cfg?.targetBarcode || 'WAKE-UP'}
          />
        )}
        {missionType === 'photo' && (
          <PhotoMission
            onComplete={handleMissionComplete}
            registeredPlace={cfg?.photoLocation || 'your morning spot'}
            registeredPhotoUrl={cfg?.photoDataUrl}
            registeredPhotos={cfg?.photos}
          />
        )}
        {missionType === 'typing' && (
          <TypingMission
            onComplete={handleMissionComplete}
            phrase={cfg?.typingPhrase || 'I am ready for today'}
            requiredCount={cfg?.count ?? 1}
            difficulty={cfg?.difficulty ?? 'easy'}
          />
        )}
                {(missionType === 'pushup' || missionType === 'jumpingjack' || missionType === 'squat') && (
          <ExerciseMission
            type={missionType}
            target={requiredSquatsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium')}
            onComplete={handleMissionComplete}
          />
        )}
        {missionType === 'squats' && (
          <ExerciseMission
            type="squat"
            target={requiredSquatsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium')}
            onComplete={handleMissionComplete}
          />
        )}
        {missionType === 'steps' && (
          <StepMission
            onComplete={handleMissionComplete}
            requiredSteps={requiredStepsFor(cfg?.count ?? 3, cfg?.difficulty ?? 'medium')}
          />
        )}
        {(!isValidMission || missionType === 'none') && (
          <div className="flex flex-col h-full items-center justify-center p-6 text-foreground bg-background">
            <div className="w-20 h-20 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-6 shadow-xl shadow-primary/10">
              <Sun className="h-10 w-10 text-primary animate-pulse" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight mb-2">Good Morning</h2>
            <p className="text-muted-foreground mb-10 text-center max-w-xs text-sm">
              {alarm.intention || 'Time to conquer your day with focus and calm.'}
            </p>
            <Button
              onClick={handleMissionComplete}
              className="h-14 px-10 rounded-2xl text-base font-semibold shadow-lg shadow-primary/25 active:scale-95 transition-transform"
            >
              I&apos;m Awake ☀️
            </Button>
          </div>
        )}
      </div>
    );
  }


  const MissionIcon = missionInfo.icon;

  return (
    <>
      <div
        className="fixed inset-0 z-[200] overflow-hidden flex flex-col justify-between select-none bg-background text-foreground"
        style={alarm.wallpaper_url ? { backgroundImage: `url("${alarm.wallpaper_url}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
      >
        {/* Dynamic Theme Overlay / Aura */}
        {alarm.wallpaper_url ? (
          <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/20 to-black/50 backdrop-blur-[1px] pointer-events-none" />
        ) : (
          <div className="absolute inset-0 pointer-events-none">
            {/* Sunrise Ambient Glows matching Glacier Theme */}
            <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[340px] h-[340px] rounded-full bg-primary/20 blur-[100px]" />
            <div className="absolute top-1/3 -right-20 w-[260px] h-[260px] rounded-full bg-sky-500/15 blur-[90px]" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[400px] h-[300px] rounded-full bg-primary/10 blur-[110px]" />
          </div>
        )}

        {/* Top Bar: Alarm Chip & Label */}
        <header className="pt-[max(env(safe-area-inset-top),1.5rem)] px-6 relative z-10 flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-card/80 backdrop-blur-xl border border-border/60 shadow-sm text-xs font-semibold tracking-wide text-foreground">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            <AlarmClock className="h-3.5 w-3.5 text-primary" />
            <span>{alarm.label || 'Rise Alarm'}</span>
          </div>
            {/* Habit Streak Badge */}
            {(alarm as any)?.currentStreak ? (
              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 text-xs font-bold animate-pulse">
                <Flame className="h-3.5 w-3.5 fill-red-400 text-red-400" />
                <span>{(alarm as any).currentStreak} Days Streak</span>
              </div>
            ) : null}

        </header>

        {/* Centerpiece: Time & Date & Mission Preview Card */}
        <main className="flex-1 flex flex-col items-center justify-center px-6 relative z-10 -mt-2">
          {/* Date pill */}
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase text-muted-foreground mb-3 px-3 py-1 rounded-full bg-muted/40 backdrop-blur-md border border-border/40">
            <span>{dayName}</span>
            <span>•</span>
            <span>{dateStr}</span>
          </div>

          {/* Bold Minimalist Clock */}
          <div className="flex items-baseline justify-center tracking-tight">
            <span className="text-[5.5rem] leading-none font-black tabular-nums text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]">
              {timeFormatted}
            </span>
            <span className="text-xl font-extrabold ml-2 text-sky-400 drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)] tracking-normal uppercase">
              {ampm}
            </span>
          </div>

          {/* Intention Quote or Morning Card */}
          {alarm.intention ? (
            <div className="mt-6 max-w-xs w-full px-4 py-3 rounded-2xl bg-card/70 backdrop-blur-xl border border-border/60 shadow-sm flex items-start gap-3">
              <Quote className="h-4 w-4 text-primary shrink-0 mt-0.5 opacity-80" />
              <p className="text-xs text-muted-foreground leading-relaxed italic line-clamp-3">
                &ldquo;{alarm.intention}&rdquo;
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground/80">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>Rise and thrive today</span>
            </div>
          )}

          {/* Mission Requirement Badge Card */}
          <div className="mt-6 w-full max-w-xs">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/60 shadow-sm">
              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${missionInfo.color} border flex items-center justify-center shrink-0`}>
                <MissionIcon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between gap-1">
                  <h4 className="text-xs font-bold text-foreground truncate">{missionInfo.title}</h4>
                  <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">Required</span>
                </div>
                <p className="text-[11px] text-muted-foreground truncate mt-0.5">{missionInfo.desc}</p>
              </div>
            </div>
          </div>
        </main>

        {/* Bottom Actions */}
        <footer className="p-6 pb-[max(env(safe-area-inset-bottom),2rem)] space-y-3 relative z-10 bg-gradient-to-t from-background via-background/80 to-transparent pt-4">
          <Button
            onClick={() => setPhase('mission')}
            className="w-full h-15 rounded-2xl text-base font-bold shadow-lg shadow-primary/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 group bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Sun className="h-5 w-5" />
            <span>{(!isValidMission || missionType === 'none') ? 'Dismiss Alarm' : `Start ${missionInfo.title}`}</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Button>

          <Button
            onClick={handleSnooze}
            variant="outline"
            disabled={snoozesLeft <= 0}
            className="w-full h-13 rounded-2xl text-sm font-semibold bg-card/70 hover:bg-card/90 text-foreground border-border/70 backdrop-blur-xl disabled:opacity-40"
          >
            <Bed className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>Snooze {alarm.snooze_interval_minutes}m</span>
            <span className="ml-1 text-xs text-muted-foreground font-normal">
              {snoozesLeft > 0 ? `(${snoozesLeft} remaining)` : '(none left)'}
            </span>
          </Button>
        </footer>
      </div>

      <WakeStatusModal
        open={showStatusModal}
        onClose={() => {
          setShowStatusModal(false);
          isCompletedRef.current = true;
          navigate('/rise', { replace: true });
        }}
        onSubmit={handleStatusSubmit}
      />
      <LocationPrivacySheet
        open={showPrivacySheet}
        onOpenChange={(o) => {
          setShowPrivacySheet(o);
          if (!o) {
            isCompletedRef.current = true;
            navigate('/rise', { replace: true });
          }
        }}
      />
    </>
  );
}