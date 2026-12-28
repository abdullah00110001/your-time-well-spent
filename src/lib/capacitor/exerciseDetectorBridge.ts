import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export type ExerciseType = 'pushup' | 'squat' | 'jumpingjack';
export type ExerciseFormError = 'hip_sag' | 'too_fast' | 'pose_lost' | 'lean_forward' | string;

export interface ExerciseDetectorPluginType {
  startExercise(options: { type: ExerciseType; target: number }): Promise<{ started: boolean; type: string; target: number }>;
  stopExercise(): Promise<void>;
  flipCamera(): Promise<void>;
  setTorch(options: { on: boolean }): Promise<{ on: boolean }>;
  setVoiceEnabled(options: { enabled: boolean }): Promise<void>;
  setPreviewBounds(options: { x: number; y: number; width: number; height: number }): Promise<void>;
  addListener(eventName: 'onCount', cb: (data: { count: number }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onFormError', cb: (data: { error: ExerciseFormError; message?: string }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onPoseReady', cb: () => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onComplete', cb: (data: { count: number; durationMs: number; formScore?: number }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onCountdown', cb: (data: { secondsLeft: number }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onLowLight', cb: (data: { isLow: boolean }) => void): Promise<PluginListenerHandle>;
  addListener(eventName: 'onPhase', cb: (data: { phase: string }) => void): Promise<PluginListenerHandle>;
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
  try { await ExerciseDetector.stopExercise(); } catch { /* noop */ }
}

export async function flipExerciseCamera(): Promise<void> {
  if (!isNative) return;
  try { await ExerciseDetector.flipCamera(); } catch { /* noop */ }
}

export async function setExerciseTorch(on: boolean): Promise<boolean> {
  if (!isNative) return false;
  try {
    const res = await ExerciseDetector.setTorch({ on });
    return Boolean(res?.on);
  } catch { return false; }
}

export async function setExerciseVoiceEnabled(enabled: boolean): Promise<void> {
  if (!isNative) return;
  try { await ExerciseDetector.setVoiceEnabled({ enabled }); } catch { /* noop */ }
}

export async function setExercisePreviewBounds(rect: { x: number; y: number; width: number; height: number }): Promise<void> {
  if (!isNative) return;
  try { await ExerciseDetector.setPreviewBounds(rect); } catch { /* noop */ }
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

export async function onExerciseComplete(cb: (data: { count: number; durationMs: number; formScore?: number }) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onComplete', (d) => cb(d));
  return () => { void h.remove(); };
}

export async function onExerciseCountdown(cb: (secondsLeft: number) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onCountdown', (d) => cb(d.secondsLeft));
  return () => { void h.remove(); };
}

export async function onExerciseLowLight(cb: (isLow: boolean) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onLowLight', (d) => cb(d.isLow));
  return () => { void h.remove(); };
}

export async function onExercisePhase(cb: (phase: string) => void): Promise<() => void> {
  if (!isNative) return () => {};
  const h = await ExerciseDetector.addListener('onPhase', (d) => cb(d.phase));
  return () => { void h.remove(); };
}
