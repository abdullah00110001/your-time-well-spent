package com.mylifeos.app.exercise;

import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import java.util.List;

public class JumpingJackAnalyzer {
    private static final float MIN_VIS = 0.5f;
    private static final long ANKLE_LOST_MS = 2000L;
    private static final long POSE_LOST_MS = 1000L;

    private boolean isOpen = false;
    private long lowConfSinceMs = 0L;
    private long anklesLostSinceMs = 0L;
    private long lastErrorMs = 0L;

    public interface Callback {
        void onRep(long nowMs);
        void onFormError(String error);
    }

    public void reset() {
        isOpen = false;
        lowConfSinceMs = 0L;
        anklesLostSinceMs = 0L;
        lastErrorMs = 0L;
    }

    public void analyze(List<NormalizedLandmark> lm, long nowMs, Callback cb) {
        if (lm == null || lm.size() < 29) return;

        NormalizedLandmark nose = lm.get(PoseKeypointConstants.NOSE);
        NormalizedLandmark ls = lm.get(PoseKeypointConstants.LEFT_SHOULDER);
        NormalizedLandmark rs = lm.get(PoseKeypointConstants.RIGHT_SHOULDER);
        NormalizedLandmark lw = lm.get(PoseKeypointConstants.LEFT_WRIST);
        NormalizedLandmark rw = lm.get(PoseKeypointConstants.RIGHT_WRIST);
        NormalizedLandmark la = lm.get(PoseKeypointConstants.LEFT_ANKLE);
        NormalizedLandmark ra = lm.get(PoseKeypointConstants.RIGHT_ANKLE);

        if (vis(la) < MIN_VIS || vis(ra) < MIN_VIS) {
            if (anklesLostSinceMs == 0L) anklesLostSinceMs = nowMs;
            else if (nowMs - anklesLostSinceMs > ANKLE_LOST_MS) emitError("pose_lost", nowMs, cb);
            return;
        }
        anklesLostSinceMs = 0L;

        if (minVis(nose, ls, rs, lw, rw) < MIN_VIS) {
            if (lowConfSinceMs == 0L) lowConfSinceMs = nowMs;
            else if (nowMs - lowConfSinceMs > POSE_LOST_MS) emitError("pose_lost", nowMs, cb);
            return;
        }
        lowConfSinceMs = 0L;

        double shoulderWidth = Math.max(0.05, Math.abs(ls.x() - rs.x()));
        double ankleWidth = Math.abs(la.x() - ra.x());
        boolean wristsUp = lw.y() < nose.y() && rw.y() < nose.y();
        boolean wristsDown = lw.y() > Math.max(ls.y(), rs.y()) + 0.05 && rw.y() > Math.max(ls.y(), rs.y()) + 0.05;
        boolean legsOpen = ankleWidth > 1.5 * shoulderWidth;
        boolean legsClosed = ankleWidth < 1.15 * shoulderWidth;

        if (!isOpen && wristsUp && legsOpen) {
            isOpen = true;
        } else if (isOpen && wristsDown && legsClosed) {
            isOpen = false;
            cb.onRep(nowMs);
        }
    }

    private void emitError(String err, long nowMs, Callback cb) {
        if (nowMs - lastErrorMs > 1200L) {
            lastErrorMs = nowMs;
            cb.onFormError(err);
        }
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
