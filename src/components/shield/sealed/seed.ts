/**
 * SEALED HOURS — seed data.
 * Mock apps, friends, groups and a little history so the prototype never
 * opens empty. Everything here is demo data only; the store persists real
 * user sessions under localStorage and never re-writes these.
 */
import type { AppItem, Group, Member, Profile, Session, SealedStats } from './types';
import { defaultOptions } from './copy';

/** Every mock friend who can hold a Trusted Key. */
export const ALL_MEMBERS: Member[] = [
  { id: 'amir', name: 'Amir H.', initials: 'AH', groupId: 'g-dawn', online: true, role: 'Accountability partner' },
  { id: 'sara', name: 'Sara K.', initials: 'SK', groupId: 'g-dawn', online: true, role: 'Study buddy' },
  { id: 'nadia', name: 'Nadia R.', initials: 'NR', groupId: 'g-dawn', online: false, role: 'Mentor' },
  { id: 'omar', name: 'Omar T.', initials: 'OT', groupId: 'g-dawn', online: true, role: 'Accountability partner' },
];

/** Self entry used inside groups (excluded from release tracking). */
export const ME_MEMBER: Member = {
  id: 'me-keeper',
  name: 'You',
  initials: 'ME',
  groupId: 'g-dawn',
  online: true,
  role: 'Group keeper',
};

/** Apps on the mock device. `risky` = back-door (feeds, browsers, stores). */
export const MOCK_APPS: AppItem[] = [
  { id: 'phone', name: 'Phone', color: '#34D399', category: 'Essential', risky: false },
  { id: 'messages', name: 'Messages', color: '#60A5FA', category: 'Essential', risky: false },
  { id: 'clock', name: 'Clock', color: '#A78BFA', category: 'Essential', risky: false },
  { id: 'maps', name: 'Maps', color: '#FBBF24', category: 'Essential', risky: false },
  { id: 'camera', name: 'Camera', color: '#F472B6', category: 'Essential', risky: false },
  { id: 'calculator', name: 'Calculator', color: '#94A3B8', category: 'Essential', risky: false },
  { id: 'payments', name: 'Payments', color: '#4ADE80', category: 'Essential', risky: false },
  { id: 'settings', name: 'Settings', color: '#CBD5E1', category: 'System', risky: false },
  { id: 'instagram', name: 'Instagram', color: '#E1306C', category: 'Social', risky: true },
  { id: 'tiktok', name: 'TikTok', color: '#22D3EE', category: 'Social', risky: true },
  { id: 'youtube', name: 'YouTube', color: '#EF4444', category: 'Video', risky: true },
  { id: 'netflix', name: 'Netflix', color: '#B91C1C', category: 'Video', risky: true },
  { id: 'chrome', name: 'Chrome', color: '#0EA5E9', category: 'Browser', risky: true },
  { id: 'whatsapp', name: 'WhatsApp', color: '#25D366', category: 'Social', risky: true },
  { id: 'x', name: 'X', color: '#64748B', category: 'Social', risky: true },
  { id: 'slack', name: 'Slack', color: '#8B5CF6', category: 'Work', risky: false },
  { id: 'notion', name: 'Notion', color: '#E2E8F0', category: 'Work', risky: false },
  { id: 'audible', name: 'Audible', color: '#F97316', category: 'Audio', risky: false },
  { id: 'kindle', name: 'Kindle', color: '#F59E0B', category: 'Reading', risky: false },
];

/** Mock groups for the Seal Together flow. */
export const MOCK_GROUPS: Group[] = [
  {
    id: 'g-dawn',
    name: 'Dawn Watch',
    members: [ME_MEMBER, ...ALL_MEMBERS],
  },
];

/** Saved access-list profiles. */
export const SEED_PROFILES: Profile[] = [
  {
    id: 'p-deep-work',
    name: 'Deep Work',
    allowedAppIds: ['phone', 'messages', 'clock', 'slack', 'notion', 'calculator'],
    tier1Toggles: { phone: true, contacts: true, sms: true, clock: true, emergency: true },
  },
  {
    id: 'p-sleep-prep',
    name: 'Sleep Prep',
    allowedAppIds: ['phone', 'clock', 'audible', 'kindle'],
    tier1Toggles: { phone: true, clock: true, emergency: true },
  },
];

const opts = (): typeof defaultOptions => ({ ...defaultOptions });

/** A little history so Reports / History are never empty on first run. */
export const SEED_SESSIONS: Session[] = [
  {
    id: 'seed-kept-1',
    startedAt: Date.now() - 86400000 - 8 * 3600000,
    endsAt: Date.now() - 86400000,
    durationMin: 480,
    strength: 'locked',
    stake: 0,
    allowedAppIds: ['phone', 'messages', 'clock', 'slack', 'notion'],
    tier1Toggles: { phone: true, contacts: true, sms: true, clock: true, emergency: true },
    appBudgets: {},
    keyHolderId: 'amir',
    keyReleasesUsed: 0,
    groupId: 'g-dawn',
    groupStatuses: { sara: 'in', nadia: 'in', omar: 'in' },
    options: opts(),
    emergencyUsesLeft: 1,
    emergencyUsedCount: 1,
    status: 'kept',
    pointsEarned: 86.5,
    endReason: 'completed',
    extendedMin: 15,
    triedSealed: { instagram: 2, youtube: 1 },
    budgetUsed: {},
    events: [
      { at: Date.now() - 86400000 - 8 * 3600000, label: 'Sealed' },
      { at: Date.now() - 86400000 - 6 * 3600000, label: 'Extended +15m' },
      { at: Date.now() - 86400000, label: 'Kept to the end' },
    ],
    label: 'Monolith · 8h',
  },
  {
    id: 'seed-broken-1',
    startedAt: Date.now() - 3 * 86400000,
    endsAt: Date.now() - 3 * 86400000 + 2 * 3600000,
    durationMin: 120,
    strength: 'pledge',
    stake: 40,
    allowedAppIds: ['phone', 'messages', 'clock'],
    tier1Toggles: { phone: true, emergency: true },
    appBudgets: {},
    keyHolderId: null,
    keyReleasesUsed: 0,
    groupId: null,
    groupStatuses: {},
    options: opts(),
    emergencyUsesLeft: 2,
    emergencyUsedCount: 0,
    status: 'broken',
    pointsEarned: 0,
    endReason: 'left_pledge',
    extendedMin: 0,
    triedSealed: { tiktok: 3 },
    budgetUsed: {},
    events: [
      { at: Date.now() - 3 * 86400000, label: 'Sealed' },
      { at: Date.now() - 3 * 86400000 + 40 * 60000, label: 'Ended' },
    ],
    label: 'Forge · 2h',
  },
];

export const SEED_STATS: SealedStats = {
  keepScore: 128,
  streakDays: 3,
  savedMinutes: 1245,
  guardianPoints: 6,
  lastKeptDay: null,
};
