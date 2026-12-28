package com.mylifeos.app.exercise;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;

import java.util.List;

public class PoseOverlayView extends View {
    private static final int[][] CONNECTIONS = {
        {11, 12}, {11, 13}, {13, 15}, {12, 14}, {14, 16},
        {11, 23}, {12, 24}, {23, 24},
        {23, 25}, {25, 27}, {24, 26}, {26, 28}
    };

    private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint dotPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint badgeBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint countPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF oval = new RectF();

    private volatile List<NormalizedLandmark> landmarks;
    private volatile boolean mirror = true;
    private volatile boolean flashGreen = false;
    private volatile boolean hasError = false;
    private volatile boolean lowLight = false;
    private volatile int activeJoint = -1;
    private volatile double activeAngle = 0.0;
    private volatile String phase = "";
    private volatile int countdownSec = 0;

    public PoseOverlayView(Context context) {
        super(context);
        float d = context.getResources().getDisplayMetrics().density;

        linePaint.setStrokeWidth(3.2f * d);
        linePaint.setStrokeCap(Paint.Cap.ROUND);
        linePaint.setStyle(Paint.Style.STROKE);

        dotPaint.setStyle(Paint.Style.FILL);
        glowPaint.setStyle(Paint.Style.FILL);

        arcPaint.setStyle(Paint.Style.STROKE);
        arcPaint.setStrokeWidth(3f * d);
        arcPaint.setStrokeCap(Paint.Cap.ROUND);
        arcPaint.setColor(Color.parseColor("#38BDF8"));

        badgeBgPaint.setStyle(Paint.Style.FILL);
        badgeBgPaint.setColor(Color.argb(180, 15, 23, 42));

        textPaint.setColor(Color.WHITE);
        textPaint.setTextSize(12f * d);
        textPaint.setFakeBoldText(true);
        textPaint.setTextAlign(Paint.Align.CENTER);

        countPaint.setColor(Color.WHITE);
        countPaint.setTextSize(64f * d);
        countPaint.setFakeBoldText(true);
        countPaint.setTextAlign(Paint.Align.CENTER);
    }

    public void setLandmarks(List<NormalizedLandmark> lm, boolean mirrorX) {
        this.landmarks = lm;
        this.mirror = mirrorX;
        postInvalidate();
    }

    public void setMetrics(int jointIndex, double angleDeg, String phaseLabel) {
        this.activeJoint = jointIndex;
        this.activeAngle = angleDeg;
        this.phase = phaseLabel != null ? phaseLabel : "";
        postInvalidate();
    }

    public void setCountdown(int sec) {
        this.countdownSec = sec;
        postInvalidate();
    }

    public void setLowLight(boolean isLow) {
        this.lowLight = isLow;
        postInvalidate();
    }

    public void flashRep() {
        this.flashGreen = true;
        postInvalidate();
        postDelayed(() -> {
            this.flashGreen = false;
            postInvalidate();
        }, 320L);
    }

    public void flashError() {
        this.hasError = true;
        postInvalidate();
        postDelayed(() -> {
            this.hasError = false;
            postInvalidate();
        }, 700L);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float d = getResources().getDisplayMetrics().density;
        int w = getWidth();
        int h = getHeight();
        if (w <= 0 || h <= 0) return;

        int accent = flashGreen
            ? Color.parseColor("#22C55E")
            : hasError
                ? Color.parseColor("#F59E0B")
                : Color.parseColor("#38BDF8");

        List<NormalizedLandmark> lm = this.landmarks;
        if (lm != null && lm.size() >= 29) {
            linePaint.setColor(Color.argb(220, Color.red(accent), Color.green(accent), Color.blue(accent)));
            for (int[] c : CONNECTIONS) {
                NormalizedLandmark a = lm.get(c[0]);
                NormalizedLandmark b = lm.get(c[1]);
                if (vis(a) < 0.45f || vis(b) < 0.45f) continue;
                canvas.drawLine(px(a.x(), w), a.y() * h, px(b.x(), w), b.y() * h, linePaint);
            }

            for (int i = 11; i <= 28; i++) {
                NormalizedLandmark p = lm.get(i);
                if (vis(p) < 0.45f) continue;
                float cx = px(p.x(), w);
                float cy = p.y() * h;
                glowPaint.setColor(Color.argb(90, Color.red(accent), Color.green(accent), Color.blue(accent)));
                canvas.drawCircle(cx, cy, 9f * d, glowPaint);
                dotPaint.setColor(Color.WHITE);
                canvas.drawCircle(cx, cy, 4.2f * d, dotPaint);
            }

            if (activeJoint >= 0 && activeJoint < lm.size() && activeAngle > 0 && activeJoint != PoseKeypointConstants.NOSE) {
                NormalizedLandmark j = lm.get(activeJoint);
                if (vis(j) >= 0.45f) {
                    float jx = px(j.x(), w);
                    float jy = j.y() * h;
                    float r = 22f * d;
                    oval.set(jx - r, jy - r, jx + r, jy + r);
                    arcPaint.setColor(accent);
                    canvas.drawArc(oval, -90f, (float) Math.min(180.0, activeAngle), false, arcPaint);
                    canvas.drawText(Math.round(activeAngle) + "°", jx, jy - r - 6f * d, textPaint);
                }
            }
        }

        // Phase pill (top-left)
        if (phase != null && !phase.isEmpty() && countdownSec <= 0) {
            RectF pill = new RectF(12f * d, 12f * d, 88f * d, 38f * d);
            badgeBgPaint.setColor(Color.argb(190, 15, 23, 42));
            canvas.drawRoundRect(pill, 13f * d, 13f * d, badgeBgPaint);
            textPaint.setColor(accent);
            canvas.drawText(phase, pill.centerX(), pill.centerY() + 4.5f * d, textPaint);
        }

        // Low light warning pill (bottom-center)
        if (lowLight) {
            RectF warn = new RectF(w * 0.16f, h - 44f * d, w * 0.84f, h - 14f * d);
            badgeBgPaint.setColor(Color.argb(200, 180, 83, 9));
            canvas.drawRoundRect(warn, 15f * d, 15f * d, badgeBgPaint);
            textPaint.setColor(Color.WHITE);
            canvas.drawText("Low light — turn on a light", warn.centerX(), warn.centerY() + 4.5f * d, textPaint);
        }

        // 3-2-1 Countdown badge
        if (countdownSec > 0) {
            canvas.drawColor(Color.argb(95, 0, 0, 0));
            canvas.drawCircle(w / 2f, h / 2f, 52f * d, badgeBgPaint);
            countPaint.setColor(Color.WHITE);
            canvas.drawText(String.valueOf(countdownSec), w / 2f, h / 2f + 22f * d, countPaint);
        }
    }

    private float px(float x, int w) {
        return mirror ? (1f - x) * w : x * w;
    }

    private static float vis(NormalizedLandmark p) {
        return p.visibility().orElse(0f);
    }
}
