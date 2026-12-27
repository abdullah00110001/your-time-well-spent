const KEY = 'rise_exercise_streak_v1';

export type ExerciseDayStatus = 'completed' | 'partial';

export interface ExerciseLogEntry {
  date: string; // YYYY-MM-DD
  status: ExerciseDayStatus;
  type: 'pushup' | 'squat' | 'jumpingjack';
  count: number;
  durationMs: number;
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function readExerciseLogs(): ExerciseLogEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordExerciseDay(entry: Omit<ExerciseLogEntry, 'date'>): void {
  try {
    const logs = readExerciseLogs();
    const date = todayKey();
    const idx = logs.findIndex((x) => x.date === date && x.type === entry.type);
    const next: ExerciseLogEntry = { date, ...entry };
    if (idx >= 0) {
      // Never downgrade a completed day to partial
      if (logs[idx].status === 'completed' && entry.status === 'partial') return;
      logs[idx] = {
        ...next,
        count: Math.max(logs[idx].count, next.count),
        durationMs: logs[idx].durationMs + next.durationMs,
      };
    } else {
      logs.push(next);
    }
    localStorage.setItem(KEY, JSON.stringify(logs.slice(-120)));
  } catch {
    /* noop */
  }
}

export function getExerciseStreak(): number {
  const logs = readExerciseLogs();
  const activeDates = new Set(logs.map((l) => l.date));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 90; i++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    if (activeDates.has(key)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function getWeeklyExerciseMinutes(): number {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const totalMs = readExerciseLogs()
    .filter((l) => new Date(l.date).getTime() >= cutoff)
    .reduce((sum, l) => sum + (l.durationMs || 0), 0);
  return Math.round(totalMs / 60000);
}
