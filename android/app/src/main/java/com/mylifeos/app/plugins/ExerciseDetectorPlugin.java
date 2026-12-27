package com.mylifeos.app.plugins;

import android.Manifest;
import android.content.pm.PackageManager;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.mylifeos.app.exercise.ExerciseDetector;

@CapacitorPlugin(name = "ExerciseDetectorPlugin")
public class ExerciseDetectorPlugin extends Plugin {
    private ExerciseDetector detector;

    @PluginMethod
    public void startExercise(PluginCall call) {
        String type = call.getString("type", "squat");
        Integer target = call.getInt("target", 10);

        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.CAMERA)
                != PackageManager.PERMISSION_GRANTED) {
            call.reject("Camera permission denied", "CAMERA_DENIED");
            return;
        }

        if (detector == null) {
            detector = new ExerciseDetector(getContext(), getActivity(), new ExerciseDetector.Listener() {
                @Override
                public void onPoseReady() {
                    notifyListeners("onPoseReady", new JSObject());
                }

                @Override
                public void onCount(int count) {
                    JSObject data = new JSObject();
                    data.put("count", count);
                    notifyListeners("onCount", data);
                }

                @Override
                public void onFormError(String error) {
                    JSObject data = new JSObject();
                    data.put("error", error);
                    notifyListeners("onFormError", data);
                }

                @Override
                public void onComplete(int count, long durationMs) {
                    JSObject data = new JSObject();
                    data.put("count", count);
                    data.put("durationMs", durationMs);
                    notifyListeners("onComplete", data);
                }

                @Override
                public void onError(String code, String message) {
                    JSObject data = new JSObject();
                    data.put("error", code);
                    data.put("message", message);
                    notifyListeners("onFormError", data);
                }
            });
        }

        if (!detector.isModelAssetPresent()) {
            call.reject("Missing pose_landmarker_lite.task in android/app/src/main/assets/", "MODEL_MISSING");
            return;
        }

        getActivity().runOnUiThread(() -> {
            detector.start(type, target != null ? target : 10);
            JSObject ret = new JSObject();
            ret.put("started", true);
            ret.put("type", type);
            ret.put("target", target != null ? target : 10);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void stopExercise(PluginCall call) {
        if (detector != null) {
            detector.stop();
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (detector != null) {
            detector.stop();
            detector = null;
        }
        super.handleOnDestroy();
    }
}
