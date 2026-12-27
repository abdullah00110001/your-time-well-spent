// Focus Shield - Sealed Hours Microcopy & Defaults

import type { SessionOptions } from './types';

/** Per-session switch defaults (matches the SessionOptions contract). */
export const defaultOptions: SessionOptions = {
  monochromeIcons: false,
  doNotDisturb: true,
  muteApps: false,
  allowCalls: true,
  allowExtend: true,
  showTips: true,
  customTips: [],
  showCongrats: true,
  uninstallGuard: true,
  emergencyMinutes: 5,
  emergencyUsesMax: 2,
};

export const copy = {
  title: 'Sealed Hours',
  subtitle: 'Enter an unbroken covenant with your craft',
  sealBadge: 'Unbroken',
  activeBadge: 'Covenant Sealed',
  startAction: 'Start seal',
  durationLabel: 'Duration',
  strengthLabel: 'Seal strength',
  keyLabel: 'Keyholder',
  stakeLabel: 'Sacrifice stake',
  summaryLabel: 'Summary',
  reviewTitle: 'Review & seal covenant',
  reviewDesc: 'Once sealed, the covenant cannot be broken without consequences.',
  cancelAction: 'Cancel',
  confirmAction: 'Seal Covenant',
  emergencyAction: 'Break Seal',
  completedTitle: 'Covenant Fulfilled',
  completedDesc: 'Your focus remained unbroken.',
  failedTitle: 'Covenant Broken',
  failedDesc: 'The seal was tampered with before completion.',
  emptyHistory: 'No sealed covenants yet.',
  emptyMembers: 'No keyholders registered.',
  emptyApps: 'No apps quarantined.',

  /* Shared single words */
  common: {
    points: 'pts',
  },

  /* Home card (SealedCard) */
  card: {
    title: 'Sealed Hours',
    active: 'Sealed',
    endsAt: 'Ends',
    history: 'History',
    tagline: 'Lock your distractions away for a chosen stretch of time.',
    seeResult: 'See result',
    last: 'Last seal',
    noSessions: 'No sealed sessions yet.',
    sealNow: 'Seal now',
    kept: 'Kept',
    endedEarly: 'Ended early',
    released: 'Released',
    broken: 'Broken',
  },

  /* Live session screen (SessionView) */
  session: {
    endsAt: 'Ends at',
    allowedApps: 'Allowed Apps',
    earned: 'earned so far',
    sealedAttempt: 'This app is sealed',
    sealedWaitHint: 'Wait 2 minutes with the gate open to add this app to your allowed list for this session.',
  },

  /* History screen */
  history: {
    title: 'Seal History',
    empty: 'No sealed covenants yet. Your kept seals will appear here.',
  },

  /* Key-holder release screen */
  keyholder: {
    title: 'Trusted Key',
    reasonTitle: 'Reason for the request',
    requestAction: 'Request the Key',
    cooldownHint: (min: number) => `The key holder has ${min} minutes to respond before the request expires.`,
  },

  /* Result screen */
  results: {
    title: 'Seal Result',
    keptTitle: 'Covenant Fulfilled',
    brokenTitle: 'Covenant Broken',
    pointsLabel: 'Points earned',
    streakLabel: 'Streak',
  },

  /* Setup screen (SetupSheet + section components) */
  setup: {
    sections: {
      duration: 'Duration',
      strength: 'Seal strength',
      key: 'Keyholder',
      access: 'App access',
    },
    presets: [
      { id: 'spark', name: 'Spark', minutes: 15 },
      { id: 'ember', name: 'Ember', minutes: 30 },
      { id: 'focus', name: 'Focus', minutes: 60 },
      { id: 'forge', name: 'Forge', minutes: 120 },
      { id: 'monolith', name: 'Monolith', minutes: 240 },
      { id: 'vault', name: 'Vault', minutes: 1440 },
    ],
    endsAt: 'Ends at',
    review: {
      title: 'Review & seal',
      duration: 'Duration',
      endsAt: 'Ends at',
      strength: 'Strength',
      points: 'Potential points',
    },
    strength: {
      open: {
        title: 'Open seal',
        body: 'You may end the seal early — points scale down.',
      },
      locked: {
        title: 'Locked seal',
        body: 'No early exit. Highest points per minute.',
      },
      pledge: {
        title: 'Pledge seal',
        body: 'Stake earned points. Leave early and you lose the stake.',
        lockedNote: (min: number) => `Unlocks at ${min} Keep Score.`,
        stakeLabel: 'Points staked',
      },
    },
  },
};
