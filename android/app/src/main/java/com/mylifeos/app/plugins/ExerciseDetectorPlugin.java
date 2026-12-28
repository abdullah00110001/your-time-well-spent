package com.mylifeos.app.plugins;

import android.Manifest;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.mylifeos.app.exercise.ExerciseDetector;

@CapacitorPlugin(
    name = "ExerciseDetectorPlugin",
    permissions = {
        @Permission(alias = "camera", strings = { Manifest.permission.CAMERA })
    }
)
public class ExerciseDetectorPlugin extends Plugin {
    private ExerciseDetector detector;
    private String pendingType = "squat";
    private int pendingTarget = 10;

    @PluginMethod
    public void startExercise(PluginCall call) {
        pendingType = call.getString("type", "squat");
        Integer t = call.getInt("target", 10);
        pendingTarget = t != null ? t : 10;

        if (getPermissionState("camera") != PermissionState.GRANTED) {
            requestPermissionForAlias("camera", call, "cameraPermissionCallback");
            return;
        }
        doStart(call, pendingType, pendingTarget);
    }

    @PermissionCallback
    private void cameraPermissionCallback(PluginCall call) {
        if (getPermissionState("camera") == PermissionState.GRANTED) {
            doStart(call, pendingType, pendingTarget);
        } else {
            call.reject("Camera permission denied", "CAMERA_DENIED");
        }
    }

    private void ensureDetector() {
        if (detector != null) return;
        detector = new ExerciseDetector(getContext(), getActivity(), getActivity(), new ExerciseDetector.Listener() {
            @Override public void onPoseReady() {
                notifyListeners("onPoseReady", new JSObject());
            }
            @Override public void onCount(int count) {
                JSObject d = new JSObject();
                d.put("count", count);
                notifyListeners("onCount", d);
            }
            @Override public void onFormError(String error) {
                JSObject d = new JSObject();
                d.put("error", error);
                notifyListeners("onFormError", d);
            }
            @Override public void onComplete(int count, long durationMs, int formScore) {
                JSObject d = new JSObject();
                d.put("count", count);
                d.put("durationMs", durationMs);
                d.put("formScore", formScore);
                notifyListeners("onComplete", d);
            }
            @Override public void onCountdown(int secondsLeft) {
                JSObject d = new JSObject();
                d.put("secondsLeft", secondsLeft);
                notifyListeners("onCountdown", d);
            }
            @Override public void onLowLight(boolean isLow) {
                JSObject d = new JSObject();
                d.put("isLow", isLow);
                notifyListeners("onLowLight", d);
            }
            @Override public void onPhase(String phase) {
                JSObject d = new JSObject();
                d.put("phase", phase);
                notifyListeners("onPhase", d);
            }
            @Override public void onError(String code, String message) {
                JSObject d = new JSObject();
                d.put("error", code);
                d.put("message", message);
                notifyListeners("onFormError", d);
            }
        });
    }

    private void doStart(PluginCall call, String type, int target) {
        ensureDetector();
        if (!detector.isModelAssetPresent()) {
            call.reject("Missing pose_landmarker_lite.task in android/app/src/main/assets/", "MODEL_MISSING");
            return;
        }
        getActivity().runOnUiThread(() -> {
            detector.start(type, target);
            JSObject ret = new JSObject();
            ret.put("started", true);
            ret.put("type", type);
            ret.put("target", target);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void flipCamera(PluginCall call) {
        if (detector != null) detector.flipCamera();
        call.resolve();
    }

    @PluginMethod
    public void setTorch(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        boolean actual = detector != null && detector.setTorch(on);
        JSObject ret = new JSObject();
        ret.put("on", actual);
        call.resolve(ret);
    }

    @PluginMethod
    public void setVoiceEnabled(PluginCall call) {
        boolean enabled = !Boolean.FALSE.equals(call.getBoolean("enabled", true));
        if (detector != null) detector.setVoiceEnabled(enabled);
        call.resolve();
    }

    @PluginMethod
    public void setPreviewBounds(PluginCall call) {
        float d = getContext().getResources().getDisplayMetrics().density;
        int x = Math.round(call.getFloat("x", 0f) * d);
        int y = Math.round(call.getFloat("y", 0f) * d);
        int w = Math.round(call.getFloat("width", 0f) * d);
        int h = Math.round(call.getFloat("height", 0f) * d);
        if (detector != null && w > 0 && h > 0) {
            detector.setPreviewBounds(x, y, w, h);
        }
        call.resolve();
    }

    @PluginMethod
    public void stopExercise(PluginCall call) {
        if (detector != null) detector.stop();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (detector != null) {
            detector.release();
            detector = null;
        }
        super.handleOnDestroy();
    }
}
