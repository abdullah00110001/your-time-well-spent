package com.mylifeos.app.exercise;

public class ExerciseStateManager {
    private String exerciseType = "";
    private int target = 0;
    private int count = 0;
    private long startTimeMs = 0L;
    private long lastCountEmitMs = 0L;
    private long lastRepMs = 0L;
    private String lastFormError = null;
    private boolean poseReadyEmitted = false;
    private boolean completed = false;

    public synchronized void start(String type, int targetReps) {
        this.exerciseType = type != null ? type.toLowerCase().trim() : "";
        this.target = Math.max(1, targetReps);
        this.count = 0;
        this.startTimeMs = System.currentTimeMillis();
        this.lastCountEmitMs = 0L;
        this.lastRepMs = 0L;
        this.lastFormError = null;
        this.poseReadyEmitted = false;
        this.completed = false;
    }

    public synchronized void reset() {
        this.exerciseType = "";
        this.target = 0;
        this.count = 0;
        this.startTimeMs = 0L;
        this.lastCountEmitMs = 0L;
        this.lastRepMs = 0L;
        this.lastFormError = null;
        this.poseReadyEmitted = false;
        this.completed = false;
    }

    public synchronized String getExerciseType() { return exerciseType; }
    public synchronized int getTarget() { return target; }
    public synchronized int getCount() { return count; }
    public synchronized long getDurationMs() {
        return startTimeMs > 0L ? Math.max(0L, System.currentTimeMillis() - startTimeMs) : 0L;
    }

    public synchronized boolean markPoseReadyIfFirst() {
        if (poseReadyEmitted) return false;
        poseReadyEmitted = true;
        return true;
    }

    public synchronized boolean isCompleted() { return completed; }

    /** Returns true if rep accepted, false if too fast (<300ms) or already completed. */
    public synchronized boolean tryIncrementRep(long nowMs, long minRepMs) {
        if (completed) return false;
        if (lastRepMs > 0L && (nowMs - lastRepMs) < minRepMs) {
            return false;
        }
        lastRepMs = nowMs;
        count += 1;
        if (count >= target) {
            completed = true;
        }
        return true;
    }

    public synchronized boolean shouldEmitCount(long nowMs, long throttleMs) {
        if (completed || lastCountEmitMs == 0L || (nowMs - lastCountEmitMs) >= throttleMs) {
            lastCountEmitMs = nowMs;
            return true;
        }
        return false;
    }

    public synchronized void setFormError(String error) { this.lastFormError = error; }
    public synchronized String getLastFormError() { return lastFormError; }
}
