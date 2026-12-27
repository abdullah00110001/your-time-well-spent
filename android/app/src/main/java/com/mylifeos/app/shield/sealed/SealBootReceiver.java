package com.mylifeos.app.shield.sealed;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

public class SealBootReceiver extends BroadcastReceiver {
    private static final String TAG = "SealBootReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            "android.intent.action.QUICKBOOT_POWERON".equals(action) ||
            "com.htc.intent.action.QUICKBOOT_POWERON".equals(action)) {

            Log.i(TAG, "Boot completed detected. Checking active Sealed Hours status...");
            SealManager manager = SealManager.getInstance(context);
            if (manager.getPrefs().isSealed()) {
                Log.w(TAG, "Active seal detected across reboot! Re-launching lock screen immediately.");
                manager.launchSealScreen();
            }
        }
    }
}
