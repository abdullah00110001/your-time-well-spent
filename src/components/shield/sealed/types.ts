/**
 * SEALED HOURS — shared types
 * An offline prototype: every value lives in React state, persisted to
 * localStorage. No backend, no real blocking.
 */

/** How hard the seal is. */
export type Strength = 'open' | 'locked' | 'pledge';

/** How a session ends. */
export type SessionStatus = 'active' | 'kept' | 'ended_early' | 'broken' | 'released';

/** Why a session ended (drives the result screen). */
export type EndReason =
  | 'completed'
  | 'left_open'
  | 'left_pledge'
  | 'released'
  | 'tampering_force_stop'
  | 'tampering_accessibility'
  | 'tampering_uninstall';

/** A mock app on the device. */
export interface AppItem {
  id: string;
  name: string;
  /** Tailwind-ish hex used for the app's icon dot */
  color: string;
  category: string;
  /** Back-door risk (browsers, social feeds, stores) — triggers the amber warning */
  risky: boolean;
}

/** Tier-1 essentials. `emergency` is always on and has no toggle. */
export type Tier1Key =
  | 'phone'
  | 'contacts'
  | 'sms'
  | 'clock'
  | 'emergency'
  | 'maps'
  | 'camera'
  | 'calculator'
  | 'payments';

/** Per-session switches (section 5.5 of the spec). */
export interface SessionOptions {
  monochromeIcons: boolean;
  doNotDisturb: boolean;
  muteApps: boolean;
  allowCalls: boolean;
  allowExtend: boolean;
  showTips: boolean;
  customTips: string[];
  showCongrats: boolean;
  uninstallGuard: boolean;
  /** Emergency-use duration in minutes */
  emergencyMinutes: number;
  /** Emergency-use allowance for the session */
  emergencyUsesMax: number;
}

/** A saved configuration (Modes tab). */
export interface Profile {
  id: string;
  name: string;
  allowedAppIds: string[];
  tier1Toggles: Partial<Record<Tier1Key, boolean>>;
}

/** A group member (mock). */
export interface Member {
  id: string;
  name: string;
  initials: string;
  groupId: string;
  online: boolean;
  /** Short relationship label shown under the name ("Mentor", "Study buddy"). */
  role: string;
}

/** A mock group. */
export interface Group {
  id: string;
  name: string;
  members: Member[];
}

/** One timeline event shown in the History detail. */
export interface SessionEvent {
  at: number;
  label: string;
}

/** A seal session — past or running. */
export interface Session {
  id: string;
  startedAt: number;
  endsAt: number;
  durationMin: number;
  strength: Strength;
  /** Points staked for Pledge (held, not spent) */
  stake: number;
  allowedAppIds: string[];
  tier1Toggles: Partial<Record<Tier1Key, boolean>>;
  /** Optional per-app budget in minutes for Tier-2 apps */
  appBudgets: Record<string, number>;
  keyHolderId: string | null;
  keyReleasesUsed: number;
  groupId: string | null;
  /** Members who accepted the group invite: 'in' | 'pending' | 'declined' */
  groupStatuses: Record<string, 'in' | 'pending' | 'declined'>;
  options: SessionOptions;
  emergencyUsesLeft: number;
  emergencyUsedCount: number;
  /** While set, the emergency window is open: every app is usable until this ms. */
  emergencyUntil?: number;
  status: SessionStatus;
  /** Points credited when the session ended (0 while active) */
  pointsEarned: number;
  endReason?: EndReason;
  /** Minutes added via Extend */
  extendedMin: number;
  /** App-open attempts on sealed apps, appId -> count */
  triedSealed: Record<string, number>;
  /** Times each budgeted app was used (minutes consumed) */
  budgetUsed: Record<string, number>;
  events: SessionEvent[];
  /** Name of the key holder when released by key */
  releasedByName?: string;
  /** Result label used in history ("Forge · 8h") */
  label: string;
}

/** Lifetime stats shown on the Home hero row. */
export interface SealedStats {
  keepScore: number;
  streakDays: number;
  /** Total sealed hours from Kept sessions */
  savedMinutes: number;
  /** Guardian points earned by acting as key holder */
  guardianPoints: number;
  /** Consecutive-day tracking */
  lastKeptDay: string | null;
}

/** App-open attempts for the Reports "most-attempted" list. */
export interface UserSettings {
  showBrokenToGroup: boolean;
  hideDemo: boolean;
  showSealedSection: boolean;
}

/** Everything persisted under one localStorage key. */
export interface SealedState {
  stats: SealedStats;
  sessions: Session[];
  profiles: Profile[];
  active: Session | null;
  settings: UserSettings;
  badges: string[];
  triedApps: Record<string, number>;
}

/** The setup draft built across the Setup screen's five sections. */
export interface SealedDraft {
  durationMin: number;
  presetName: string;
  strength: Strength;
  stake: number;
  allowedAppIds: string[];
  tier1Toggles: Partial<Record<Tier1Key, boolean>>;
  appBudgets: Record<string, number>;
  keyHolderId: string | null;
  options: SessionOptions;
  groupId: string | null;
}

/** Overlay views rendered by SealedOverlay on top of the Shield page. */
export type SealedView =
  | null
  | 'setup'
  | 'app-picker'
  | 'session'
  | 'result'
  | 'history'
  | 'history-detail'
  | 'achievements'
  | 'keyholder'
  | 'preview-sealed';
