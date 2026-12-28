package com.mylifeos.app.exercise;

import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import java.util.List;

public class SquatAnalyzer {
    private static final float MIN_VIS = 0.5f;
    private static final long POSE_LOST_MS = 1000L;
    private static final long MIN_DOWN_HOLD_MS = 150L;
    private static final double DOWN_KNEE_ANGLE = 102.0;
    private static final double UP_KNEE_ANGLE = 158.0;
    private static final double MAX_TORSO_LEAN_DEG = 45.0;
    private static final double EMA_ALPHA = 0.35;

    private boolean isDown = false;
    private boolean hasSmooth = false;
    private double smoothAngle = 180.0;
    private long downSinceMs = 0L;
    private long lowConfSinceMs = 0L;
    private long lastErrorMs = 0L;

    public interface Callback {
        void onRep(long nowMs);
        void onFormError(String error);
        void onMetrics(double angleDeg, String phase, int jointIndex);
    }

    public void reset() {
        isDown = false;
        hasSmooth = false;
        smoothAngle = 180.0;
        downSinceMs = 0L;
        lowConfSinceMs = 0L;
        lastErrorMs = 0L;
    }

    public void analyze(List<NormalizedLandmark> lm, long nowMs, Callback cb) {
        if (lm == null || lm.size() < 29) return;

        boolean useLeft = avgVis(lm, PoseKeypointConstants.LEFT_HIP, PoseKeypointConstants.LEFT_KNEE, PoseKeypointConstants.LEFT_ANKLE)
            >= avgVis(lm, PoseKeypointConstants.RIGHT_HIP, PoseKeypointConstants.RIGHT_KNEE, PoseKeypointConstants.RIGHT_ANKLE);

        int kneeIdx = useLeft ? PoseKeypointConstants.LEFT_KNEE : PoseKeypointConstants.RIGHT_KNEE;
        NormalizedLandmark sh = lm.get(useLeft ? PoseKeypointConstants.LEFT_SHOULDER : PoseKeypointConstants.RIGHT_SHOULDER);
        NormalizedLandmark hip = lm.get(useLeft ? PoseKeypointConstants.LEFT_HIP : PoseKeypointConstants.RIGHT_HIP);
        NormalizedLandmark knee = lm.get(kneeIdx);
        NormalizedLandmark ank = lm.get(useLeft ? PoseKeypointConstants.LEFT_ANKLE : PoseKeypointConstants.RIGHT_ANKLE);

        if (minVis(sh, hip, knee, ank) < MIN_VIS) {
            if (lowConfSinceMs == 0L) lowConfSinceMs = nowMs;
            else if (nowMs - lowConfSinceMs > POSE_LOST_MS) emitError("pose_lost", nowMs, cb);
            return;
        }
        lowConfSinceMs = 0L;

        double tx = sh.x() - hip.x();
        double ty = sh.y() - hip.y();
        double leanDeg = PushupAnalyzer.angleDeg(hip.x(), hip.y() - 1.0, hip.x(), hip.y(), hip.x() + tx, hip.y() + ty);
        if (leanDeg > MAX_TORSO_LEAN_DEG) {
            emitError("lean_forward", nowMs, cb);
        }

        double rawAngle = PushupAnalyzer.angleDeg(hip.x(), hip.y(), knee.x(), knee.y(), ank.x(), ank.y());
        smoothAngle = hasSmooth ? (EMA_ALPHA * rawAngle + (1.0 - EMA_ALPHA) * smoothAngle) : rawAngle;
        hasSmooth = true;

        if (!isDown && smoothAngle < DOWN_KNEE_ANGLE) {
            if (downSinceMs == 0L) downSinceMs = nowMs;
            if (nowMs - downSinceMs >= MIN_DOWN_HOLD_MS) isDown = true;
        } else if (!isDown) {
            downSinceMs = 0L;
        } else if (isDown && smoothAngle > UP_KNEE_ANGLE) {
            isDown = false;
            downSinceMs = 0L;
            cb.onRep(nowMs);
        }

        cb.onMetrics(smoothAngle, isDown ? "UP" : "DOWN", kneeIdx);
    }

    private void emitError(String err, long nowMs, Callback cb) {
        if (nowMs - lastErrorMs > 1200L) {
            lastErrorMs = nowMs;
            cb.onFormError(err);
        }
    }

    private static float avgVis(List<NormalizedLandmark> lm, int a, int b, int c) {
        return (vis(lm.get(a)) + vis(lm.get(b)) + vis(lm.get(c))) / 3f;
    }

    private static float minVis(NormalizedLandmark... pts) {
        float m = 1f;
        for (NormalizedLandmark p : pts) m = Math.min(m, vis(p));
        return m;
    }

    private static float vis(NormalizedLandmark p) {
        return p.visibility().orElse(0f);
    }
}
