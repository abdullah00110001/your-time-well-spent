package com.mylifeos.app.rise.ui;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.WindowManager;

import com.mylifeos.app.MainActivity;
import com.mylifeos.app.rise.core.AlarmConstants;
import com.mylifeos.app.rise.state.AlarmStateManager;

public class RiseRingActivity extends Activity {

    private static final String TAG = "RiseRingActivity";
    private Handler reBringHandler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        enableLockscreenFlags();

        String uuid = extractUuid();
        if (!AlarmStateManager.isRinging(this)) {
            goToMain(uuid);
            return;
        }

        goToRingScreen(uuid);
    }

    private void enableLockscreenFlags() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) {
                km.requestDismissKeyguard(this, null);
            }
        } else {
            getWindow().addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
                WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD |
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON |
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
            );
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private String extractUuid() {
        Intent intent = getIntent();
        if (intent == null) return "";
        String uuid = intent.getStringExtra(AlarmConstants.EXTRA_ALARM_UUID);
        return uuid != null ? uuid : "";
    }

    private void goToRingScreen(String uuid) {
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("route", "/rise/ring/" + uuid);
        intent.putExtra("ALARM_ID", uuid);
        intent.putExtra("RISE_ALARM_RING", true);
        intent.setData(android.net.Uri.parse("https://mylifeos.app/rise/ring/" + uuid));
        intent.putExtra("ALARM_RINGING", true);
        startActivity(intent);
        finish();
    }

    private void goToMain(String uuid) {
        Intent intent = new Intent(this, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        startActivity(intent);
        finish();
    }

    @Override
    public void onBackPressed() {
        // Enforce ringing: do not allow back button dismissal
    }
}
