package com.mylifeos.app.exercise;

import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import java.util.List;

public class SquatAnalyzer {
    private static final float MIN_VIS = 0.5f;
    private static final long POSE_LOST_MS = 1000L;
    private static final double DOWN_KNEE_ANGLE = 100.0;
    private static final double UP_KNEE_ANGLE = 160.0;
    private static final double MAX_TORSO_LEAN_DEG = 45.0;

    private boolean isDown = false;
    private long lowConfSinceMs = 0L;
    private long lastErrorMs = 0L;

    public interface Callback {
        void onRep(long nowMs);
        void onFormError(String error);
    }

    public void reset() {
        isDown = false;
        lowConfSinceMs = 0L;
        lastErrorMs = 0L;
    }

    public void analyze(List<NormalizedLandmark> lm, long nowMs, Callback cb) {
        if (lm == null || lm.size() < 29) return;

        boolean useLeft = avgVis(lm, PoseKeypointConstants.LEFT_HIP, PoseKeypointConstants.LEFT_KNEE, PoseKeypointConstants.LEFT_ANKLE)
            >= avgVis(lm, PoseKeypointConstants.RIGHT_HIP, PoseKeypointConstants.RIGHT_KNEE, PoseKeypointConstants.RIGHT_ANKLE);

        NormalizedLandmark sh = lm.get(useLeft ? PoseKeypointConstants.LEFT_SHOULDER : PoseKeypointConstants.RIGHT_SHOULDER);
        NormalizedLandmark hip = lm.get(useLeft ? PoseKeypointConstants.LEFT_HIP : PoseKeypointConstants.RIGHT_HIP);
        NormalizedLandmark knee = lm.get(useLeft ? PoseKeypointConstants.LEFT_KNEE : PoseKeypointConstants.RIGHT_KNEE);
        NormalizedLandmark ank = lm.get(useLeft ? PoseKeypointConstants.LEFT_ANKLE : PoseKeypointConstants.RIGHT_ANKLE);

        if (minVis(sh, hip, knee, ank) < MIN_VIS) {
            if (lowConfSinceMs == 0L) lowConfSinceMs = nowMs;
            else if (nowMs - lowConfSinceMs > POSE_LOST_MS) emitError("pose_lost", nowMs, cb);
            return;
        }
        lowConfSinceMs = 0L;

        // Torso angle from vertical (hip -> shoulder vs straight up (0, -1))
        double tx = sh.x() - hip.x();
        double ty = sh.y() - hip.y();
        double leanDeg = PushupAnalyzer.angleDeg(hip.x(), hip.y() - 1.0, hip.x(), hip.y(), hip.x() + tx, hip.y() + ty);
        if (leanDeg > MAX_TORSO_LEAN_DEG) {
            emitError("lean_forward", nowMs, cb);
        }

        double kneeAngle = PushupAnalyzer.angleDeg(hip.x(), hip.y(), knee.x(), knee.y(), ank.x(), ank.y());
        if (!isDown && kneeAngle < DOWN_KNEE_ANGLE) {
            isDown = true;
        } else if (isDown && kneeAngle > UP_KNEE_ANGLE) {
            isDown = false;
            cb.onRep(nowMs);
        }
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
