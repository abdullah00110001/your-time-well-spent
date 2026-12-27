package com.mylifeos.app.shield.sealed;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;
import java.util.Set;

public class SealManager {
    private static final String TAG = "SealManager";
    private static SealManager instance;

    private final Context context;
    private final SealPreferences prefs;

    private SealManager(Context context) {
        this.context = context.getApplicationContext();
        this.prefs = new SealPreferences(this.context);
    }

    public static synchronized SealManager getInstance(Context context) {
        if (instance == null) {
            instance = new SealManager(context);
        }
        return instance;
    }

    public SealPreferences getPrefs() { return prefs; }

    public synchronized void startSeal(long durationMinutes, Set<String> allowedApps, String strength) {
        Log.i(TAG, "Starting seal for " + durationMinutes + " min, allowed apps: " + allowedApps.size());
        prefs.startSeal(durationMinutes, allowedApps, strength);
        launchSealScreen();
    }

    public synchronized void stopSeal(boolean wasCompleted) {
        Log.i(TAG, "Stopping seal. Completed=" + wasCompleted);
        if (wasCompleted) {
            prefs.incrementStreak();
            float hours = prefs.getDurationMinutes() / 60.0f;
            prefs.addHoursSaved(hours);
        } else {
            prefs.resetStreak();
        }
        prefs.stopSeal();
    }

    public boolean isAppAllowed(String packageName) {
        if (!prefs.isSealed()) return true;
        if (prefs.isEmergencyActive()) return true; // Emergency pass grants temporary phone usage

        // Always allow our own package, common dialer, and system alarm/phone
        if (packageName.equals(context.getPackageName())) return true;
        if (packageName.contains("dialer") || packageName.contains("telecom") || packageName.contains("incall")) {
            return true;
        }

        Set<String> allowed = prefs.getAllowedApps();
        return allowed.contains(packageName);
    }

    public void launchSealScreen() {
        if (!prefs.isSealed()) return;
        try {
            Intent intent = new Intent(context, SealBlockActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            if (com.mylifeos.app.shield.ShieldAccessibilityService.launchBlockActivity(intent)) {
                return;
            }
            context.startActivity(intent);
        } catch (Throwable t) {
            Log.e(TAG, "Failed to launch SealBlockActivity", t);
        }
    }
}
