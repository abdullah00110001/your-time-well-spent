package com.mylifeos.app.exercise;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.view.View;

import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;

import java.util.List;

/**
 * Lightweight native overlay that draws MediaPipe Pose skeleton lines and
 * glowing joint dots directly over CameraX PreviewView (FILL_CENTER matched).
 */
public class PoseOverlayView extends View {
    private static final float MIN_VIS = 0.45f;

    private static final int[][] CONNECTIONS = new int[][]{
        {11, 12}, {11, 23}, {12, 24}, {23, 24},          // Torso
        {11, 13}, {13, 15},                              // Left arm
        {12, 14}, {14, 16},                              // Right arm
        {23, 25}, {25, 27}, {27, 29}, {27, 31},          // Left leg
        {24, 26}, {26, 28}, {28, 30}, {28, 32},          // Right leg
        {0, 11}, {0, 12}                                 // Head link
    };

    private static final int[] KEY_JOINTS = new int[]{
        0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28
    };

    private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint dotGlowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint dotCorePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint dotRingPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    private volatile List<NormalizedLandmark> landmarks;
    private volatile int imageWidth = 1;
    private volatile int imageHeight = 1;
    private volatile boolean hasWarning = false;
    private volatile long repFlashUntilMs = 0L;

    public PoseOverlayView(Context context) {
        super(context);
        setWillNotDraw(false);
        setClickable(false);
        setFocusable(false);

        linePaint.setStyle(Paint.Style.STROKE);
        linePaint.setStrokeWidth(7f);
        linePaint.setStrokeCap(Paint.Cap.ROUND);

        dotGlowPaint.setStyle(Paint.Style.FILL);
        dotCorePaint.setStyle(Paint.Style.FILL);
        dotCorePaint.setColor(Color.WHITE);

        dotRingPaint.setStyle(Paint.Style.STROKE);
        dotRingPaint.setStrokeWidth(3.5f);
    }

    public void updatePose(List<NormalizedLandmark> lm, int imgW, int imgH, boolean warning) {
        this.landmarks = lm;
        this.imageWidth = Math.max(1, imgW);
        this.imageHeight = Math.max(1, imgH);
        this.hasWarning = warning;
        postInvalidateOnAnimation();
    }

    public void triggerRepFlash() {
        this.repFlashUntilMs = System.currentTimeMillis() + 350L;
        postInvalidateOnAnimation();
    }

    public void clearPose() {
        this.landmarks = null;
        this.hasWarning = false;
        postInvalidateOnAnimation();
    }

    private float vis(NormalizedLandmark p) {
        return p.visibility().orElse(0f);
    }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        List<NormalizedLandmark> lm = this.landmarks;
        if (lm == null || lm.size() < 29) return;

        float viewW = getWidth();
        float viewH = getHeight();
        if (viewW <= 0 || viewH <= 0) return;

        // Match PreviewView ScaleType.FILL_CENTER
        float scale = Math.max(viewW / (float) imageWidth, viewH / (float) imageHeight);
        float offsetX = (viewW - imageWidth * scale) * 0.5f;
        float offsetY = (viewH - imageHeight * scale) * 0.5f;

        boolean flash = System.currentTimeMillis() < repFlashUntilMs;
        int accent = flash
            ? Color.parseColor("#34D399") // bright emerald flash on rep
            : hasWarning
                ? Color.parseColor("#F59E0B") // amber on form warning
                : Color.parseColor("#38BDF8"); // clean cyan-blue tracking

        int glowColor = flash
            ? Color.argb(110, 52, 211, 153)
            : hasWarning
                ? Color.argb(100, 245, 158, 11)
                : Color.argb(95, 56, 189, 248);

        linePaint.setColor(Color.argb(220, Color.red(accent), Color.green(accent), Color.blue(accent)));
        dotGlowPaint.setColor(glowColor);
        dotRingPaint.setColor(accent);

        // Draw skeleton connections
        for (int[] c : CONNECTIONS) {
            if (c[0] >= lm.size() || c[1] >= lm.size()) continue;
            NormalizedLandmark a = lm.get(c[0]);
            NormalizedLandmark b = lm.get(c[1]);
            if (vis(a) < MIN_VIS || vis(b) < MIN_VIS) continue;

            float ax = a.x() * imageWidth * scale + offsetX;
            float ay = a.y() * imageHeight * scale + offsetY;
            float bx = b.x() * imageWidth * scale + offsetX;
            float by = b.y() * imageHeight * scale + offsetY;
            canvas.drawLine(ax, ay, bx, by, linePaint);
        }

        // Draw glowing joint dots
        float glowR = flash ? 22f : 16f;
        float ringR = flash ? 11f : 8.5f;
        float coreR = flash ? 6f : 4.5f;
        for (int idx : KEY_JOINTS) {
            if (idx >= lm.size()) continue;
            NormalizedLandmark p = lm.get(idx);
            if (vis(p) < MIN_VIS) continue;

            float px = p.x() * imageWidth * scale + offsetX;
            float py = p.y() * imageHeight * scale + offsetY;
            canvas.drawCircle(px, py, glowR, dotGlowPaint);
            canvas.drawCircle(px, py, ringR, dotRingPaint);
            canvas.drawCircle(px, py, coreR, dotCorePaint);
        }

        if (flash) {
            postInvalidateOnAnimation();
        }
    }
}
