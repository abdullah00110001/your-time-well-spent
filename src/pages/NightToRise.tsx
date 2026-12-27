import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, Moon, Sunrise, Smartphone, MessageSquare, Clock,
  PauseCircle, ShieldCheck, Flame, Trophy, Sparkles, Wind,
  Shield, Volume2, CheckCircle2, Sliders, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardArtworkPicker } from "@/components/rise/night-to-rise/CardArtworkPicker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import AppLayout from "@/components/layout/AppLayout";
import { OfflineBadge } from "@/components/OfflineGuard";

import { AnalogClockPicker } from "@/components/shield/sealed/AnalogClockPicker";
import { useNightToRise } from "@/components/rise/night-to-rise/useNightToRise";
import { useNightToRiseStreak } from "@/components/rise/night-to-rise/useNightToRiseStreak";
import { useNightToRiseLogs } from "@/hooks/useNightToRiseLogs";
import { NightArc } from "@/components/rise/night-to-rise/NightArc";
import { NightToRiseInsights } from "@/components/rise/night-to-rise/NightToRiseInsights";
import { useNextRiseAlarm } from "@/components/rise/night-to-rise/nextRiseAlarm";
import { InstalledAppPicker } from "@/components/rise/night-to-rise/InstalledAppPicker";
import { ChronotypeOnboarding } from "@/components/rise/night-to-rise/ChronotypeOnboarding";
import { SleepRitualsTab } from "@/components/rise/night-to-rise/SleepRitualsTab";
import {
  ALWAYS_ALLOWED_IDS, MAX_PAUSES_PER_WEEK, PAUSE_REASONS, type PauseReason,
  type ScheduleMode,
} from "@/components/rise/night-to-rise/types";
import { formatClock, parseHM } from "@/components/rise/night-to-rise/timeMath";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function msToClock(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function toHM(v?: string | null): [number, number] {
  const parts = (v ?? "").split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  return [
    Number.isFinite(h) && h >= 0 && h <= 23 ? h : 23,
    Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0,
  ];
}

export default function NightToRisePage() {
  const navigate = useNavigate();
  const riseAlarm = useNextRiseAlarm();
  const riseAlarmTime = riseAlarm?.time ?? null;

  const {
    config, update, status, windows, isLockEnforcing,
    pauseTonight, canPauseTonight, pausesThisWeek,
    strictLocked, strictLockRemainingMs, enableStrictMode, disableStrictMode,
    requestEmergencyUnlock, emergencyUnlockMsLeft,
  } = useNightToRise(riseAlarm);

  const { streak: localStreak } = useNightToRiseStreak();
  const { streak: serverStreak, protectedNights, successRate, averageSleepMinutes } = useNightToRiseLogs();
  const streak = Math.max(serverStreak, localStreak);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState<PauseReason>("Other");
  const [strictDialog, setStrictDialog] = useState(false);
  const [chronoOpen, setChronoOpen] = useState(false);
  const [clockField, setClockField] = useState<null | "sleep" | "weekend">(null);

  const clockInitial = useMemo(
    () => toHM(clockField === "weekend" ? config.weekendSleepTime : config.sleepTime),
    [clockField, config.weekendSleepTime, config.sleepTime]
  );

  useEffect(() => {
    import("@/lib/capacitor/nightToRiseBridge").then(async ({ nightToRiseBridge }) => {
      const st = await nightToRiseBridge.getStatus();
      if (st?.safeModeNotice) {
        toast.warning("Sleep to Rise was turned off to protect your phone", {
          description: "Blocking repeated too fast before a restart. Review your allowed apps, then turn it on again.",
          duration: 12000,
        });
      }
    });
  }, []);

  const [, tick] = useState(0);
  useEffect(() => {
    if (emergencyUnlockMsLeft == null) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [emergencyUnlockMsLeft]);

  useEffect(() => {
    if (!config.configured && !config.chronotypeAnswered) {
      const t = setTimeout(() => setChronoOpen(true), 600);
      return () => clearTimeout(t);
    }
  }, [config.configured, config.chronotypeAnswered]);

  const guarded = (fn: () => void) => () => {
    if (strictLocked) {
      toast("Strict Mode is holding your settings", {
        description: `Unlocks in ${msToClock(strictLockRemainingMs)}.`,
      });
      return;
    }
    fn();
  };

  const toggleDay = (d: number) => {
    const set = new Set(config.scheduleDays);
    set.has(d) ? set.delete(d) : set.add(d);
    update({ scheduleDays: Array.from(set).sort() });
  };

  const removeApp = (id: string) =>
    update({ allowedApps: config.allowedApps.filter((a) => a.id !== id) });

  const confirmPause = () => {
    if (pauseTonight(pauseReason)) {
      toast.success("Paused for tonight", { description: "Protection resumes tomorrow." });
      setPauseOpen(false);
    } else {
      toast.error(`Only ${MAX_PAUSES_PER_WEEK} pause per week`, { description: "It comes back on Monday." });
    }
  };

  const summary = useMemo(() => {
    if (status.phase === "off") return "Protection is off. Turn it on to guard tonight.";
    if (status.phase === "paused") return "Paused for tonight — back tomorrow.";
    if (status.phase === "inactive-day") return "Not scheduled tonight.";
    if (status.phase === "sleep-lock") return "Sleep Guard is holding the line right now.";
    if (status.phase === "rise-lock") return "Rise Guard is protecting your morning.";
    return `Wind-down starts at ${formatClock(windows.sleepStart)}.`;
  }, [status.phase, windows.sleepStart]);

  return (
    <AppLayout hideMobileHeader>
      <div className="n2r min-h-screen pb-28" data-phase={status.phase}>
        {/* Header */}
        <div className="px-4 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Back"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-xl font-bold">Sleep to Rise</h1>
                <p className="text-xs text-muted-foreground">Protecting your night and morning</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <OfflineBadge />
              <Switch
                checked={config.enabled}
                onCheckedChange={guarded(() => update({ enabled: !config.enabled }))}
                aria-label="Enable Sleep to Rise"
              />
            </div>
          </div>

          {/* Living Night Arc */}
          <div className="mt-3">
            <NightArc
              sleepTime={config.sleepTime}
              shiftTargetTime={config.shiftTargetTime}
              riseTime={riseAlarmTime}
              lockBeforeMin={config.sleepLockMinutesBefore}
              lockAfterMin={config.riseLockMinutesAfter}
              phase={config.enabled ? status.phase : "off"}
            />
          </div>
        </div>

        {/* 4 Main Tabs */}
        <div className="mx-auto mt-4 max-w-2xl px-4">
          <Tabs defaultValue="routine" className="space-y-4">
            <TabsList className="grid grid-cols-4 h-11 w-full rounded-2xl bg-muted/30 p-1 border border-border/60">
              <TabsTrigger value="routine" className="rounded-xl text-xs font-semibold">
                Routine
              </TabsTrigger>
              <TabsTrigger value="rituals" className="rounded-xl text-xs font-semibold">
                Wind Down
              </TabsTrigger>
              <TabsTrigger value="shield" className="rounded-xl text-xs font-semibold">
                App Lock
              </TabsTrigger>
              <TabsTrigger value="insights" className="rounded-xl text-xs font-semibold">
                Insights
              </TabsTrigger>
            </TabsList>

            {/* ==================== TAB 1: ROUTINE ==================== */}
            <TabsContent value="routine" className="space-y-4 focus-visible:outline-none">
              {/* Focus Capsule Hero */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-lg">
                <CardContent className="p-5 space-y-4">
                  

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setClockField("sleep")}
                      disabled={strictLocked || !config.sleepGuardEnabled}
                      className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 text-left transition-all hover:border-primary/50 hover:bg-muted/40 active:scale-95"
                    >
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mb-1">
                        <Moon className="h-3.5 w-3.5 text-primary" />
                        <span>Target Bedtime</span>
                      </div>
                      <p className="text-2xl font-black tabular-nums text-foreground">
                        {formatClock(parseHM(config.sleepTime))}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">Tap clock to edit</p>
                    </button>

                    <div className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 text-left">
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium mb-1">
                        <Sunrise className="h-3.5 w-3.5 text-amber-400" />
                        <span>Wake Alarm</span>
                      </div>
                      <p className="text-2xl font-black tabular-nums text-foreground">
                        {riseAlarmTime ? formatClock(parseHM(riseAlarmTime)) : "06:00 AM"}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">Synced with Rise</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl h-8 text-xs gap-1.5"
                      onClick={() => (strictLocked ? guarded(() => {})() : setPauseOpen(true))}
                    >
                      <PauseCircle className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Pause tonight ({pausesThisWeek}/{MAX_PAUSES_PER_WEEK})</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl h-8 text-xs gap-1.5"
                      onClick={() => setPickerOpen(true)}
                      disabled={strictLocked}
                    >
                      <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Allowed Apps ({config.allowedApps.length})</span>
                    </Button>

                    <Badge
                      variant={config.strictMode ? "default" : "secondary"}
                      className="cursor-pointer rounded-xl h-8 px-2.5 text-xs gap-1 font-medium"
                      onClick={() => setStrictDialog(true)}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>
                        {config.strictMode
                          ? strictLocked ? `Strict · ${msToClock(strictLockRemainingMs)}` : "Strict on"
                          : "Strict off"}
                      </span>
                    </Badge>
                  </div>

                  {emergencyUnlockMsLeft != null && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
                      <p className="text-xs text-muted-foreground">Emergency unlock active in</p>
                      <p className="n2r-mono text-lg font-bold text-amber-400">{msToClock(emergencyUnlockMsLeft)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Sleep Guard Card */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Moon className="h-4 w-4 text-primary" />
                      <span>Sleep Guard</span>
                    </CardTitle>
                    <Switch
                      checked={config.sleepGuardEnabled}
                      disabled={strictLocked}
                      onCheckedChange={(v) => update({ sleepGuardEnabled: v })}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Locks your phone before bed to safeguard uninterrupted deep sleep.
                  </p>
                </CardHeader>
                {config.sleepGuardEnabled && (
                  <CardContent className="space-y-4 pt-1 border-t border-border/50">
                    <div>
                      <Label className="text-xs font-medium text-foreground">Target Bedtime</Label>
                      <button
                        type="button"
                        disabled={strictLocked}
                        onClick={() => setClockField("sleep")}
                        className="mt-1 flex h-10 w-full items-center justify-between rounded-xl border border-input bg-muted/20 px-3 text-sm text-foreground hover:bg-muted/40 transition-colors"
                      >
                        <span className="font-bold">{formatClock(parseHM(config.sleepTime))}</span>
                        <Clock className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <Label className="text-xs font-medium">Wind-down lead time</Label>
                        <span className="font-mono text-primary font-bold">{config.sleepLockMinutesBefore} min</span>
                      </div>
                      <Slider
                        value={[config.sleepLockMinutesBefore]}
                        disabled={strictLocked}
                        min={0}
                        max={120}
                        step={5}
                        onValueChange={([v]) => update({ sleepLockMinutesBefore: v })}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        Phone lock begins {config.sleepLockMinutesBefore} min prior to bedtime.
                      </p>
                    </div>

                    <div className="space-y-2">
                      <Label className="text-xs font-medium">End condition</Label>
                      <ToggleGroup
                        type="single"
                        value={config.sleepGuardEndMode}
                        onValueChange={(v) => v && update({ sleepGuardEndMode: v as any })}
                        className="grid grid-cols-2"
                        disabled={strictLocked}
                      >
                        <ToggleGroupItem value="until-alarm" className="text-xs rounded-xl">
                          Until Rise alarm
                        </ToggleGroupItem>
                        <ToggleGroupItem value="duration" className="text-xs rounded-xl">
                          Fixed duration
                        </ToggleGroupItem>
                      </ToggleGroup>
                    </div>

                    {config.sleepGuardEndMode === "until-alarm" ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <Label className="text-xs font-medium">No-alarm safety cap</Label>
                          <span className="font-mono text-primary font-bold">{config.safetyCapHours} hours</span>
                        </div>
                        <Slider
                          value={[config.safetyCapHours]}
                          disabled={strictLocked}
                          min={4}
                          max={12}
                          step={1}
                          onValueChange={([v]) => update({ safetyCapHours: v })}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <Label className="text-xs font-medium">Lock duration</Label>
                          <span className="font-mono text-primary font-bold">
                            {Math.floor(config.sleepGuardDurationMinutes / 60)}h {config.sleepGuardDurationMinutes % 60}m
                          </span>
                        </div>
                        <Slider
                          value={[config.sleepGuardDurationMinutes]}
                          disabled={strictLocked}
                          min={30}
                          max={480}
                          step={15}
                          onValueChange={([v]) => update({ sleepGuardDurationMinutes: v })}
                        />
                      </div>
                    )}

                    <CardArtworkPicker
                      kind="sleep"
                      value={config.sleepCardTheme}
                      disabled={strictLocked}
                      onChange={(k) => update({ sleepCardTheme: k })}
                    />
                  </CardContent>
                )}
              </Card>

              {/* Rise Guard Card */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <Sunrise className="h-4 w-4 text-amber-400" />
                      <span>Rise Guard</span>
                    </CardTitle>
                    <Switch
                      checked={config.riseGuardEnabled}
                      disabled={strictLocked}
                      onCheckedChange={(v) => update({ riseGuardEnabled: v })}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Keeps phone locked for a few minutes after waking so your morning starts clear.
                  </p>
                </CardHeader>
                {config.riseGuardEnabled && (
                  <CardContent className="space-y-4 pt-1 border-t border-border/50">
                    <div className="rounded-xl bg-muted/20 border border-border/50 p-3">
                      <p className="text-xs text-muted-foreground">Attached to alarm</p>
                      <p className="text-base font-bold text-foreground">
                        {riseAlarmTime ? formatClock(parseHM(riseAlarmTime)) : "06:00 AM (Next Rise Alarm)"}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <Label className="text-xs font-medium">Lock after wake</Label>
                        <span className="font-mono text-amber-400 font-bold">{config.riseLockMinutesAfter} min</span>
                      </div>
                      <Slider
                        value={[config.riseLockMinutesAfter]}
                        disabled={strictLocked}
                        min={5}
                        max={120}
                        step={5}
                        onValueChange={([v]) => update({ riseLockMinutesAfter: v })}
                      />
                    </div>

                    <CardArtworkPicker
                      kind="rise"
                      value={config.riseCardTheme}
                      disabled={strictLocked}
                      onChange={(k) => update({ riseCardTheme: k })}
                    />
                  </CardContent>
                )}
              </Card>

              {/* Schedule Mode Card */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Schedule Routine</CardTitle>
                  <p className="text-xs text-muted-foreground">Choose which nights Sleep to Rise activates</p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <ToggleGroup
                    type="single"
                    value={config.scheduleMode}
                    onValueChange={(v) => v && update({ scheduleMode: v as ScheduleMode })}
                    className="grid grid-cols-3"
                    disabled={strictLocked}
                  >
                    <ToggleGroupItem value="everyday" className="text-xs rounded-xl">Everyday</ToggleGroupItem>
                    <ToggleGroupItem value="weekdays" className="text-xs rounded-xl">Weekdays</ToggleGroupItem>
                    <ToggleGroupItem value="custom" className="text-xs rounded-xl">Custom</ToggleGroupItem>
                  </ToggleGroup>

                  {config.scheduleMode === "custom" && (
                    <div className="flex justify-between gap-1 pt-2">
                      {DAYS.map((name, i) => {
                        const active = config.scheduleDays.includes(i);
                        return (
                          <button
                            key={name}
                            type="button"
                            disabled={strictLocked}
                            onClick={() => toggleDay(i)}
                            className={`h-9 flex-1 rounded-xl text-xs font-bold transition-all ${
                              active
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "bg-muted/30 text-muted-foreground border border-border/50 hover:bg-muted"
                            }`}
                          >
                            {name[0]}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="pt-2 border-t border-border/50">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-foreground">Weekend Bedtime</p>
                        <p className="text-[11px] text-muted-foreground">Avoid social jetlag on weekends</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-xl text-xs"
                        disabled={strictLocked}
                        onClick={() => setClockField("weekend")}
                      >
                        {config.weekendSleepTime ? formatClock(parseHM(config.weekendSleepTime)) : "Same as weekday"}
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ==================== TAB 2: RITUALS ==================== */}
            <TabsContent value="rituals" className="space-y-4 focus-visible:outline-none">
              <SleepRitualsTab
                config={config}
                update={update}
                riseAlarmTime={riseAlarmTime}
                averageSleepMinutes={averageSleepMinutes}
                strictLocked={strictLocked}
              />
            </TabsContent>

            {/* ==================== TAB 3: SHIELD ==================== */}
            <TabsContent value="shield" className="space-y-4 focus-visible:outline-none">
              {/* Allowed Apps */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <Smartphone className="h-4 w-4 text-primary" />
                        <span>Allowed Apps ({config.allowedApps.length})</span>
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Only these apps can be accessed during the lock window.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="default"
                      className="rounded-xl text-xs"
                      disabled={strictLocked}
                      onClick={() => setPickerOpen(true)}
                    >
                      Manage Apps
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2 pt-1">
                    {config.allowedApps.map((app) => {
                      const isLocked = ALWAYS_ALLOWED_IDS.includes(app.id);
                      return (
                        <div
                          key={app.id}
                          className="flex items-center gap-2 rounded-xl border border-border/70 bg-muted/20 px-3 py-1.5 text-xs font-medium"
                        >
                          {app.icon ? (
                            <img src={app.icon} alt="" className="h-4 w-4 rounded-sm object-cover" />
                          ) : (
                            <Smartphone className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                          <span className="truncate max-w-[120px]">{app.name}</span>
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => removeApp(app.id)}
                              disabled={strictLocked}
                              className="text-muted-foreground hover:text-destructive transition-colors ml-0.5"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Strict Mode Protection */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      <span>Strict Mode (24h Commitment)</span>
                    </CardTitle>
                    <Switch
                      checked={config.strictMode}
                      disabled={strictLocked}
                      onCheckedChange={() => setStrictDialog(true)}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Locks settings until morning so you cannot disable protection in a moment of temptation.
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  {strictLocked && (
                    <div className="rounded-xl border border-primary/30 bg-primary/10 p-3">
                      <p className="text-xs text-foreground font-semibold">Strict Mode is actively holding</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Unlocks in <span className="font-mono font-bold text-primary">{msToClock(strictLockRemainingMs)}</span>
                      </p>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="mt-3 rounded-xl text-xs"
                        onClick={requestEmergencyUnlock}
                      >
                        Request 10-Min Emergency Unlock
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Pause Tonight */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <PauseCircle className="h-4 w-4 text-muted-foreground" />
                        <span>Pause Tonight</span>
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Allowed once per week for travel or special occasions.
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs font-mono">
                      {pausesThisWeek}/{MAX_PAUSES_PER_WEEK} Used
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    className="w-full rounded-xl text-xs gap-2"
                    disabled={strictLocked || !canPauseTonight}
                    onClick={() => setPauseOpen(true)}
                  >
                    <PauseCircle className="h-4 w-4" />
                    <span>Pause Protection for Tonight</span>
                  </Button>
                </CardContent>
              </Card>

              {/* Block Screen Custom Messages (FEATURE #3 ONLY) */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    <span>Block Screen Messages</span>
                  </CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Customize what is written on the lock card when an unallowed app is opened.
                  </p>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <Label className="text-xs font-medium text-foreground">Sleep Window Message</Label>
                    <Textarea
                      value={config.sleepBlockMessage}
                      disabled={strictLocked}
                      onChange={(e) => update({ sleepBlockMessage: e.target.value })}
                      rows={2}
                      className="mt-1 resize-none text-xs rounded-xl"
                    />
                  </div>
                  <div>
                    <Label className="text-xs font-medium text-foreground">Rise Window Message</Label>
                    <Textarea
                      value={config.riseBlockMessage}
                      disabled={strictLocked}
                      onChange={(e) => update({ riseBlockMessage: e.target.value })}
                      rows={2}
                      className="mt-1 resize-none text-xs rounded-xl"
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-muted/20 border border-border/50 p-3">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Show streak on lock screen</p>
                      <p className="text-[11px] text-muted-foreground">e.g. "7 mornings protected in a row"</p>
                    </div>
                    <Switch
                      checked={config.showStreakOnBlock}
                      disabled={strictLocked}
                      onCheckedChange={(v) => update({ showStreakOnBlock: v })}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* ==================== TAB 4: INSIGHTS ==================== */}
            <TabsContent value="insights" className="space-y-4 focus-visible:outline-none">
              {/* Weekly Consistency Ribbon */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">Weekly Consistency</span>
                    <span className="font-mono text-muted-foreground">{protectedNights} protected nights</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center pt-1">
                    <div className="rounded-xl bg-muted/20 border border-border/50 p-2">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Streak</p>
                      <p className="text-base font-black text-amber-400">{streak} 🔥</p>
                    </div>
                    <div className="rounded-xl bg-muted/20 border border-border/50 p-2">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Longest</p>
                      <p className="text-base font-black text-primary">{streak}d</p>
                    </div>
                    <div className="rounded-xl bg-muted/20 border border-border/50 p-2">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Protected</p>
                      <p className="text-base font-black text-emerald-400">{protectedNights}</p>
                    </div>
                    <div className="rounded-xl bg-muted/20 border border-border/50 p-2">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold">Success</p>
                      <p className="text-base font-black text-sky-400">{successRate}%</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Chronotype & Rhythm Card */}
              <Card className="n2r-surface border-border/70 overflow-hidden shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-sm font-semibold flex items-center gap-2">
                        <Moon className="h-4 w-4 text-primary" />
                        <span>Chronotype & Natural Rhythm</span>
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Circadian classification used for optimal bedtime suggestions.
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs font-mono capitalize">
                      {config.chronotype ?? "Not set"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full rounded-xl text-xs"
                    onClick={() => setChronoOpen(true)}
                  >
                    {config.chronotype ? "Retake Chronotype Quiz" : "Take Chronotype Quiz"}
                  </Button>
                </CardContent>
              </Card>

              {/* Full NightToRise Insights Strip */}
              <NightToRiseInsights config={config} update={update} />
            </TabsContent>
          </Tabs>
        </div>

        {/* ==================== DIALOGS & PICKERS ==================== */}
        <Sheet open={pauseOpen} onOpenChange={setPauseOpen}>
          <SheetContent side="bottom" className="rounded-t-2xl">
            <SheetHeader className="text-left">
              <SheetTitle>Pause for one night</SheetTitle>
              <SheetDescription>
                {canPauseTonight
                  ? `Protection resumes tomorrow. ${pausesThisWeek}/${MAX_PAUSES_PER_WEEK} used this week.`
                  : "Your weekly pause is already used — it comes back on Monday."}
              </SheetDescription>
            </SheetHeader>
            <div className="mt-4 space-y-3">
              <div>
                <Label className="text-xs text-muted-foreground">Reason (optional)</Label>
                <Select value={pauseReason} onValueChange={(v) => setPauseReason(v as PauseReason)}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAUSE_REASONS.map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button className="w-full rounded-xl" disabled={!canPauseTonight} onClick={confirmPause}>
                Pause tonight
              </Button>
            </div>
          </SheetContent>
        </Sheet>

        <Dialog open={strictDialog} onOpenChange={setStrictDialog}>
          <DialogContent className="max-w-sm rounded-2xl">
            <DialogHeader>
              <DialogTitle>Turn on Strict Mode?</DialogTitle>
              <DialogDescription>
                Your Sleep to Rise settings will be locked until tomorrow morning. No PIN
                override — an emergency unlock is still available, but it takes 10 minutes.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button variant="ghost" onClick={() => setStrictDialog(false)}>Not now</Button>
              <Button
                onClick={() => {
                  enableStrictMode();
                  setStrictDialog(false);
                  toast.success("Strict Mode on", { description: "Locked until tomorrow morning." });
                }}
              >
                Yes, lock it in
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <InstalledAppPicker
          open={pickerOpen}
          title="Allowed during lock"
          selected={config.allowedApps.map((a) => a.id)}
          lockedIds={ALWAYS_ALLOWED_IDS}
          onClose={() => setPickerOpen(false)}
          onSave={(apps) => {
            update({ allowedApps: apps });
            setPickerOpen(false);
            toast.success("Allowed apps saved");
          }}
        />

        <AnalogClockPicker
          isOpen={clockField !== null}
          title={clockField === "weekend" ? "Weekend bedtime" : "Target sleep time"}
          initialHours={clockInitial[0]}
          initialMinutes={clockInitial[1]}
          onConfirm={(h, m) => {
            const v = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
            if (clockField === "weekend") update({ weekendSleepTime: v });
            else update({ sleepTime: v });
            toast.success("Time updated");
          }}
          onClose={() => setClockField(null)}
        />

        <ChronotypeOnboarding
          open={chronoOpen}
          onOpenChange={(v) => {
            setChronoOpen(v);
            if (!v) update({ chronotypeAnswered: true });
          }}
          onDone={({ chronotype, suggestedSleepTime }) => {
            update({ chronotype, chronotypeAnswered: true, sleepTime: suggestedSleepTime });
            toast.success("Target set", {
              description: `Suggested bedtime ${formatClock(parseHM(suggestedSleepTime))} for a ${chronotype} rhythm.`,
            });
          }}
        />
      </div>
    </AppLayout>
  );
}
