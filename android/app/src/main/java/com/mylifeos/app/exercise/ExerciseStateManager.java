package com.mylifeos.app.exercise;

public class ExerciseStateManager {
    private String exerciseType = "";
    private int target = 0;
    private int count = 0;
    private int cleanReps = 0;
    private boolean currentRepHadError = false;
    private long startTimeMs = 0L;
    private long lastCountEmitMs = 0L;
    private long lastRepMs = 0L;
    private long lastActivityMs = 0L;
    private String lastFormError = null;
    private String phase = "READY";
    private boolean poseReadyEmitted = false;
    private boolean completed = false;

    public synchronized void start(String type, int targetReps) {
        this.exerciseType = type != null ? type.toLowerCase().trim() : "";
        this.target = Math.max(1, targetReps);
        this.count = 0;
        this.cleanReps = 0;
        this.currentRepHadError = false;
        long now = System.currentTimeMillis();
        this.startTimeMs = now;
        this.lastActivityMs = now;
        this.lastCountEmitMs = 0L;
        this.lastRepMs = 0L;
        this.lastFormError = null;
        this.phase = "READY";
        this.poseReadyEmitted = false;
        this.completed = false;
    }

    public synchronized void reset() {
        this.exerciseType = "";
        this.target = 0;
        this.count = 0;
        this.cleanReps = 0;
        this.currentRepHadError = false;
        this.startTimeMs = 0L;
        this.lastActivityMs = 0L;
        this.lastCountEmitMs = 0L;
        this.lastRepMs = 0L;
        this.lastFormError = null;
        this.phase = "READY";
        this.poseReadyEmitted = false;
        this.completed = false;
    }

    public synchronized String getExerciseType() { return exerciseType; }
    public synchronized int getTarget() { return target; }
    public synchronized int getCount() { return count; }
    public synchronized String getPhase() { return phase; }
    public synchronized void setPhase(String p) { this.phase = p != null ? p : "READY"; }
    public synchronized void markActivity(long nowMs) { this.lastActivityMs = nowMs; }
    public synchronized long getLastActivityMs() { return lastActivityMs; }

    public synchronized long getDurationMs() {
        return startTimeMs > 0L ? Math.max(0L, System.currentTimeMillis() - startTimeMs) : 0L;
    }

    public synchronized int getFormScorePct() {
        if (count <= 0) return 100;
        return Math.max(0, Math.min(100, Math.round((cleanReps * 100f) / count)));
    }

    public synchronized boolean markPoseReadyIfFirst() {
        if (poseReadyEmitted) return false;
        poseReadyEmitted = true;
        return true;
    }

    public synchronized boolean isCompleted() { return completed; }

    public synchronized boolean tryIncrementRep(long nowMs, long minRepMs) {
        if (completed) return false;
        if (lastRepMs > 0L && (nowMs - lastRepMs) < minRepMs) {
            return false;
        }
        lastRepMs = nowMs;
        lastActivityMs = nowMs;
        count += 1;
        if (!currentRepHadError) cleanReps += 1;
        currentRepHadError = false;
        if (count >= target) completed = true;
        return true;
    }

    public synchronized boolean shouldEmitCount(long nowMs, long throttleMs) {
        if (completed || lastCountEmitMs == 0L || (nowMs - lastCountEmitMs) >= throttleMs) {
            lastCountEmitMs = nowMs;
            return true;
        }
        return false;
    }

    public synchronized void setFormError(String error) {
        this.lastFormError = error;
        if ("hip_sag".equals(error) || "lean_forward".equals(error) || "too_fast".equals(error)) {
            this.currentRepHadError = true;
        }
    }

    public synchronized String getLastFormError() { return lastFormError; }
}
