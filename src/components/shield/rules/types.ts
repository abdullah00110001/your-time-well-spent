export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type ConditionType =
  | 'usage_limit'
  | 'time_intervals'
  | 'quick_block'
  | 'launch_count'
  | 'wait_timer'
  | 'goal_based'
  | 'location';

export interface TimeInterval {
  start: string;
  end: string;
}

export interface SmartAppRule {
  packageName: string;
  appName: string;
  enabled: boolean;
  blockAppLaunch: boolean;
  blockNotifications: boolean;
  days: DayOfWeek[];
  motivationText: string;
  conditionType: ConditionType;

  // Condition 1: Usage limit
  usagePeriod: 'daily' | 'hourly';
  usageMinutes: number;

  // Condition 2: Time intervals
  fullDay: boolean;
  intervals: TimeInterval[];

  // Condition 3: Quick block
  quickBlockUnit: 'minutes' | 'hours' | 'days';
  quickBlockValue: number;

  // Condition 4: Number of launches
  launchPeriod: 'daily' | 'hourly';
  maxLaunches: number;

  // Condition 5: Wait timer
  waitSpendMinutes: number;
  waitCooldownMinutes: number;
  waitAdaptive: boolean;

  // Condition 6: Goal based
  goalMinutes: number;
  goalBoostApps: string[];

  // Condition 7: Location
  locationPlaceName: string;
  locationMode: 'block_here' | 'allow_only_here';

  createdAt: number;
  updatedAt: number;
}

export const ALL_DAYS: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function formatDaysSentence(days: DayOfWeek[]): string {
  if (days.length === 7) return 'every day';
  if (days.length === 0) return 'no days selected';
  const isWorkdays =
    days.length === 5 &&
    ['mon', 'tue', 'wed', 'thu', 'fri'].every((d) => days.includes(d as DayOfWeek));
  if (isWorkdays) return 'Mon to Fri';
  const isWeekend =
    days.length === 2 && ['sat', 'sun'].every((d) => days.includes(d as DayOfWeek));
  if (isWeekend) return 'Sat & Sun';

  const dayNames: Record<DayOfWeek, string> = {
    mon: 'Mon',
    tue: 'Tue',
    wed: 'Wed',
    thu: 'Thu',
    fri: 'Fri',
    sat: 'Sat',
    sun: 'Sun',
  };
  return days.map((d) => dayNames[d]).join(', ');
}

export function buildRuleSentence(rule: SmartAppRule): string {
  const name = rule.appName || 'this app';
  const daysStr = formatDaysSentence(rule.days);
  const whatStr =
    rule.blockAppLaunch && rule.blockNotifications
      ? 'Close & silence'
      : rule.blockNotifications
      ? 'Silence alerts from'
      : 'Close';

  let condStr = '';
  switch (rule.conditionType) {
    case 'usage_limit':
      condStr = `after ${rule.usageMinutes}m ${rule.usagePeriod === 'daily' ? 'a day' : 'per hour'}`;
      break;
    case 'time_intervals':
      if (rule.fullDay) {
        condStr = 'all day';
      } else {
        const ranges = rule.intervals.map((i) => `${i.start}-${i.end}`).join(', ');
        condStr = `between ${ranges || 'scheduled hours'}`;
      }
      break;
    case 'quick_block':
      condStr = `right now for ${rule.quickBlockValue} ${rule.quickBlockUnit}`;
      break;
    case 'launch_count':
      condStr = `after ${rule.maxLaunches} opens ${rule.launchPeriod === 'daily' ? 'daily' : 'hourly'}`;
      break;
    case 'wait_timer':
      condStr = `for ${rule.waitCooldownMinutes}m cooldown after every ${rule.waitSpendMinutes}m spent${rule.waitAdaptive ? ' (adaptive)' : ''}`;
      break;
    case 'goal_based':
      condStr = `until you spend ${rule.goalMinutes}m in boost apps`;
      break;
    case 'location':
      condStr = `${rule.locationMode === 'block_here' ? 'at' : 'outside'} ${rule.locationPlaceName || 'chosen place'}`;
      break;
  }

  const noteStr = rule.motivationText.trim() ? `, and show note` : '';
  return `${whatStr} ${name} ${condStr}, ${daysStr}${noteStr}.`;
}

export function getShortRuleBadge(rule: SmartAppRule): string {
  switch (rule.conditionType) {
    case 'usage_limit':
      return `${rule.usageMinutes}m ${rule.usagePeriod === 'daily' ? 'daily' : 'hourly'} limit`;
    case 'time_intervals':
      return rule.fullDay ? 'full day schedule' : rule.intervals.map(i => `${i.start}-${i.end}`).join(', ');
    case 'quick_block':
      return `quick block ${rule.quickBlockValue}${rule.quickBlockUnit[0]}`;
    case 'launch_count':
      return `${rule.maxLaunches} opens ${rule.launchPeriod === 'daily' ? '/day' : '/hr'}`;
    case 'wait_timer':
      return `${rule.waitCooldownMinutes}m cooldown`;
    case 'goal_based':
      return `goal: ${rule.goalMinutes}m boost`;
    case 'location':
      return `at ${rule.locationPlaceName || 'place'}`;
  }
}
