import { ShieldPlugin } from '@/lib/capacitor/shieldPlugin';
/**
 * ============================================================================
 * SEALED HOURS — the store (React context + localStorage + virtual clock)
 * ============================================================================
 * One provider owns every value the prototype needs:
 *   • `now`      — a virtual clock. At 1x it tracks real time; the Demo panel
 *                  can speed it up (60x / 600x) so 8-hour seals finish in
 *                  seconds. Every timestamp persisted by sessions stays an
 *                  absolute epoch value, so history survives reloads.
 *   • `state`    — the SealedState shape from types.ts, persisted under one
 *                  localStorage key and seeded on first run.
 *   • actions    — seal / end / request key / emergency / extend / profiles.
 *
 * This is an OFFLINE PROTOTYPE: no real blocking, no backend, no money.
 * ============================================================================
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppItem,
  EndReason,
  Group,
  Member,
  Profile,
  SealedDraft,
  SealedState,
  SealedStats,
  SealedView,
  Session,
  SessionOptions,
  Strength,
  UserSettings,
} from './types';
import {
  ALL_MEMBERS,
  MOCK_APPS,
  MOCK_GROUPS,
  SEED_PROFILES,
  SEED_SESSIONS,
  SEED_STATS,
} from './seed';
import { defaultOptions } from './copy';
import {
  dayKey,
  earnedSoFar,
  LOCKED_APP_CAP,
  MAX_TOTAL_MIN,
  potentialPoints,
  PLEDGE_UNLOCK_SCORE,
  round1,
  STAKE_MIN,
  stakeMax,
} from './points';

const STORAGE_KEY = 'sealed_hours_v1';
const CLOCK_KEY = 'sealed_hours_clock_v1';

/** Demo clock speeds. */
export type Speed = 1 | 60 | 600;

/** A key-holder release request, shown in the Key holder view. */
interface KeyRequest {
  at: number;
  reason: string;
  note: string;
}

/* ------------------------------------------------------------------- state */

const emptyStats: SealedStats = {
  keepScore: 0,
  streakDays: 0,
  savedMinutes: 0,
  guardianPoints: 0,
  lastKeptDay: null,
};

const defaultSettings: UserSettings = {
  showBrokenToGroup: true,
  hideDemo: false,
  showSealedSection: true,
};

const seedState = (): SealedState => ({
  stats: { ...SEED_STATS },
  sessions: [...SEED_SESSIONS],
  profiles: SEED_PROFILES.map((p) => ({ ...p })),
  active: null,
  settings: { ...defaultSettings },
  badges: [],
  triedApps: {},
});

const loadState = (): SealedState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SealedState;
      // Merge in fields added later so old saves keep working.
      return { ...seedState(), ...parsed, settings: { ...defaultSettings, ...parsed.settings } };
    }
  } catch {
    /* corrupted save — fall through to seed */
  }
  return seedState();
};

/* ------------------------------------------------------------------ clock */

interface ClockSave {
  /** How far the virtual clock has drifted ahead of real time (ms). */
  offsetMs: number;
  speed: Speed;
  /** Last virtual time we persisted — never rewind below it after reload. */
  lastVirtual: number;
}

const loadClock = (): ClockSave => {
  try {
    const raw = localStorage.getItem(CLOCK_KEY);
    if (raw) return JSON.parse(raw) as ClockSave;
  } catch {
    /* ignore */
  }
  return { offsetMs: 0, speed: 1, lastVirtual: 0 };
};

/* --------------------------------------------------------------- provider */

export interface SealedResultInfo {
  session: Session;
}

interface SealedContextValue {
  /** Virtual clock (ms epoch). Use this for every "now" in Sealed Hours. */
  now: number;
  speed: Speed;
  setSpeed: (s: Speed) => void;
  /** Jump the clock so only ~10 virtual seconds remain of the active session. */
  skipToLastTenSeconds: () => void;

  state: SealedState;
  apps: AppItem[];
  groups: Group[];
  /** Every mock friend who can hold a Trusted Key. */
  members: Member[];
  memberName: (id: string | null) => string;

  /* navigation between overlay views */
  view: SealedView;
  open: (v: SealedView) => void;
  back: () => void;
  openHistoryId: string | null;
  setOpenHistoryId: (id: string | null) => void;

  /* session lifecycle */
  draft: SealedDraft;
  setDraft: React.Dispatch<React.SetStateAction<SealedDraft>>;
  startSession: (d: SealedDraft) => void;
  endSession: (reason: EndReason, extra?: { releasedBy?: string }) => void;
  extend: () => void;
  useEmergency: () => boolean;
  resealEmergency: () => void;
  emergencyOpen: boolean;

  /* key-holder flow */
  pendingRequest: KeyRequest | null;
  lastRequestAt: number | null;
  requestKey: (reason: string, note: string) => 'sent' | 'cooldown' | 'no-tries' | 'no-key';
  approveKey: () => void;
  declineKey: () => void;
  sessionCode: string | null;
  verifyCode: (code: string) => boolean;

  /* app interactions */
  trySealedApp: (appId: string) => void;
  clearSealedPeek: () => void;
  sealedPeek: { appId: string; waitUntil: number } | null;
  addPeekedToAllowed: () => void;
  startBudgetUse: (appId: string) => void;
  stopBudgetUse: () => void;
  budgetUsing: string | null;

  /* profiles */
  saveProfile: (name: string) => void;
  loadProfile: (id: string) => void;
  deleteProfile: (id: string) => void;

  setSetting: <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => void;

  /* demo actions */
  tamper: (kind: 'force_stop' | 'accessibility' | 'uninstall') => void;
  setKeepScore: (n: number) => void;
  resetAll: () => void;
}

const Ctx = createContext<SealedContextValue | null>(null);

export const useSealed = (): SealedContextValue => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSealed must be used inside <SealedProvider>');
  return v;
};

const newCode = (): string => String(Math.floor(100000 + Math.random() * 900000));

const emptyDraft: SealedDraft = {
  durationMin: 120,
  presetName: 'Ember',
  strength: 'open',
  stake: 0,
  allowedAppIds: [],
  tier1Toggles: { phone: true, contacts: true, sms: true, clock: true, emergency: true },
  appBudgets: {},
  keyHolderId: null,
  options: { ...defaultOptions },
  groupId: null,
};

export function SealedProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SealedState>(loadState);
  const clock0 = useRef(loadClock()).current;
  // The virtual clock: real time plus an accumulated offset that grows with speed.
  const [offsetMs, setOffsetMs] = useState(clock0.offsetMs);
  const [speed, setSpeedRaw] = useState<Speed>(clock0.speed);
  const [view, setView] = useState<SealedView>(null);
  const [viewStack, setViewStack] = useState<SealedView[]>([]);
  const [openHistoryId, setOpenHistoryId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SealedDraft>(emptyDraft);
  const [sealedPeek, setSealedPeek] = useState<{ appId: string; waitUntil: number } | null>(null);
  const [budgetUsing, setBudgetUsing] = useState<string | null>(null);

  const now = Date.now() + offsetMs;
  const nowRef = useRef(now);
  nowRef.current = now;

  /* ---- clock ticking: advance the offset by (real delta × speed) ---- */
  useEffect(() => {
    let last = Date.now();
    const t = window.setInterval(() => {
      const real = Date.now();
      const delta = real - last;
      last = real;
      setOffsetMs((o) => o + delta * speed);
    }, 250);
    return () => window.clearInterval(t);
  }, [speed]);

  /* ---- persistence (debounced by React batching; cheap JSON) ---- */
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full — prototype keeps running in memory */
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CLOCK_KEY,
        JSON.stringify({ offsetMs, speed, lastVirtual: Date.now() + offsetMs } satisfies ClockSave),
      );
    } catch {
      /* ignore */
    }
  }, [offsetMs, speed]);

  /* ---------------- derived ---------------- */
  const active = state.active;
  const emergencyOpen = !!active?.emergencyUntil && nowRef.current < active.emergencyUntil;

  /* ---------------- session completion watcher ----------------
     Fires when the virtual clock passes the session end: the seal is KEPT. */
  const finalizeRef = useRef<(reason: EndReason, extra?: { releasedBy?: string }) => void>(() => {});
  useEffect(() => {
    if (!active || active.status !== 'active') return;
    if (emergencyOpen) return; // an open emergency window pauses the countdown
    if (nowRef.current >= active.endsAt) finalizeRef.current('completed');
  });

  const patchActive = useCallback((fn: (s: Session) => Session) => {
    setState((st) =>
      st.active ? { ...st, active: fn(st.active), sessions: st.sessions } : st,
    );
  }, []);

  const logEvent = (s: Session, label: string, at: number): Session => ({
    ...s,
    events: [...s.events, { at, label }].slice(-40),
  });

  /* ---------------- end / finalize ---------------- */
  const endSession = useCallback(
    (reason: EndReason, extra?: { releasedBy?: string }) => {
      setState((st) => {
        // 🛡️ Sync with Android Native Shield Stopping
        ShieldPlugin.stopSeal({
          completed: reason === 'completed',
        }).catch((err) => console.warn('[Sealed] Native seal stop error:', err));

        const s = st.active;
        if (!s || s.status !== 'active') return st;
        const finished = nowRef.current;
        const dur = st.stats.streakDays;

        let earned = 0;
        let nextStats = { ...st.stats };
        let badges = [...st.badges];

        const frac = Math.max(0, Math.min(1, (finished - s.startedAt) / (s.endsAt - s.startedAt || 1)));

        if (reason === 'completed') {
          earned = potentialPoints(s, dur);
          // Streak: consecutive days with a kept seal.
          const today = dayKey(finished);
          if (nextStats.lastKeptDay !== today) {
            const y = new Date(finished - 86400000);
            const yesterday = `${y.getFullYear()}-${y.getMonth()}-${y.getDate()}`;
            nextStats.streakDays =
              nextStats.lastKeptDay === yesterday ? nextStats.streakDays + 1 : 1;
            nextStats.lastKeptDay = today;
          }
          nextStats.savedMinutes += s.durationMin;
          nextStats.keepScore += earned;
          if (!badges.includes('first-spark')) badges.push('first-spark');
          if (s.durationMin >= 1440 && !badges.includes('first-vault')) badges.push('first-vault');
          if (nextStats.streakDays >= 7 && !badges.includes('streak-7')) badges.push('streak-7');
          if (s.groupId && !badges.includes('group-keeper')) badges.push('group-keeper');
        } else if (reason === 'left_open') {
          // Open seal: half of what accrued is yours, streak survives.
          earned = round1(earnedSoFar(s, finished, dur) * 0.5);
          nextStats.keepScore += earned;
        } else if (reason === 'released') {
          earned = round1(earnedSoFar(s, finished, dur) * 0.5);
          nextStats.keepScore += earned;
        } else if (reason === 'left_pledge') {
          earned = -s.stake; // stake is gone
          nextStats.keepScore = Math.max(0, nextStats.keepScore - s.stake);
          nextStats.streakDays = 0;
          nextStats.lastKeptDay = null;
        } else {
          // Tampering — Locked/Pledge seals cannot survive it.
          earned = 0;
          if (s.strength === 'pledge') {
            nextStats.keepScore = Math.max(0, nextStats.keepScore - s.stake);
          }
          nextStats.streakDays = 0;
          nextStats.lastKeptDay = null;
        }

        const status: Session['status'] =
          reason === 'completed'
            ? 'kept'
            : reason === 'left_open'
            ? 'ended_early'
            : reason === 'released'
            ? 'released'
            : 'broken';

        const ended: Session = {
          ...logEvent(s, reason === 'completed' ? 'Kept to the end' : 'Ended', finished),
          status,
          pointsEarned: Math.max(0, round1(earned)),
          endReason: reason,
          releasedByName: extra?.releasedBy,
          label: s.label,
        };

        return {
          ...st,
          active: null,
          sessions: [ended, ...st.sessions],
          stats: nextStats,
          badges,
        };
      });
      setSpeedRaw(1); // results always play at real speed
    },
    [],
  );
  finalizeRef.current = endSession;

  /* ---------------- seal it ---------------- */
  const startSession = useCallback(
    (d: SealedDraft) => {
      const t = nowRef.current;
      const s: Session = {
        id: `sealed-${t}`,
        startedAt: t,
        endsAt: t + d.durationMin * 60000,
        durationMin: d.durationMin,
        strength: d.strength,
        stake: d.strength === 'pledge' ? Math.max(STAKE_MIN, d.stake) : 0,
        allowedAppIds: [...d.allowedAppIds],
        tier1Toggles: { ...d.tier1Toggles },
        appBudgets: { ...d.appBudgets },
        keyHolderId: d.keyHolderId,
        keyReleasesUsed: 0,
        groupId: d.groupId,
        groupStatuses: d.groupId
          ? Object.fromEntries(
              (MOCK_GROUPS.find((g) => g.id === d.groupId)?.members ?? [])
                .filter((m) => !m.id.startsWith('me-'))
                .map((m) => [m.id, 'pending' as const]),
            )
          : {},
        options: { ...d.options },
        emergencyUsesLeft: d.options.emergencyUsesMax,
        emergencyUsedCount: 0,
        status: 'active',
        pointsEarned: 0,
        extendedMin: 0,
        triedSealed: {},
        budgetUsed: {},
        events: [{ at: t, label: 'Sealed' }],
        label: `${d.presetName} · ${durationShort(d.durationMin)}`,
      };
      // 🛡️ Sync with Android Native Shield Blocking
      ShieldPlugin.startSeal({
        durationMinutes: d.durationMin,
        allowedApps: d.allowedAppIds,
        strength: d.strength,
      }).catch((err) => console.warn('[Sealed] Native seal start error:', err));
      setState((st) => ({ ...st, active: s }));
      setDraft(emptyDraft);
      setView('session');
    },
    [],
  );

  /* ---------------- extend ---------------- */
  const extend = useCallback(() => {
    patchActive((s) => {
      const total = s.durationMin + 15;
      if (total > MAX_TOTAL_MIN || s.endsAt + 60000 * 15 > nowRef.current + MAX_TOTAL_MIN * 60000) return s;
      return logEvent(
        {
          ...s,
          endsAt: s.endsAt + 60000 * 15,
          durationMin: s.durationMin + 15,
          extendedMin: s.extendedMin + 15,
        },
        'Extended +15m',
        nowRef.current,
      );
    });
  }, [patchActive]);

  /* ---------------- emergency ---------------- */
  const useEmergency = useCallback((): boolean => {
    let ok = false;
    patchActive((s) => {
      if (s.emergencyUsesLeft <= 0 || s.emergencyUntil) return s;
      ok = true;
      return logEvent(
        {
          ...s,
          emergencyUsesLeft: s.emergencyUsesLeft - 1,
          emergencyUsedCount: s.emergencyUsedCount + 1,
          emergencyUntil: nowRef.current + s.options.emergencyMinutes * 60000,
        },
        `Emergency use ${s.emergencyUsedCount + 1}`,
        nowRef.current,
      );
    });
    return ok;
  }, [patchActive]);

  const resealEmergency = useCallback(() => {
    patchActive((s) => ({ ...s, emergencyUntil: undefined }));
  }, [patchActive]);

  /* ---------------- key holder ---------------- */
  const [pendingRequest, setPendingRequest] = useState<KeyRequest | null>(null);
  const [lastRequestAt, setLastRequestAt] = useState<number | null>(null);
  const [sessionCode, setSessionCode] = useState<string | null>(null);

  const requestKey = useCallback(
    (reason: string, note: string): 'sent' | 'cooldown' | 'no-tries' | 'no-key' => {
      const s = state.active;
      if (!s) return 'no-key';
      if (!s.keyHolderId) return 'no-key';
      if (s.keyReleasesUsed >= 2) return 'no-tries';
      if (lastRequestAt && nowRef.current - lastRequestAt < 5 * 60000) return 'cooldown';
      setPendingRequest({ at: nowRef.current, reason, note });
      setLastRequestAt(nowRef.current);
      patchActive((x) => ({ ...x, keyReleasesUsed: x.keyReleasesUsed + 1 }));
      return 'sent';
    },
    [state.active, lastRequestAt, patchActive],
  );

  const approveKey = useCallback(() => {
    const s = state.active;
    const holder = memberNameOf(s?.keyHolderId ?? null);
    setPendingRequest(null);
    if (s) {
      setState((st) => ({
        ...st,
        stats: {
          ...st.stats,
          guardianPoints: st.stats.guardianPoints + 2,
        },
        badges: st.badges.includes('guardian') ? st.badges : [...st.badges, 'guardian'],
      }));
    }
    endSession('released', { releasedBy: holder });
  }, [state.active, endSession]);

  const declineKey = useCallback(() => {
    setPendingRequest(null);
  }, []);

  const verifyCode = useCallback(
    (code: string): boolean => {
      if (!sessionCode || code.trim() !== sessionCode) return false;
      const holder = memberNameOf(state.active?.keyHolderId ?? null);
      setSessionCode(null);
      endSession('released', { releasedBy: holder });
      return true;
    },
    [sessionCode, state.active, endSession],
  );

  /* ---------------- sealed-app interactions ---------------- */
  const trySealedApp = useCallback(
    (appId: string) => {
      setState((st) => {
        const triedA = { ...st.triedApps, [appId]: (st.triedApps[appId] || 0) + 1 };
        if (st.active) {
          const a = st.active;
          return {
            ...st,
            triedApps: triedA,
            active: { ...a, triedSealed: { ...a.triedSealed, [appId]: (a.triedSealed[appId] || 0) + 1 } },
          };
        }
        return { ...st, triedApps: triedA };
      });
      setSealedPeek({ appId, waitUntil: nowRef.current + 120000 }); // the 2-minute gate
    },
    [],
  );

  const addPeekedToAllowed = useCallback(() => {
    const appId = sealedPeek?.appId;
    setSealedPeek(null);
    if (!appId) return;
    patchActive((s) => {
      if (s.allowedAppIds.includes(appId)) return s;
      if (s.strength === 'locked' && s.allowedAppIds.length >= LOCKED_APP_CAP) return s;
      return { ...s, allowedAppIds: [...s.allowedAppIds, appId] };
    });
  }, [sealedPeek, patchActive]);

  /* Budgeted apps consume one virtual minute every 2 real seconds while open. */
  useEffect(() => {
    if (!budgetUsing || !state.active) return;
    const t = window.setInterval(() => {
      const appId = budgetUsing;
      setState((st) => {
        if (!st.active) return st;
        const budget = st.active.appBudgets[appId] || 0;
        const used = { ...st.active.budgetUsed, [appId]: (st.active.budgetUsed[appId] || 0) + 1 };
        const a = { ...st.active, budgetUsed: used };
        // Budget exhausted → the app seals itself again.
        if (budget > 0 && (used[appId] || 0) >= budget) {
          setBudgetUsing(null);
        }
        return { ...st, active: a };
      });
    }, 2000);
    return () => window.clearInterval(t);
  }, [budgetUsing, state.active?.id]);

  /* ---------------- profiles ---------------- */
  const saveProfile = useCallback(
    (name: string) => {
      const d = draft;
      setState((st) => ({
        ...st,
        profiles: [
          ...st.profiles.filter((p) => p.name !== name),
          { id: `p-${Date.now()}`, name, allowedAppIds: [...d.allowedAppIds], tier1Toggles: { ...d.tier1Toggles } },
        ],
      }));
    },
    [draft],
  );

  const loadProfile = useCallback((id: string) => {
    setState((st) => {
      const p = st.profiles.find((x) => x.id === id);
      if (!p) return st;
      setDraft((d) => ({ ...d, allowedAppIds: [...p.allowedAppIds], tier1Toggles: { ...p.tier1Toggles } }));
      return st;
    });
  }, []);

  const deleteProfile = useCallback((id: string) => {
    setState((st) => ({ ...st, profiles: st.profiles.filter((p) => p.id !== id) }));
  }, []);

  const setSetting = useCallback(
    <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
      setState((st) => ({ ...st, settings: { ...st.settings, [key]: value } }));
    },
    [],
  );

  /* ---------------- demo ---------------- */
  const setSpeed = useCallback((s: Speed) => setSpeedRaw(s), []);

  const skipToLastTenSeconds = useCallback(() => {
    const s = state.active;
    if (!s) return;
    const target = s.endsAt - 10000;
    const shift = Math.max(0, target - nowRef.current);
    if (shift > 0) setOffsetMs((o) => o + shift);
    setSpeedRaw(1);
  }, [state.active]);

  const tamper = useCallback(
    (kind: 'force_stop' | 'accessibility' | 'uninstall') => {
      if (!state.active) return;
      const reason: EndReason =
        kind === 'force_stop' ? 'tampering_force_stop' : kind === 'accessibility' ? 'tampering_accessibility' : 'tampering_uninstall';
      endSession(reason);
    },
    [state.active, endSession],
  );

  const setKeepScore = useCallback((n: number) => {
    setState((st) => ({ ...st, stats: { ...st.stats, keepScore: n } }));
  }, []);

  const resetAll = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(seedState());
    setView(null);
    setSpeedRaw(1);
    setOffsetMs(0);
  }, []);

  /* ---------------- navigation ---------------- */
  const open = useCallback((v: SealedView) => {
    setViewStack((s) => [...s, v]);
    setView(v);
  }, []);
  const back = useCallback(() => {
    setViewStack((s) => {
      const next = s.slice(0, -1);
      setView(next[next.length - 1] ?? null);
      return next;
    });
  }, []);

  /* group members flip from 'pending' to 'in' over the first 20% of the seal */
  useEffect(() => {
    const s = state.active;
    if (!s?.groupId) return;
    const pending = Object.entries(s.groupStatuses).filter(([, v]) => v === 'pending');
    if (pending.length === 0) return;
    const frac = (nowRef.current - s.startedAt) / (s.endsAt - s.startedAt);
    if (frac > 0.2) {
      setState((st) =>
        st.active
          ? {
              ...st,
              active: {
                ...st.active!,
                groupStatuses: Object.fromEntries(
                  Object.entries(st.active!.groupStatuses).map(([k, v]) => [k, 'in' as const]),
                ),
              },
            }
          : st,
      );
    }
  });

  const memberNameOf = (id: string | null): string =>
    ALL_MEMBERS.find((m) => m.id === id)?.name ?? 'your key holder';

  const value: SealedContextValue = useMemo(
    () => ({
      now,
      speed,
      setSpeed,
      skipToLastTenSeconds,
      state,
      apps: MOCK_APPS,
      groups: MOCK_GROUPS,
      members: ALL_MEMBERS,
      memberName: memberNameOf,
      view,
      open,
      back,
      openHistoryId,
      setOpenHistoryId,
      draft,
      setDraft,
      startSession,
      endSession,
      extend,
      useEmergency,
      resealEmergency,
      emergencyOpen,
      pendingRequest,
      lastRequestAt,
      requestKey,
      approveKey,
      declineKey,
      sessionCode,
      verifyCode,
      trySealedApp,
      clearSealedPeek: () => setSealedPeek(null),
      sealedPeek,
      addPeekedToAllowed,
      startBudgetUse: (id) => setBudgetUsing(id),
      stopBudgetUse: () => setBudgetUsing(null),
      budgetUsing,
      saveProfile,
      loadProfile,
      deleteProfile,
      setSetting,
      tamper,
      setKeepScore,
      resetAll,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [now, speed, state, view, viewStack, openHistoryId, draft, sealedPeek, budgetUsing, pendingRequest, lastRequestAt, sessionCode],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* --------------------------------------------------------------- helpers */

/** Short duration label ("8h", "1 day") — same wording as the seed. */
export function durationShort(min: number): string {
  if (min >= 1440 && min % 1440 === 0) {
    const d = min / 1440;
    return d === 1 ? '1 day' : `${d} days`;
  }
  if (min >= 60 && min % 60 === 0) return `${min / 60}h`;
  if (min >= 60) return `${Math.floor(min / 60)}h ${min % 60}m`;
  return `${min}m`;
}

/** Pledge availability mirrors the points rule. */
export const pledgeUnlocked = (keepScore: number): boolean => keepScore >= PLEDGE_UNLOCK_SCORE;
export const stakeBounds = (keepScore: number): { min: number; max: number } => ({
  min: STAKE_MIN,
  max: stakeMax(keepScore),
});
