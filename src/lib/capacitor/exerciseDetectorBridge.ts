import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export type ExerciseType = 'pushup' | 'squat' | 'jumpingjack';
export type ExerciseFormError = 'hip_sag' | 'too_fast' | 'pose_lost' | 'lean_forward' | string;

export interface ExerciseDetectorPluginType {
  startExercise(options: { type: ExerciseType; target: number }): Promise<{ started: boolean; type: string; target: number }>;
  stopExercise(): Promise<void>;
  addListener(eventName: 'onCount', cb: (data: { count: number }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onFormError', cb: (data: { error: ExerciseFormError; message?: string }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onPoseReady', cb: () => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onComplete', cb: (data: { count: number; durationMs: number }) => void): Promise<PluginListenerHandle>;
}

const ExerciseDetector = registerPlugin<ExerciseDetectorPluginType>('ExerciseDetectorPlugin');
const isNative = Capacitor.isNativePlatform();

export async function startExercise(type: ExerciseType, target: number): Promise<{ ok: true } | { ok: false; code: string; message: string }> {
  if (!isNative) {
    return { ok: false, code: 'WEB_UNSUPPORTED', message: 'Camera exercise detection runs on Android.' };
  }
  try {
    await ExerciseDetector.startExercise({ type, target });
    return { ok: true };
  } catch (e: any) {
    const code = e?.code || (String(e?.message || e).includes('MODEL_MISSING') ? 'MODEL_MISSING' : String(e?.message || e).includes('CAMERA') ? 'CAMERA_DENIED' : 'START_FAILED');
    return { ok: false, code, message: String(e?.message || e) };
  }
}

export async function stopExercise(): Promise<void> {
  if (!isNative) return;
  try {
    await ExerciseDetector.stopExercise();
  } catch {
    /* noop */
  }
}

export async function onExerciseCount(cb: (count: number) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onCount', (d) => cb(d.count));
  return () => { void h.remove(); };
}

export async function onExerciseFormError(cb: (error: ExerciseFormError, message?: string) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onFormError', (d) => cb(d.error, d.message));
  return () => { void h.remove(); };
}

export async function onExercisePoseReady(cb: () => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onPoseReady', () => cb());
  return () => { void h.remove(); };
}

export async function onExerciseComplete(cb: (data: { count: number; durationMs: number }) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onComplete', (d) => cb(d));
  return () => { void h.remove(); };
}
