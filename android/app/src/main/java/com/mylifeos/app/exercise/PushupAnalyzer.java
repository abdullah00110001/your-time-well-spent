package com.mylifeos.app.exercise;

import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import java.util.List;

public class PushupAnalyzer {
    private static final float MIN_VIS = 0.5f;
    private static final long POSE_LOST_MS = 1000L;
    private static final long MIN_DOWN_HOLD_MS = 150L;
    private static final double DOWN_ANGLE = 95.0;
    private static final double UP_ANGLE = 158.0;
    private static final double HIP_DEVIATION_MAX = 0.15;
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

        boolean useLeft = avgVis(lm, PoseKeypointConstants.LEFT_SHOULDER, PoseKeypointConstants.LEFT_ELBOW, PoseKeypointConstants.LEFT_WRIST)
            >= avgVis(lm, PoseKeypointConstants.RIGHT_SHOULDER, PoseKeypointConstants.RIGHT_ELBOW, PoseKeypointConstants.RIGHT_WRIST);

        int elIdx = useLeft ? PoseKeypointConstants.LEFT_ELBOW : PoseKeypointConstants.RIGHT_ELBOW;
        NormalizedLandmark sh = lm.get(useLeft ? PoseKeypointConstants.LEFT_SHOULDER : PoseKeypointConstants.RIGHT_SHOULDER);
        NormalizedLandmark el = lm.get(elIdx);
        NormalizedLandmark wr = lm.get(useLeft ? PoseKeypointConstants.LEFT_WRIST : PoseKeypointConstants.RIGHT_WRIST);
        NormalizedLandmark hip = lm.get(useLeft ? PoseKeypointConstants.LEFT_HIP : PoseKeypointConstants.RIGHT_HIP);
        NormalizedLandmark ank = lm.get(useLeft ? PoseKeypointConstants.LEFT_ANKLE : PoseKeypointConstants.RIGHT_ANKLE);

        if (minVis(sh, el, wr, hip, ank) < MIN_VIS) {
            if (lowConfSinceMs == 0L) lowConfSinceMs = nowMs;
            else if (nowMs - lowConfSinceMs > POSE_LOST_MS) emitError("pose_lost", nowMs, cb);
            return;
        }
        lowConfSinceMs = 0L;

        double dx = ank.x() - sh.x();
        if (Math.abs(dx) > 0.05) {
            double t = (hip.x() - sh.x()) / dx;
            double expectedY = sh.y() + t * (ank.y() - sh.y());
            if (Math.abs(hip.y() - expectedY) > HIP_DEVIATION_MAX) {
                emitError("hip_sag", nowMs, cb);
            }
        }

        double rawAngle = angleDeg(sh.x(), sh.y(), el.x(), el.y(), wr.x(), wr.y());
        smoothAngle = hasSmooth ? (EMA_ALPHA * rawAngle + (1.0 - EMA_ALPHA) * smoothAngle) : rawAngle;
        hasSmooth = true;

        if (!isDown && smoothAngle < DOWN_ANGLE) {
            if (downSinceMs == 0L) downSinceMs = nowMs;
            if (nowMs - downSinceMs >= MIN_DOWN_HOLD_MS) isDown = true;
        } else if (!isDown) {
            downSinceMs = 0L;
        } else if (isDown && smoothAngle > UP_ANGLE) {
            isDown = false;
            downSinceMs = 0L;
            cb.onRep(nowMs);
        }

        cb.onMetrics(smoothAngle, isDown ? "UP" : "DOWN", elIdx);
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

    static double angleDeg(double ax, double ay, double bx, double by, double cx, double cy) {
        double v1x = ax - bx, v1y = ay - by;
        double v2x = cx - bx, v2y = cy - by;
        double dot = v1x * v2x + v1y * v2y;
        double n1 = Math.hypot(v1x, v1y), n2 = Math.hypot(v2x, v2y);
        if (n1 < 1e-6 || n2 < 1e-6) return 180.0;
        double cos = Math.max(-1.0, Math.min(1.0, dot / (n1 * n2)));
        return Math.toDegrees(Math.acos(cos));
    }
}
