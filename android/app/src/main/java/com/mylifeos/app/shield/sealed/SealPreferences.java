package com.mylifeos.app.shield.sealed;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

public class SealPreferences {
    private static final String PREF_NAME = "SealedHoursPrefs";
    private static final String KEY_IS_SEALED = "is_sealed";
    private static final String KEY_START_TIME = "start_time_ms";
    private static final String KEY_END_TIME = "end_time_ms";
    private static final String KEY_DURATION_MIN = "duration_minutes";
    private static final String KEY_STRENGTH = "strength_level"; // "open", "locked", "pledge"
    private static final String KEY_ALLOWED_APPS = "allowed_packages";
    private static final String KEY_EMERGENCY_PASSES_TOTAL = "emergency_passes_total";
    private static final String KEY_EMERGENCY_PASSES_USED = "emergency_passes_used";
    private static final String KEY_EMERGENCY_ACTIVE_UNTIL = "emergency_active_until_ms";
    private static final String KEY_CURRENT_SUGGESTION_ID = "current_suggestion_id";
    private static final String KEY_SUGGESTION_ROTATE_TIME = "suggestion_rotate_time_ms";
    private static final String KEY_STREAK_DAYS = "seal_streak_days";
    private static final String KEY_TOTAL_HOURS_SAVED = "total_hours_saved";

    private final SharedPreferences prefs;

    public SealPreferences(Context context) {
        this.prefs = context.getApplicationContext().getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
    }

    public synchronized boolean isSealed() {
        if (!prefs.getBoolean(KEY_IS_SEALED, false)) return false;
        long endMs = getEndTimeMs();
        if (System.currentTimeMillis() >= endMs) {
            setSealed(false);
            return false;
        }
        return true;
    }

    public synchronized void setSealed(boolean sealed) {
        prefs.edit().putBoolean(KEY_IS_SEALED, sealed).apply();
    }

    public synchronized void startSeal(long durationMinutes, Set<String> allowedApps, String strength) {
        long now = System.currentTimeMillis();
        long end = now + (durationMinutes * 60 * 1000L);
        prefs.edit()
            .putBoolean(KEY_IS_SEALED, true)
            .putLong(KEY_START_TIME, now)
            .putLong(KEY_END_TIME, end)
            .putLong(KEY_DURATION_MIN, durationMinutes)
            .putString(KEY_STRENGTH, strength != null ? strength : "locked")
            .putStringSet(KEY_ALLOWED_APPS, new HashSet<>(allowedApps))
            .putInt(KEY_EMERGENCY_PASSES_TOTAL, 3)
            .putInt(KEY_EMERGENCY_PASSES_USED, 0)
            .putLong(KEY_EMERGENCY_ACTIVE_UNTIL, 0)
            .apply();
    }

    public synchronized void stopSeal() {
        prefs.edit()
            .putBoolean(KEY_IS_SEALED, false)
            .putLong(KEY_EMERGENCY_ACTIVE_UNTIL, 0)
            .apply();
    }

    public long getStartTimeMs() { return prefs.getLong(KEY_START_TIME, 0); }
    public long getEndTimeMs() { return prefs.getLong(KEY_END_TIME, 0); }
    public long getDurationMinutes() { return prefs.getLong(KEY_DURATION_MIN, 0); }
    public String getStrength() { return prefs.getString(KEY_STRENGTH, "locked"); }

    public Set<String> getAllowedApps() {
        Set<String> set = prefs.getStringSet(KEY_ALLOWED_APPS, null);
        if (set == null) return Collections.emptySet();
        return new HashSet<>(set);
    }

    public int getEmergencyPassesTotal() { return prefs.getInt(KEY_EMERGENCY_PASSES_TOTAL, 3); }
    public int getEmergencyPassesUsed() { return prefs.getInt(KEY_EMERGENCY_PASSES_USED, 0); }

    public synchronized boolean useEmergencyPass(long passDurationMs) {
        int used = getEmergencyPassesUsed();
        int total = getEmergencyPassesTotal();
        if (used >= total) return false;
        long until = System.currentTimeMillis() + passDurationMs;
        prefs.edit()
            .putInt(KEY_EMERGENCY_PASSES_USED, used + 1)
            .putLong(KEY_EMERGENCY_ACTIVE_UNTIL, until)
            .apply();
        return true;
    }

    public boolean isEmergencyActive() {
        long until = prefs.getLong(KEY_EMERGENCY_ACTIVE_UNTIL, 0);
        return System.currentTimeMillis() < until;
    }

    public long getEmergencyActiveUntil() {
        return prefs.getLong(KEY_EMERGENCY_ACTIVE_UNTIL, 0);
    }

    public int getCurrentSuggestionId() { return prefs.getInt(KEY_CURRENT_SUGGESTION_ID, 0); }
    public void setCurrentSuggestionId(int id) { prefs.edit().putInt(KEY_CURRENT_SUGGESTION_ID, id).apply(); }

    public long getSuggestionRotateTime() { return prefs.getLong(KEY_SUGGESTION_ROTATE_TIME, 0); }
    public void setSuggestionRotateTime(long timeMs) { prefs.edit().putLong(KEY_SUGGESTION_ROTATE_TIME, timeMs).apply(); }

    public int getStreakDays() { return prefs.getInt(KEY_STREAK_DAYS, 0); }
    public void incrementStreak() {
        prefs.edit().putInt(KEY_STREAK_DAYS, getStreakDays() + 1).apply();
    }
    public void resetStreak() {
        prefs.edit().putInt(KEY_STREAK_DAYS, 0).apply();
    }

    public float getTotalHoursSaved() { return prefs.getFloat(KEY_TOTAL_HOURS_SAVED, 0.0f); }
    public void addHoursSaved(float hours) {
        prefs.edit().putFloat(KEY_TOTAL_HOURS_SAVED, getTotalHoursSaved() + hours).apply();
    }
}
