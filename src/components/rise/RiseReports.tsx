/**
 * RiseReports — wake & sleep analytics with a unique "Dawn Dial" identity.
 *
 *  - Wake: a horizon dial that places your average wake time as a sun on a
 *    4 AM → 10 AM dawn axis, a per-day wake timeline (marker position = wake
 *    time), on-time/late/missed colour coding and a trend chip vs the
 *    previous period.
 *  - Sleep: duration bars with rounded caps + quality dots, bedtime chip and
 *    summary rows.
 *
 * Data sources are unchanged: rise_wake_events (+ legacy rise_alarm_logs)
 * and sleep_logs.
 */
import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ChevronLeft,
  ChevronRight,
  Sunrise,
  Moon,
  Flame,
  Calendar as CalendarIcon,
  TrendingUp,
  TrendingDown,
  Minus,
  Star,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import {
  format,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  subWeeks,
  subMonths,
  subDays,
  addDays,
  isSameDay,
  isAfter,
} from 'date-fns';
import { cn } from '@/lib/utils';

type RangeMode = 'daily' | 'weekly' | 'monthly';

type WakeStatus = 'on_time' | 'late' | 'missed' | 'upcoming';

interface WakeDay {
  day: string;
  date: Date | null;
  wakeMinutes: number | null; // minute of day
  status: WakeStatus;
}

interface WakeReport {
  avgWakeMinutes: number | null;
  avgTimeToWake: string;
  totalWakes: number;
  onTimeWakes: number;
  bestDay: string | null;
  latestDay: string | null;
  dailyData: WakeDay[];
}

interface SleepReport {
  avgDuration: string;
  avgBedMinutes: number | null;
  totalNights: number;
  avgQuality: number;
  dailyData: { day: string; minutes: number; quality: number | null }[];
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Dawn axis for the wake dial: 4:00 (240) → 10:00 (600). */
const DAWN_START = 4 * 60;
const DAWN_END = 10 * 60;

const fmtMin = (mins: number) => {
  const total = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
};

export function RiseReports() {
  const { user } = useAuth();

  const [rangeMode, setRangeMode] = useState<RangeMode>('weekly');
  // offset: 0 = current period, 1 = one period back, 2 = two periods back
  const [offset, setOffset] = useState(0);
  const [reportType, setReportType] = useState<'wake' | 'sleep'>('wake');
  const [report, setReport] = useState<WakeReport | null>(null);
  const [prevAvgWake, setPrevAvgWake] = useState<number | null>(null);
  const [sleepReport, setSleepReport] = useState<SleepReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => { setOffset(0); }, [rangeMode]);

  // ── Range computation — offset 0=now, 1=one back, 2=two back ──────────────
  const { rangeStart, rangeEnd, prevStart, prevEnd, rangeLabel } = useMemo(() => {
    const today = new Date();
    const build = (off: number) => {
      if (rangeMode === 'daily') {
        const d = subDays(today, off);
        return { start: startOfDay(d), end: endOfDay(d) };
      }
      if (rangeMode === 'monthly') {
        const m = subMonths(today, off);
        return { start: startOfMonth(m), end: endOfMonth(m) };
      }
      const w = subWeeks(today, off);
      const s = startOfWeek(w, { weekStartsOn: 0 });
      return { start: s, end: endOfWeek(s, { weekStartsOn: 0 }) };
    };

    const cur = build(offset);
    const prev = build(offset + 1);

    let label: string;
    if (rangeMode === 'daily') {
      const d = cur.start;
      label = offset === 0 ? `Today · ${format(d, 'MMM d')}`
        : offset === 1 ? `Yesterday · ${format(d, 'MMM d')}`
        : format(d, 'EEE, MMM d');
    } else if (rangeMode === 'monthly') {
      label = offset === 0 ? `This month · ${format(cur.start, 'MMM yyyy')}`
        : offset === 1 ? `Last month · ${format(cur.start, 'MMM yyyy')}`
        : format(cur.start, 'MMM yyyy');
    } else {
      label = offset === 0
        ? `This week · ${format(cur.start, 'MMM d')} – ${format(cur.end, 'MMM d')}`
        : offset === 1
          ? `Last week · ${format(cur.start, 'MMM d')} – ${format(cur.end, 'MMM d')}`
          : `${format(cur.start, 'MMM d')} – ${format(cur.end, 'MMM d')}`;
    }

    return {
      rangeStart: cur.start,
      rangeEnd: cur.end,
      prevStart: prev.start,
      prevEnd: prev.end,
      rangeLabel: label,
    };
  }, [rangeMode, offset]);

  // ── Wake report fetch (current + previous period in one go) ───────────────
  const fetchWakeReport = async (start: Date, end: Date): Promise<WakeReport> => {
    const empty: WakeReport = {
      avgWakeMinutes: null, avgTimeToWake: '--', totalWakes: 0, onTimeWakes: 0,
      bestDay: null, latestDay: null, dailyData: [],
    };
    if (!user) return empty;
    try {
      const startIso = start.toISOString();
      const endIso = end.toISOString();

      const { data: eventsRaw } = await (supabase as any)
        .from('rise_wake_events')
        .select('woke_at')
        .eq('user_id', user.id)
        .gte('woke_at', startIso)
        .lte('woke_at', endIso)
        .order('woke_at', { ascending: true });

      const { data: legacyRaw } = await supabase
        .from('rise_alarm_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('created_at', startIso)
        .lte('created_at', endIso)
        .order('created_at', { ascending: true });

      const eventRows = ((eventsRaw || []) as { woke_at: string }[]).map((e) => ({
        wokeAt: new Date(e.woke_at),
        minutesLate: null as number | null,
      }));
      const legacyRows = (legacyRaw || [])
        .filter((l: any) => l.actual_wake_time)
        .map((l: any) => ({
          wokeAt: new Date(l.actual_wake_time),
          minutesLate: (l.minutes_late ?? null) as number | null,
        }));

      // De-duplicate by minute bucket
      const seen = new Set<string>();
      const rows: { wokeAt: Date; minutesLate: number | null }[] = [];
      [...eventRows, ...legacyRows].forEach((r) => {
        const k = `${r.wokeAt.getFullYear()}-${r.wokeAt.getMonth()}-${r.wokeAt.getDate()}-${r.wokeAt.getHours()}-${r.wokeAt.getMinutes()}`;
        if (!seen.has(k)) { seen.add(k); rows.push(r); }
      });
      rows.sort((a, b) => a.wokeAt.getTime() - b.wokeAt.getTime());

      const wakeMinutes = rows.map((r) => r.wokeAt.getHours() * 60 + r.wokeAt.getMinutes());
      const avgMinutes = wakeMinutes.length
        ? Math.round(wakeMinutes.reduce((a, b) => a + b, 0) / wakeMinutes.length)
        : null;

      const lateValues = rows.filter((r) => r.minutesLate !== null).map((r) => r.minutesLate as number);
      const avgLate = lateValues.length
        ? lateValues.reduce((a, b) => a + b, 0) / lateValues.length
        : null;

      // Day buckets
      let buckets: WakeDay[] = [];
      if (rangeMode === 'daily') {
        const r = rows[0];
        buckets = [{
          day: format(start, 'EEE'),
          date: start,
          wakeMinutes: r ? r.wokeAt.getHours() * 60 + r.wokeAt.getMinutes() : null,
          status: r ? ((r.minutesLate ?? 0) <= 5 ? 'on_time' : 'late') : 'missed',
        }];
      } else if (rangeMode === 'monthly') {
        const daysInMonth = endOfMonth(start).getDate();
        buckets = Array.from({ length: daysInMonth }, (_, idx) => {
          const date = new Date(start.getFullYear(), start.getMonth(), idx + 1);
          const dayRows = rows.filter((x) => isSameDay(x.wokeAt, date));
          const first = dayRows[0] || null;
          const isFuture = isAfter(startOfDay(date), startOfDay(new Date()));
          const isCurrentDay = isSameDay(date, new Date());
          const calcStatus: WakeStatus = first
            ? ((first.minutesLate ?? 0) <= 5 ? 'on_time' : 'late')
            : (isFuture || isCurrentDay ? 'upcoming' : 'missed');
          return {
            day: String(idx + 1),
            date,
            wakeMinutes: first ? first.wokeAt.getHours() * 60 + first.wokeAt.getMinutes() : null,
            status: calcStatus,
          } as WakeDay;
        });
      } else {
        buckets = DAY_NAMES.map((day, i) => {
          const target = addDays(start, i);
          const dayRows = rows.filter((x) => isSameDay(x.wokeAt, target));
          const first = dayRows[0] || null;
          const isFuture = isAfter(startOfDay(target), startOfDay(new Date()));
          const isCurrentDay = isSameDay(target, new Date());
          const calcStatus: WakeStatus = first
            ? ((first.minutesLate ?? 0) <= 5 ? 'on_time' : 'late')
            : (isFuture || isCurrentDay ? 'upcoming' : 'missed');
          return {
            day,
            date: target,
            wakeMinutes: first ? first.wokeAt.getHours() * 60 + first.wokeAt.getMinutes() : null,
            status: calcStatus,
          } as WakeDay;
        });
      }

      const withTimes = buckets.filter((b) => b.wakeMinutes !== null) as (WakeDay & { wakeMinutes: number })[];
      const best = withTimes.length ? withTimes.reduce((a, b) => (b.wakeMinutes < a.wakeMinutes ? b : a)) : null;
      const latest = withTimes.length ? withTimes.reduce((a, b) => (b.wakeMinutes > a.wakeMinutes ? b : a)) : null;

      return {
        avgWakeMinutes: avgMinutes,
        avgTimeToWake: avgLate !== null
          ? avgLate < 60 ? `${Math.round(avgLate)}m` : `${Math.floor(avgLate / 60)}h ${Math.round(avgLate % 60)}m`
          : '--',
        totalWakes: rows.length,
        onTimeWakes: rows.filter((r) => (r.minutesLate ?? 0) <= 5).length,
        bestDay: best ? `${best.day} · ${fmtMin(best.wakeMinutes)}` : null,
        latestDay: latest ? `${latest.day} · ${fmtMin(latest.wakeMinutes)}` : null,
        dailyData: buckets,
      };
    } catch (e) {
      console.error('Wake report error:', e);
      return empty;
    }
  };

  // ── Sleep report fetch ─────────────────────────────────────────────────────
  const fetchSleepReport = async (start: Date, end: Date): Promise<SleepReport> => {
    const empty: SleepReport = {
      avgDuration: '--', avgBedMinutes: null, totalNights: 0, avgQuality: 0, dailyData: [],
    };
    if (!user) return empty;
    try {
      const { data: logs, error } = await (supabase as any)
        .from('sleep_logs')
        .select('*')
        .eq('user_id', user.id)
        .gte('bed_time', start.toISOString())
        .lte('bed_time', end.toISOString())
        .order('bed_time', { ascending: true });
      if (error) throw error;

      const arr: { bed_time: string; duration_minutes: number | null; quality_rating: number | null }[] = logs || [];

      const durations = arr.map((l) => l.duration_minutes || 0).filter(Boolean);
      const avgMin = durations.length
        ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
        : null;

      const bedMinutes = arr.filter((l) => l.bed_time).map((l) => {
        const d = new Date(l.bed_time);
        return d.getHours() * 60 + d.getMinutes();
      });
      const avgBed = bedMinutes.length
        ? Math.round(bedMinutes.reduce((a, b) => a + b, 0) / bedMinutes.length)
        : null;

      const qualities = arr.map((l) => l.quality_rating || 0).filter(Boolean);
      const avgQ = qualities.length ? qualities.reduce((a, b) => a + b, 0) / qualities.length : 0;

      let buckets: { day: string; minutes: number; quality: number | null }[] = [];
      if (rangeMode === 'daily') {
        const r = arr[0];
        buckets = [{ day: format(start, 'EEE'), minutes: r?.duration_minutes || 0, quality: r?.quality_rating || null }];
      } else if (rangeMode === 'monthly') {
        const daysInMonth = endOfMonth(start).getDate();
        buckets = Array.from({ length: daysInMonth }, (_, idx) => {
          const date = new Date(start.getFullYear(), start.getMonth(), idx + 1);
          const r = arr.find((l) => isSameDay(new Date(l.bed_time), date));
          return { day: String(idx + 1), minutes: r?.duration_minutes || 0, quality: r?.quality_rating || null };
        });
      } else {
        buckets = DAY_NAMES.map((day, i) => {
          const target = addDays(start, i);
          const r = arr.find((l) => isSameDay(new Date(l.bed_time), target));
          return { day, minutes: r?.duration_minutes || 0, quality: r?.quality_rating || null };
        });
      }

      return {
        avgDuration: avgMin !== null ? `${Math.floor(avgMin / 60)}h ${avgMin % 60}m` : '--',
        avgBedMinutes: avgBed,
        totalNights: arr.length,
        avgQuality: Math.round(avgQ * 10) / 10,
        dailyData: buckets,
      };
    } catch (e) {
      console.error('Sleep report error:', e);
      return empty;
    }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setIsLoading(true);
      const [cur, prev] = await Promise.all([
        fetchWakeReport(rangeStart, rangeEnd),
        fetchWakeReport(prevStart, prevEnd),
      ]);
      const sleep = await fetchSleepReport(rangeStart, rangeEnd);
      if (cancelled) return;
      setReport(cur);
      setPrevAvgWake(prev.avgWakeMinutes);
      setSleepReport(sleep);
      setIsLoading(false);
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, rangeStart, rangeEnd]);

  // ── Trend vs previous period ───────────────────────────────────────────────
  const trend = useMemo(() => {
    if (report?.avgWakeMinutes == null || prevAvgWake == null) return null;
    return Math.round(report.avgWakeMinutes - prevAvgWake);
  }, [report, prevAvgWake]);

  const onTimePct = report && report.totalWakes > 0
    ? Math.round((report.onTimeWakes / report.totalWakes) * 100)
    : null;

  /** Sun position on the dawn axis, 0..1 (clamped). */
  const dawnPos = (mins: number | null) => {
    if (mins == null) return null;
    return Math.min(1, Math.max(0, (mins - DAWN_START) / (DAWN_END - DAWN_START)));
  };

  return (
    <div className="space-y-4">
      {/* Range tabs */}
      <Tabs value={rangeMode} onValueChange={(v) => setRangeMode(v as RangeMode)}>
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Period navigator */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setOffset((p) => p + 1)}>
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <span className="flex items-center gap-1.5 text-center text-sm font-medium">
          <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
          {rangeLabel}
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setOffset((p) => p - 1)}
          disabled={offset <= 0}
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>

      {/* Wake / Sleep segmented switch */}
      <div className="flex items-center gap-1 rounded-full border border-border/60 bg-muted/40 p-1">
        {([
          { id: 'wake' as const, label: 'Wake up', Icon: Sunrise },
          { id: 'sleep' as const, label: 'Sleep', Icon: Moon },
        ]).map(({ id, label, Icon }) => {
          const active = reportType === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setReportType(id)}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold transition-colors',
                active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-muted/30 animate-pulse" />
          ))}
        </div>
      )}

      {/* ════════════════════════════ WAKE ════════════════════════════ */}
      {reportType === 'wake' && !isLoading && (
        <>
          {/* Dawn Dial — the signature of this report */}
          <div className="rounded-3xl border border-border/60 bg-card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Your dawn
            </p>
            {report?.avgWakeMinutes != null ? (
              <>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-4xl font-bold tracking-tight text-foreground">
                    {fmtMin(report.avgWakeMinutes)}
                  </span>
                  <span className="text-xs text-muted-foreground">average wake-up</span>
                </div>
                {/* Horizon arc: 4 AM → 10 AM with a sun marker at the average */}
                <div className="relative mt-6 h-24 select-none">
                  <svg viewBox="0 0 200 70" className="absolute inset-0 h-full w-full">
                    <defs>
                      <linearGradient id="dawnGrad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#312e81" />
                        <stop offset="55%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#fbbf24" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M 10 62 A 92 92 0 0 1 190 62"
                      fill="none"
                      stroke="url(#dawnGrad)"
                      strokeWidth="3"
                      strokeLinecap="round"
                      opacity="0.5"
                    />
                    <line x1="4" y1="62" x2="196" y2="62" stroke="currentColor" className="text-border" strokeWidth="1" />
                  </svg>
                  {(() => {
                    const p = dawnPos(report.avgWakeMinutes);
                    if (p == null) return null;
                    const x = 10 + p * 180;
                    const y = 62 - Math.sin(Math.PI * p) * 52;
                    return (
                      <div
                        className="absolute -translate-x-1/2 -translate-y-1/2"
                        style={{ left: `${(x / 200) * 100}%`, top: `${(y / 70) * 100}%` }}
                      >
                        <div className="h-5 w-5 rounded-full bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.65)] ring-2 ring-background" />
                      </div>
                    );
                  })()}
                  <span className="absolute bottom-0 left-0 text-[10px] text-muted-foreground">4 AM</span>
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] text-muted-foreground">7 AM</span>
                  <span className="absolute bottom-0 right-0 text-[10px] text-muted-foreground">10 AM</span>
                </div>
              </>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                No wake-ups recorded in this period yet.
              </p>
            )}

            {/* Trend vs previous period */}
            {trend !== null && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-border/50 bg-muted/30 px-3 py-2">
                {trend < -5 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                ) : trend > 5 ? (
                  <TrendingDown className="h-4 w-4 text-orange-400" />
                ) : (
                  <Minus className="h-4 w-4 text-muted-foreground" />
                )}
                <p className="text-xs text-muted-foreground">
                  {trend <= -5
                    ? `${Math.abs(trend)} min earlier than the previous period — keep it going.`
                    : trend >= 5
                      ? `${trend} min later than the previous period.`
                      : 'About the same as the previous period.'}
                </p>
              </div>
            )}
          </div>

          {/* Per-day wake timeline */}
          <div className="rounded-3xl border border-border/60 bg-card p-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Wake timeline
            </p>
            <div className="flex items-stretch gap-1.5">
              {report?.dailyData.map((day, i) => {
                const p = dawnPos(day.wakeMinutes);
                const isToday = day.date ? isSameDay(day.date, new Date()) : false;
                return (
                  <div key={`${day.day}-${i}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <div className="relative h-24 w-full overflow-hidden rounded-lg bg-muted/30">
                      {/* 5 AM / 9 AM guides */}
                      <div className="absolute left-0 right-0 top-1/4 h-px bg-border/50" />
                      <div className="absolute left-0 right-0 top-3/4 h-px bg-border/50" />
                      {p !== null ? (
                        <div
                          className={cn(
                            'absolute left-1/2 h-2.5 w-2.5 -translate-x-1/2 translate-y-[-50%] rounded-full ring-2 ring-background',
                            day.status === 'on_time'
                              ? 'bg-amber-400'
                              : 'bg-orange-500/70',
                          )}
                          style={{ top: `${20 + p * 60}%` }}
                        />
                      ) : day.status === 'upcoming' ? (
                        <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-muted-foreground/40" />
                      ) : (
                        <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-destructive/60" />
                      )}
                    </div>
                    {rangeMode !== 'monthly' && (
                      <span className={cn(
                        'text-[10px]',
                        isToday ? 'font-bold text-amber-500' : 'text-muted-foreground',
                      )}>
                        {day.day[0]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-end gap-3 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> On time</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-orange-500/70" /> Late</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-destructive/60" /> Missed</span>
              <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full border border-dashed border-muted-foreground/40" /> Upcoming</span>
            </div>
          </div>

          {/* Insight chips */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Star className="h-3.5 w-3.5 text-amber-400" /> Earliest rise
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {report?.bestDay ?? '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" /> Latest rise
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {report?.latestDay ?? '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Flame className="h-3.5 w-3.5 text-orange-400" /> On-time rate
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {onTimePct !== null ? `${onTimePct}%` : '—'}
              </p>
            </div>
            <div className="rounded-2xl border border-border/60 bg-card p-4">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-500" /> Avg. delay
              </p>
              <p className="mt-1.5 text-sm font-semibold text-foreground">
                {report?.avgTimeToWake ?? '—'}
              </p>
            </div>
          </div>
        </>
      )}

      {/* ════════════════════════════ SLEEP ════════════════════════════ */}
      {reportType === 'sleep' && !isLoading && (
        <>
          {/* Hero duration */}
          <div className="rounded-3xl border border-border/60 bg-card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Nights in this period
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <Moon className="h-5 w-5 text-primary" />
              <span className="text-4xl font-bold tracking-tight text-foreground">
                {sleepReport?.avgDuration || '--'}
              </span>
              <span className="text-xs text-muted-foreground">average sleep</span>
            </div>
            {sleepReport?.avgBedMinutes != null && (
              <p className="mt-2 text-xs text-muted-foreground">
                Average bedtime <span className="font-semibold text-foreground">{fmtMin(sleepReport.avgBedMinutes)}</span>
              </p>
            )}
          </div>

          {/* Duration bars with quality dots */}
          <div className="rounded-3xl border border-border/60 bg-card p-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Sleep duration
            </p>
            <div className="flex h-40 items-end justify-between gap-1">
              {sleepReport?.dailyData.map((day, i) => {
                const pct = day.minutes ? Math.min(100, (day.minutes / 540) * 100) : 4;
                const isToday = rangeMode === 'weekly' && i === new Date().getDay();
                return (
                  <div key={`${day.day}-${i}`} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                    <div className="flex h-32 w-full items-end rounded-full bg-muted/30">
                      <div
                        className={cn(
                          'w-full rounded-full transition-all',
                          day.minutes ? 'bg-primary' : 'bg-transparent',
                        )}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    {/* quality dot row */}
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        day.quality == null ? 'bg-transparent' : day.quality >= 4 ? 'bg-emerald-500' : day.quality >= 3 ? 'bg-amber-400' : 'bg-orange-500/70',
                      )}
                    />
                    {rangeMode !== 'monthly' && (
                      <span className={cn('text-[10px]', isToday ? 'font-bold text-primary' : 'text-muted-foreground')}>
                        {day.day[0]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Summary rows */}
          <div className="rounded-3xl border border-border/60 bg-card p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Sleep summary
            </p>
            <div className="flex items-center justify-between rounded-xl bg-muted/30 px-3 py-2.5">
              <span className="text-sm text-muted-foreground">Nights tracked</span>
              <span className="text-sm font-bold text-foreground">{sleepReport?.totalNights || 0}</span>
            </div>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-muted/30 px-3 py-2.5">
              <span className="text-sm text-muted-foreground">Average quality</span>
              <span className="text-sm font-bold text-foreground">
                {sleepReport?.avgQuality ? `${sleepReport.avgQuality}/5` : '--'}
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
