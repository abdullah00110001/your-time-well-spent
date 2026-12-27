package com.mylifeos.app.shield.sealed;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.CountDownTimer;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.GridLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.Set;

public class SealBlockActivity extends Activity {

    private SealManager sealManager;
    private SealPreferences prefs;
    private CountDownTimer timer;
    private final Handler uiHandler = new Handler(Looper.getMainLooper());

    private CircularProgressView progressView;
    private TextView timeRemainingText;
    private TextView endTimeText;
    private TextView emergencyPassBadge;
    private TextView suggestionTitle;
    private TextView suggestionSubtitle;
    private GridLayout allowedAppsGrid;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Immersive full-screen window configuration
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(
            WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON |
            WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD |
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
            WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
        );

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }

        hideSystemUI();

        sealManager = SealManager.getInstance(this);
        prefs = sealManager.getPrefs();

        if (!prefs.isSealed()) {
            finish();
            return;
        }

        // Screen pinning / lock task support if allowed by strength
        if ("locked".equals(prefs.getStrength()) || "pledge".equals(prefs.getStrength())) {
            try {
                startLockTask();
            } catch (Throwable ignored) {}
        }

        setContentView(buildView());
        startCountdown();
    }

    private void hideSystemUI() {
        View decorView = getWindow().getDecorView();
        decorView.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUI();
        }
    }

    @Override
    public void onBackPressed() {
        // Disabled during sealed session
        Toast.makeText(this, "Sealed Hours is active 🛡️", Toast.LENGTH_SHORT).show();
    }

    private View buildView() {
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#0C0E14")); // Rich Dark Canvas
        scroll.setFillViewport(true);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setPadding(dp(24), dp(40), dp(24), dp(40));

        // 1. Header with Golden Shield Icon & Title
        TextView headerTitle = new TextView(this);
        headerTitle.setText("SEALED HOURS");
        headerTitle.setTextColor(Color.parseColor("#FFD166"));
        headerTitle.setTextSize(14);
        headerTitle.setTypeface(null, android.graphics.Typeface.BOLD);
        headerTitle.setLetterSpacing(0.15f);
        headerTitle.setGravity(Gravity.CENTER);
        root.addView(headerTitle);

        TextView headerSub = new TextView(this);
        headerSub.setText("Focused Sanctuary · Do Not Disturb");
        headerSub.setTextColor(Color.parseColor("#94A3B8"));
        headerSub.setTextSize(12);
        headerSub.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = dp(4);
        root.addView(headerSub, subLp);

        // 2. Circular Ring Countdown Timer
        LinearLayout ringContainer = new LinearLayout(this);
        ringContainer.setOrientation(LinearLayout.VERTICAL);
        ringContainer.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams ringLp = new LinearLayout.LayoutParams(dp(240), dp(240));
        ringLp.topMargin = dp(28);
        ringLp.bottomMargin = dp(16);

        progressView = new CircularProgressView(this);
        timeRemainingText = new TextView(this);
        timeRemainingText.setTextColor(Color.parseColor("#FFFFFF"));
        timeRemainingText.setTextSize(32);
        timeRemainingText.setTypeface(null, android.graphics.Typeface.BOLD);
        timeRemainingText.setGravity(Gravity.CENTER);

        endTimeText = new TextView(this);
        endTimeText.setTextColor(Color.parseColor("#FFD166"));
        endTimeText.setTextSize(12);
        endTimeText.setGravity(Gravity.CENTER);

        // Relative overlay for ring and texts
        android.widget.RelativeLayout ringRel = new android.widget.RelativeLayout(this);
        ringRel.addView(progressView, new android.widget.RelativeLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        LinearLayout centerTextLayout = new LinearLayout(this);
        centerTextLayout.setOrientation(LinearLayout.VERTICAL);
        centerTextLayout.setGravity(Gravity.CENTER);
        centerTextLayout.addView(timeRemainingText);
        centerTextLayout.addView(endTimeText);

        android.widget.RelativeLayout.LayoutParams centerLp = new android.widget.RelativeLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        centerLp.addRule(android.widget.RelativeLayout.CENTER_IN_PARENT);
        ringRel.addView(centerTextLayout, centerLp);

        root.addView(ringRel, ringLp);

        // 3. Emergency Pass Pill Badge
        emergencyPassBadge = new TextView(this);
        updateEmergencyPassBadge();
        emergencyPassBadge.setPadding(dp(16), dp(8), dp(16), dp(8));
        emergencyPassBadge.setBackground(createPillDrawable("#1E2330", "#FF8C42"));
        emergencyPassBadge.setOnClickListener(v -> showEmergencyPassDialog());
        root.addView(emergencyPassBadge);

        // 4. Offline Suggestion Card (Bilingual with Done / Skip)
        View suggestionCard = buildSuggestionCard();
        LinearLayout.LayoutParams sugLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sugLp.topMargin = dp(24);
        root.addView(suggestionCard, sugLp);

        // 5. Allowed Apps Section
        TextView allowedTitle = new TextView(this);
        allowedTitle.setText("ALLOWED APPS");
        allowedTitle.setTextColor(Color.parseColor("#64748B"));
        allowedTitle.setTextSize(11);
        allowedTitle.setLetterSpacing(0.12f);
        LinearLayout.LayoutParams alLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        alLp.topMargin = dp(28);
        alLp.bottomMargin = dp(12);
        root.addView(allowedTitle, alLp);

        allowedAppsGrid = new GridLayout(this);
        allowedAppsGrid.setColumnCount(4);
        allowedAppsGrid.setOrientation(GridLayout.HORIZONTAL);
        populateAllowedApps();
        root.addView(allowedAppsGrid, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // 6. Quit Early Button (Pill style)
        TextView quitBtn = new TextView(this);
        quitBtn.setText("End Seal Early");
        quitBtn.setTextColor(Color.parseColor("#EF4444"));
        quitBtn.setTextSize(13);
        quitBtn.setGravity(Gravity.CENTER);
        quitBtn.setPadding(dp(20), dp(12), dp(20), dp(12));
        quitBtn.setBackground(createPillDrawable("#1A141A", "#3B1E22"));
        LinearLayout.LayoutParams quitLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        quitLp.topMargin = dp(36);
        quitLp.bottomMargin = dp(20);
        quitBtn.setOnClickListener(v -> showQuitConsequenceDialog());
        root.addView(quitBtn, quitLp);

        scroll.addView(root);
        return scroll;
    }

    private View buildSuggestionCard() {
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding(dp(16), dp(14), dp(16), dp(14));
        card.setBackground(createPillDrawable("#151822", "#222738"));

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);

        TextView tag = new TextView(this);
        tag.setText("MINDFUL SUGGESTION · ১০ মিনিট পরপর");
        tag.setTextColor(Color.parseColor("#FFD166"));
        tag.setTextSize(10);
        tag.setTypeface(null, android.graphics.Typeface.BOLD);
        header.addView(tag);
        card.addView(header);

        suggestionTitle = new TextView(this);
        suggestionTitle.setTextColor(Color.WHITE);
        suggestionTitle.setTextSize(15);
        suggestionTitle.setTypeface(null, android.graphics.Typeface.BOLD);
        LinearLayout.LayoutParams tLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tLp.topMargin = dp(6);
        card.addView(suggestionTitle, tLp);

        suggestionSubtitle = new TextView(this);
        suggestionSubtitle.setTextColor(Color.parseColor("#94A3B8"));
        suggestionSubtitle.setTextSize(12);
        LinearLayout.LayoutParams sLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        sLp.topMargin = dp(2);
        card.addView(suggestionSubtitle, sLp);

        // Buttons row (Done & Skip)
        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        actions.setGravity(Gravity.END);
        LinearLayout.LayoutParams actLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        actLp.topMargin = dp(10);

        TextView skipBtn = new TextView(this);
        skipBtn.setText("Next ❯");
        skipBtn.setTextColor(Color.parseColor("#94A3B8"));
        skipBtn.setTextSize(12);
        skipBtn.setPadding(dp(12), dp(6), dp(12), dp(6));
        skipBtn.setOnClickListener(v -> {
            SealSuggestionsEngine.getNextSuggestion(prefs);
            refreshSuggestion();
        });
        actions.addView(skipBtn);

        TextView doneBtn = new TextView(this);
        doneBtn.setText("Done ✓");
        doneBtn.setTextColor(Color.parseColor("#10B981"));
        doneBtn.setTextSize(12);
        doneBtn.setTypeface(null, android.graphics.Typeface.BOLD);
        doneBtn.setPadding(dp(12), dp(6), dp(12), dp(6));
        doneBtn.setOnClickListener(v -> {
            Toast.makeText(this, "Great job! Keep glowing 🌱", Toast.LENGTH_SHORT).show();
            SealSuggestionsEngine.getNextSuggestion(prefs);
            refreshSuggestion();
        });
        actions.addView(doneBtn);

        card.addView(actions, actLp);
        refreshSuggestion();
        return card;
    }

    private void refreshSuggestion() {
        SealSuggestionsEngine.Suggestion s = SealSuggestionsEngine.getRotatedSuggestion(this, prefs);
        boolean isBn = Locale.getDefault().getLanguage().equals("bn");
        suggestionTitle.setText(s.icon + " " + (isBn ? s.titleBn : s.titleEn));
        suggestionSubtitle.setText(isBn ? s.subtitleBn : s.subtitleEn);
    }

    private void updateEmergencyPassBadge() {
        int used = prefs.getEmergencyPassesUsed();
        int total = prefs.getEmergencyPassesTotal();
        int left = Math.max(0, total - used);
        emergencyPassBadge.setText("⚡ Emergency Passes: " + left + "/" + total + " (Tap to use)");
        emergencyPassBadge.setTextColor(left > 0 ? Color.parseColor("#FFD166") : Color.parseColor("#64748B"));
    }

    private void showEmergencyPassDialog() {
        int left = prefs.getEmergencyPassesTotal() - prefs.getEmergencyPassesUsed();
        if (left <= 0) {
            Toast.makeText(this, "No emergency passes remaining!", Toast.LENGTH_SHORT).show();
            return;
        }

        new AlertDialog.Builder(this)
            .setTitle("Use Emergency Pass?")
            .setMessage("You will get 2 minutes of phone access. The sealed session countdown will continue running in the background.\n\nRemaining passes: " + left)
            .setPositiveButton("Use 2-Min Pass", (dialog, which) -> {
                if (prefs.useEmergencyPass(2 * 60 * 1000L)) {
                    Toast.makeText(this, "Emergency pass active for 2 minutes!", Toast.LENGTH_LONG).show();
                    updateEmergencyPassBadge();
                    try {
                        stopLockTask();
                    } catch (Throwable ignored) {}
                    Intent home = new Intent(Intent.ACTION_MAIN);
                    home.addCategory(Intent.CATEGORY_HOME);
                    startActivity(home);
                }
            })
            .setNegativeButton("Cancel", null)
            .show();
    }

    private void showQuitConsequenceDialog() {
        new AlertDialog.Builder(this)
            .setTitle("Break Your Seal?")
            .setMessage("Ending early will RESET your seal streak to 0 and deduct focus score.\n\nAre you sure you want to give up?")
            .setPositiveButton("Break Seal", (dialog, which) -> {
                try {
                    stopLockTask();
                } catch (Throwable ignored) {}
                sealManager.stopSeal(false);
                finish();
            })
            .setNegativeButton("Stay Focused", null)
            .show();
    }

    private void populateAllowedApps() {
        allowedAppsGrid.removeAllViews();
        Set<String> allowedPkgs = prefs.getAllowedApps();
        PackageManager pm = getPackageManager();

        for (String pkg : allowedPkgs) {
            try {
                ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
                Drawable icon = pm.getApplicationIcon(info);
                String label = pm.getApplicationLabel(info).toString();

                LinearLayout appItem = new LinearLayout(this);
                appItem.setOrientation(LinearLayout.VERTICAL);
                appItem.setGravity(Gravity.CENTER);
                appItem.setPadding(dp(8), dp(8), dp(8), dp(8));

                ImageView iv = new ImageView(this);
                iv.setImageDrawable(icon);
                LinearLayout.LayoutParams ivLp = new LinearLayout.LayoutParams(dp(44), dp(44));
                appItem.addView(iv, ivLp);

                TextView tv = new TextView(this);
                tv.setText(label);
                tv.setTextColor(Color.parseColor("#E2E8F0"));
                tv.setTextSize(10);
                tv.setSingleLine(true);
                tv.setGravity(Gravity.CENTER);
                LinearLayout.LayoutParams tvLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
                tvLp.topMargin = dp(4);
                appItem.addView(tv, tvLp);

                appItem.setOnClickListener(v -> {
                    Intent launchIntent = pm.getLaunchIntentForPackage(pkg);
                    if (launchIntent != null) {
                        startActivity(launchIntent);
                    }
                });

                GridLayout.LayoutParams glp = new GridLayout.LayoutParams();
                glp.width = dp(70);
                glp.setMargins(dp(4), dp(4), dp(4), dp(4));
                allowedAppsGrid.addView(appItem, glp);

            } catch (Throwable ignored) {}
        }
    }

    private void startCountdown() {
        long endMs = prefs.getEndTimeMs();
        long now = System.currentTimeMillis();
        long diff = Math.max(0, endMs - now);

        SimpleDateFormat sdf = new SimpleDateFormat("hh:mm a", Locale.getDefault());
        endTimeText.setText("Ends at " + sdf.format(new Date(endMs)));

        long totalDurationMs = Math.max(1, prefs.getDurationMinutes() * 60 * 1000L);

        if (timer != null) timer.cancel();
        timer = new CountDownTimer(diff, 1000) {
            @Override
            public void onTick(long millisUntilFinished) {
                long sec = millisUntilFinished / 1000;
                long m = sec / 60;
                long s = sec % 60;
                timeRemainingText.setText(String.format(Locale.getDefault(), "%02d:%02d", m, s));

                float progress = 1.0f - ((float) millisUntilFinished / (float) totalDurationMs);
                progressView.setProgress(progress);
            }

            @Override
            public void onFinish() {
                timeRemainingText.setText("00:00");
                progressView.setProgress(1.0f);
                Toast.makeText(SealBlockActivity.this, "Seal completed successfully! 🎉", Toast.LENGTH_LONG).show();
                try {
                    stopLockTask();
                } catch (Throwable ignored) {}
                sealManager.stopSeal(true);
                finish();
            }
        }.start();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (timer != null) timer.cancel();
    }

    private int dp(int v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private Drawable createPillDrawable(String bgColor, String strokeColor) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(Color.parseColor(bgColor));
        gd.setCornerRadius(dp(20));
        gd.setStroke(dp(1), Color.parseColor(strokeColor));
        return gd;
    }

    // Custom Canvas Circular Progress Ring
    private static class CircularProgressView extends View {
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF oval = new RectF();
        private float progress = 0.0f;

        public CircularProgressView(Context context) {
            super(context);
            bgPaint.setStyle(Paint.Style.STROKE);
            bgPaint.setColor(Color.parseColor("#1E2330"));
            bgPaint.setStrokeWidth(dp(10));

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setColor(Color.parseColor("#FFD166"));
            progressPaint.setStrokeWidth(dp(10));
            progressPaint.setStrokeCap(Paint.Cap.ROUND);
        }

        public void setProgress(float p) {
            this.progress = Math.max(0.0f, Math.min(1.0f, p));
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            super.onDraw(canvas);
            float pad = dp(12);
            oval.set(pad, pad, getWidth() - pad, getHeight() - pad);
            canvas.drawArc(oval, 0, 360, false, bgPaint);
            canvas.drawArc(oval, -90, 360 * progress, false, progressPaint);
        }

        private float dp(int v) {
            return v * getResources().getDisplayMetrics().density;
        }
    }
}
