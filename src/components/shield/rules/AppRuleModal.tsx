import React, { useState, useEffect, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import {
  Clock,
  Calendar,
  Zap,
  RotateCcw,
  Hourglass,
  Target,
  MapPin,
  Trash2,
  Eye,
  Check,
  Crown,
  Bell,
  Smartphone,
  Info,
} from 'lucide-react';
import type { InstalledApp } from '@/lib/capacitor/shieldPlugin';
import {
  type SmartAppRule,
  type ConditionType,
  type DayOfWeek,
  ALL_DAYS,
  buildRuleSentence,
} from './types';
import { BlockedScreen } from '@/components/shield/BlockedScreen';

interface AppRuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  app: InstalledApp | null;
  existingRule?: SmartAppRule;
  onSave: (rule: SmartAppRule) => void;
  onDelete?: (packageName: string) => void;
  allApps?: InstalledApp[];
}

const CONDITIONS: { id: ConditionType; label: string; icon: React.ElementType; isPro?: boolean }[] = [
  { id: 'usage_limit', label: 'Usage limit', icon: Clock },
  { id: 'time_intervals', label: 'Time intervals', icon: Calendar },
  { id: 'quick_block', label: 'Quick block', icon: Zap },
  { id: 'launch_count', label: 'Launch count', icon: RotateCcw },
  { id: 'wait_timer', label: 'Wait timer', icon: Hourglass },
  { id: 'goal_based', label: 'Goal based', icon: Target },
  { id: 'location', label: 'Location', icon: MapPin, isPro: true },
];

// Outer wrapper: checks for null BEFORE any hooks run (fixes hook-order error).
// key resets all state when a different app is opened.
export function AppRuleModal(props: AppRuleModalProps) {
  if (!props.app) return null;
  return <AppRuleModalInner key={props.app.packageName} {...props} app={props.app} />;
}

function AppRuleModalInner({
  isOpen,
  onClose,
  app,
  existingRule,
  onSave,
  onDelete,
  allApps = [],
}: AppRuleModalProps & { app: InstalledApp }) {
  const [conditionType, setConditionType] = useState<ConditionType>(
    existingRule?.conditionType || 'usage_limit'
  );
  const [blockLaunch, setBlockLaunch] = useState(existingRule ? existingRule.blockAppLaunch : true);
  const [blockNotifications, setBlockNotifications] = useState(
    existingRule ? existingRule.blockNotifications : false
  );
  const [days, setDays] = useState<DayOfWeek[]>(
    existingRule?.days || ['mon', 'tue', 'wed', 'thu', 'fri']
  );
  const [motivationText, setMotivationText] = useState(
    existingRule?.motivationText ?? 'Take a quiet breath and return to what matters.'
  );

  // Condition 1: Usage limit
  const [usagePeriod, setUsagePeriod] = useState<'daily' | 'hourly'>(
    existingRule?.usagePeriod || 'daily'
  );
  const [usageMinutes, setUsageMinutes] = useState(existingRule?.usageMinutes || 30);

  // Condition 2: Intervals
  const [fullDay, setFullDay] = useState(existingRule?.fullDay || false);
  const [intervals, setIntervals] = useState<{ start: string; end: string }[]>(
    existingRule?.intervals && existingRule.intervals.length > 0
      ? existingRule.intervals
      : [{ start: '09:00', end: '17:00' }]
  );

  // Condition 3: Quick block
  const [quickUnit, setQuickUnit] = useState<'minutes' | 'hours' | 'days'>(
    existingRule?.quickBlockUnit || 'minutes'
  );
  const [quickValue, setQuickValue] = useState(existingRule?.quickBlockValue || 30);

  // Condition 4: Launch count
  const [launchPeriod, setLaunchPeriod] = useState<'daily' | 'hourly'>(
    existingRule?.launchPeriod || 'daily'
  );
  const [maxLaunches, setMaxLaunches] = useState(existingRule?.maxLaunches || 10);

  // Condition 5: Wait timer
  const [spendMinutes, setSpendMinutes] = useState(existingRule?.waitSpendMinutes || 5);
  const [cooldownMinutes, setCooldownMinutes] = useState(existingRule?.waitCooldownMinutes || 30);
  const [waitAdaptive, setWaitAdaptive] = useState(existingRule?.waitAdaptive ?? true);

  // Condition 6: Goal based
  const [goalMinutes, setGoalMinutes] = useState(existingRule?.goalMinutes || 20);
  const [goalBoostApps, setGoalBoostApps] = useState<string[]>(
    existingRule?.goalBoostApps || []
  );

  // Condition 7: Location
  const [placeName, setPlaceName] = useState(existingRule?.locationPlaceName || 'Office');
  const [locationMode, setLocationMode] = useState<'block_here' | 'allow_only_here'>(
    existingRule?.locationMode || 'block_here'
  );

  const [showPreviewBlocked, setShowPreviewBlocked] = useState(false);

  const toggleDay = (day: DayOfWeek) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const draftRule: SmartAppRule = useMemo(
    () => ({
      packageName: app.packageName,
      appName: app.appName,
      enabled: true,
      blockAppLaunch: blockLaunch,
      blockNotifications: blockNotifications,
      days,
      motivationText,
      conditionType,
      usagePeriod,
      usageMinutes,
      fullDay,
      intervals,
      quickBlockUnit: quickUnit,
      quickBlockValue: quickValue,
      launchPeriod,
      maxLaunches,
      waitSpendMinutes: spendMinutes,
      waitCooldownMinutes: cooldownMinutes,
      waitAdaptive,
      goalMinutes,
      goalBoostApps,
      locationPlaceName: placeName,
      locationMode,
      createdAt: existingRule?.createdAt || Date.now(),
      updatedAt: Date.now(),
    }),
    [
      app,
      blockLaunch,
      blockNotifications,
      days,
      motivationText,
      conditionType,
      usagePeriod,
      usageMinutes,
      fullDay,
      intervals,
      quickUnit,
      quickValue,
      launchPeriod,
      maxLaunches,
      spendMinutes,
      cooldownMinutes,
      waitAdaptive,
      goalMinutes,
      goalBoostApps,
      placeName,
      locationMode,
      existingRule,
    ]
  );

  const liveSentence = useMemo(() => buildRuleSentence(draftRule), [draftRule]);
  const isValid = (blockLaunch || blockNotifications) && days.length > 0;

  const handleSave = () => {
    if (!isValid) return;
    onSave(draftRule);
    onClose();
  };

  const handleDelete = () => {
    if (onDelete) {
      onDelete(app.packageName);
    }
    onClose();
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md w-[95vw] max-h-[90vh] overflow-y-auto p-0 gap-0 rounded-2xl bg-card text-foreground border-border">
          {/* Header */}
          <DialogHeader className="p-4 pb-2 bg-card border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                  <span>Smart Rule</span>
                  <Badge variant="outline" className="border-primary text-primary bg-primary/10 text-xs font-semibold">
                    {app.appName}
                  </Badge>
                </DialogTitle>
                <p className="text-[11px] text-muted-foreground truncate mt-0.5 max-w-[260px]">
                  {app.packageName}
                </p>
              </div>
            </div>
          </DialogHeader>

          <div className="p-4 space-y-4">
            {/* Live Plain-Language Sentence Banner */}
            <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 shadow-sm">
              <div className="flex items-center gap-1.5 mb-1 text-primary text-[11px] font-bold uppercase tracking-wider">
                <Info className="h-3.5 w-3.5" />
                <span>Active Rule Sentence</span>
              </div>
              <p className="text-xs font-medium text-foreground leading-relaxed">
                "{liveSentence}"
              </p>
            </div>

            {/* 1. Condition Selector (7 conditions) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                1. Choose Condition
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CONDITIONS.map((c) => {
                  const Icon = c.icon;
                  const isSelected = conditionType === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setConditionType(c.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-card text-foreground border-border hover:bg-muted/40'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-primary-foreground' : 'text-primary'}`} />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate flex items-center gap-1">
                          {c.label}
                          {c.isPro && (
                            <Crown className={`h-2.5 w-2.5 ${isSelected ? 'text-warning' : 'text-warning'}`} />
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Condition Specific Controls Card */}
            <div className="p-3.5 bg-card rounded-xl border border-border space-y-3">
              {/* CONDITION 1: USAGE LIMIT */}
              {conditionType === 'usage_limit' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Reset Cycle</span>
                    <div className="flex bg-card p-0.5 rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => setUsagePeriod('daily')}
                        className={`text-xs px-2.5 py-1 rounded-md font-medium transition ${
                          usagePeriod === 'daily' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'
                        }`}
                      >
                        Daily
                      </button>
                      <button
                        type="button"
                        onClick={() => setUsagePeriod('hourly')}
                        className={`text-xs px-2.5 py-1 rounded-md font-medium transition ${
                          usagePeriod === 'hourly' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'
                        }`}
                      >
                        Hourly
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs text-muted-foreground">Time Allowed</span>
                      <span className="text-xs font-bold text-primary">{usageMinutes} minutes</span>
                    </div>
                    <div className="flex gap-1.5 mb-2">
                      {[15, 30, 45, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setUsageMinutes(m)}
                          className={`flex-1 py-1 text-xs rounded-lg border font-medium ${
                            usageMinutes === m
                              ? 'bg-primary/10 border-primary text-primary'
                              : 'bg-card border-border text-muted-foreground'
                          }`}
                        >
                          {m}m {m > 30 && <span className="text-[10px] text-warning font-bold">★</span>}
                        </button>
                      ))}
                    </div>
                    <Slider
                      value={[usageMinutes]}
                      min={5}
                      max={180}
                      step={5}
                      onValueChange={([val]) => setUsageMinutes(val)}
                      className="py-1"
                    />
                    {usageMinutes > 30 && (
                      <p className="text-[10px] text-warning mt-1 flex items-center gap-1">
                        <Crown className="h-3 w-3" /> Limits over 30 mins are part of Pro.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* CONDITION 2: TIME INTERVALS */}
              {conditionType === 'time_intervals' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Full Day Lock</p>
                      <p className="text-[10px] text-muted-foreground">Block 24 hours on active days</p>
                    </div>
                    <Switch checked={fullDay} onCheckedChange={setFullDay} />
                  </div>

                  {!fullDay && (
                    <div className="space-y-2 pt-1 border-t border-border">
                      <span className="text-xs font-semibold text-muted-foreground">Active Time Ranges</span>
                      {intervals.map((inv, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <Input
                            type="time"
                            value={inv.start}
                            onChange={(e) =>
                              setIntervals(
                                intervals.map((x, i) => (i === idx ? { ...x, start: e.target.value } : x))
                              )
                            }
                            className="h-8 text-xs bg-muted/40"
                          />
                          <span className="text-xs text-muted-foreground">to</span>
                          <Input
                            type="time"
                            value={inv.end}
                            onChange={(e) =>
                              setIntervals(
                                intervals.map((x, i) => (i === idx ? { ...x, end: e.target.value } : x))
                              )
                            }
                            className="h-8 text-xs bg-muted/40"
                          />
                          {intervals.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setIntervals(intervals.filter((_, i) => i !== idx))}
                              className="text-destructive p-1"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setIntervals([...intervals, { start: '18:00', end: '22:00' }])}
                        className="w-full text-xs h-7 border-dashed border-primary text-primary"
                      >
                        + Add Another Time Range
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* CONDITION 3: QUICK BLOCK */}
              {conditionType === 'quick_block' && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-foreground">Block Duration</span>
                    <div className="flex bg-card p-0.5 rounded-lg border border-border">
                      {(['minutes', 'hours', 'days'] as const).map((u) => (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setQuickUnit(u)}
                          className={`text-[11px] px-2 py-0.5 rounded font-medium capitalize ${
                            quickUnit === u ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground'
                          }`}
                        >
                          {u}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {[15, 30, 45, 60, 120].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setQuickValue(val)}
                        className={`flex-1 py-1 text-xs rounded-lg border font-medium ${
                          quickValue === val
                            ? 'bg-primary/10 border-primary text-primary'
                            : 'bg-card border-border text-muted-foreground'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      min={1}
                      max={999}
                      value={quickValue}
                      onChange={(e) => setQuickValue(Number(e.target.value) || 1)}
                      className="h-8 text-xs w-24 bg-muted/40"
                    />
                    <span className="text-xs text-muted-foreground">{quickUnit} starting immediately</span>
                  </div>
                </div>
              )}

              {/* CONDITION 4: LAUNCH COUNT */}
              {conditionType === 'launch_count' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Reset Period</span>
                    <div className="flex bg-card p-0.5 rounded-lg border border-border">
                      <button
                        type="button"
                        onClick={() => setLaunchPeriod('daily')}
                        className={`text-xs px-2.5 py-1 rounded-md font-medium transition ${
                          launchPeriod === 'daily' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Per Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setLaunchPeriod('hourly')}
                        className={`text-xs px-2.5 py-1 rounded-md font-medium transition ${
                          launchPeriod === 'hourly' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        Per Hour
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs text-muted-foreground">Max Launches</span>
                      <span className="text-xs font-bold text-primary">{maxLaunches} opens</span>
                    </div>
                    <div className="flex gap-1.5 mb-2">
                      {[3, 5, 10, 20].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setMaxLaunches(cnt)}
                          className={`flex-1 py-1 text-xs rounded-lg border font-medium ${
                            maxLaunches === cnt
                              ? 'bg-primary/10 border-primary text-primary'
                              : 'bg-card border-border text-muted-foreground'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CONDITION 5: WAIT TIMER */}
              {conditionType === 'wait_timer' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Spend Limit</span>
                      <span className="font-bold text-primary">{spendMinutes} min</span>
                    </div>
                    <Slider
                      value={[spendMinutes]}
                      min={1}
                      max={30}
                      step={1}
                      onValueChange={([v]) => setSpendMinutes(v)}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Cooldown Lock</span>
                      <span className="font-bold text-primary">{cooldownMinutes} min</span>
                    </div>
                    <Slider
                      value={[cooldownMinutes]}
                      min={5}
                      max={120}
                      step={5}
                      onValueChange={([v]) => setCooldownMinutes(v)}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-border">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Adaptive Cooldown</p>
                      <p className="text-[10px] text-muted-foreground">Shorter wait if you stay away</p>
                    </div>
                    <Switch checked={waitAdaptive} onCheckedChange={setWaitAdaptive} />
                  </div>
                </div>
              )}

              {/* CONDITION 6: GOAL BASED */}
              {conditionType === 'goal_based' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Required Time in Boost Apps</span>
                      <span className="font-bold text-primary">{goalMinutes} min</span>
                    </div>
                    <Slider
                      value={[goalMinutes]}
                      min={5}
                      max={90}
                      step={5}
                      onValueChange={([v]) => setGoalMinutes(v)}
                    />
                  </div>

                  <div>
                    <span className="text-xs font-semibold text-foreground block mb-1">Select Boost Apps:</span>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1 bg-muted/40 rounded-lg border border-border">
                      {allApps.length === 0 ? (
                        <p className="text-[11px] text-muted-foreground">No other apps found.</p>
                      ) : (
                        allApps.slice(0, 15).map((a) => {
                          const selected = goalBoostApps.includes(a.packageName);
                          return (
                            <button
                              key={a.packageName}
                              type="button"
                              onClick={() => {
                                setGoalBoostApps((prev) =>
                                  selected
                                    ? prev.filter((p) => p !== a.packageName)
                                    : [...prev, a.packageName]
                                );
                              }}
                              className={`text-[10px] px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                                selected
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'bg-card text-muted-foreground border-border'
                              }`}
                            >
                              {selected && <Check className="h-2.5 w-2.5" />}
                              {a.appName}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* CONDITION 7: LOCATION (PRO) */}
              {conditionType === 'location' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">Named Location</span>
                    <Badge className="bg-warning text-primary-foreground text-[10px] flex items-center gap-1">
                      <Crown className="h-3 w-3" /> Pro Feature
                    </Badge>
                  </div>
                  <Input
                    placeholder="e.g. Office, Home, Campus"
                    value={placeName}
                    onChange={(e) => setPlaceName(e.target.value)}
                    className="h-8 text-xs bg-muted/40"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setLocationMode('block_here')}
                      className={`flex-1 py-1.5 text-xs rounded-lg border font-medium ${
                        locationMode === 'block_here'
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'bg-card border-border text-muted-foreground'
                      }`}
                    >
                      Block at this location
                    </button>
                    <button
                      type="button"
                      onClick={() => setLocationMode('allow_only_here')}
                      className={`flex-1 py-1.5 text-xs rounded-lg border font-medium ${
                        locationMode === 'allow_only_here'
                          ? 'bg-primary/10 border-primary text-primary'
                          : 'bg-card border-border text-muted-foreground'
                      }`}
                    >
                      Allow only here
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. What to block */}
            <div className="p-3.5 bg-card rounded-xl border border-border space-y-2.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                2. What to Block
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBlockLaunch(!blockLaunch)}
                  className={`p-2 rounded-xl border flex items-center gap-2 text-left ${
                    blockLaunch
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-muted/40 border-border text-muted-foreground'
                  }`}
                >
                  <Smartphone className="h-4 w-4 shrink-0" />
                  <div className="text-xs font-semibold">App Launch</div>
                </button>
                <button
                  type="button"
                  onClick={() => setBlockNotifications(!blockNotifications)}
                  className={`p-2 rounded-xl border flex items-center gap-2 text-left ${
                    blockNotifications
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-muted/40 border-border text-muted-foreground'
                  }`}
                >
                  <Bell className="h-4 w-4 shrink-0" />
                  <div className="text-xs font-semibold">Notifications</div>
                </button>
              </div>
            </div>

            {/* 3. Active Days */}
            <div className="p-3.5 bg-card rounded-xl border border-border space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  3. Active Days
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDays(['mon', 'tue', 'wed', 'thu', 'fri'])}
                    className="text-[10px] text-primary font-semibold hover:underline"
                  >
                    Weekdays
                  </button>
                  <button
                    type="button"
                    onClick={() => setDays([...ALL_DAYS])}
                    className="text-[10px] text-primary font-semibold hover:underline"
                  >
                    All Days
                  </button>
                </div>
              </div>
              <div className="flex justify-between gap-1">
                {ALL_DAYS.map((d) => {
                  const isSelected = days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(d)}
                      className={`h-8 w-8 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                        isSelected
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'bg-muted/40 border border-border text-muted-foreground'
                      }`}
                    >
                      {d[0].toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Motivational Note */}
            <div className="p-3.5 bg-card rounded-xl border border-border space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                4. Motivational Note on Block Screen
              </label>
              <Input
                value={motivationText}
                onChange={(e) => setMotivationText(e.target.value)}
                placeholder="e.g. You wanted to finish reading today."
                className="h-9 text-xs bg-muted/40"
              />
            </div>

            {/* Preview Simulator Action */}
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowPreviewBlocked(true)}
              className="w-full text-xs h-9 border-primary/40 text-primary hover:bg-primary/10 flex items-center justify-center gap-1.5"
            >
              <Eye className="h-4 w-4" /> Try Block Screen Simulation
            </Button>
          </div>

          {/* Sticky Actions Footer */}
          <div className="p-3 bg-card border-t border-border flex items-center gap-2">
            {existingRule && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className="text-destructive hover:bg-destructive/10 h-10 px-3"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1 h-10 text-xs border-border"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!isValid}
              onClick={handleSave}
              className="flex-1 h-10 text-xs bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
            >
              Save Rule
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Block Screen Simulator Modal */}
      {showPreviewBlocked && (
        <div className="fixed inset-0 z-[100] bg-black/80 flex items-center justify-center p-2">
          <div className="relative w-full max-w-sm h-[85vh] bg-background rounded-3xl overflow-hidden shadow-2xl border border-border">
            <BlockedScreen
              appName={app.appName}
              onClose={() => setShowPreviewBlocked(false)}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowPreviewBlocked(false)}
              className="absolute top-4 right-4 z-50 text-xs shadow-md bg-card text-foreground"
            >
              Exit Preview
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
