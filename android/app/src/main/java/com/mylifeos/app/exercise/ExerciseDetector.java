package com.mylifeos.app.exercise;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.core.content.ContextCompat;
import androidx.lifecycle.LifecycleOwner;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mediapipe.framework.image.BitmapImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class ExerciseDetector {
    private static final String TAG = "ExerciseDetector";
    public static final String MODEL_ASSET = "pose_landmarker_lite.task";
    private static final long MIN_REP_MS = 300L;
    private static final long COUNT_THROTTLE_MS = 200L;

    public interface Listener {
        void onPoseReady();
        void onCount(int count);
        void onFormError(String error);
        void onComplete(int count, long durationMs);
        void onError(String code, String message);
    }

    private final Context context;
    private final LifecycleOwner lifecycleOwner;
    private final Listener listener;
    private final ExerciseStateManager state = new ExerciseStateManager();
    private final PushupAnalyzer pushupAnalyzer = new PushupAnalyzer();
    private final SquatAnalyzer squatAnalyzer = new SquatAnalyzer();
    private final JumpingJackAnalyzer jumpingJackAnalyzer = new JumpingJackAnalyzer();
    private final AtomicBoolean isProcessing = new AtomicBoolean(false);
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private ExecutorService inferenceExecutor;
    private ProcessCameraProvider cameraProvider;
    private PoseLandmarker poseLandmarker;
    private volatile boolean running = false;

    public ExerciseDetector(Context context, LifecycleOwner lifecycleOwner, Listener listener) {
        this.context = context.getApplicationContext();
        this.lifecycleOwner = lifecycleOwner;
        this.listener = listener;
    }

    public boolean isModelAssetPresent() {
        try (AssetFileDescriptor afd = context.getAssets().openFd(MODEL_ASSET)) {
            return afd != null && afd.getLength() > 0;
        } catch (Throwable t) {
            return false;
        }
    }

    public void start(String type, int target) {
        stop();

        if (!isModelAssetPresent()) {
            Log.e(TAG, "Missing asset: " + MODEL_ASSET);
            listener.onError("MODEL_MISSING", "Missing model file: " + MODEL_ASSET);
            return;
        }

        state.start(type, target);
        pushupAnalyzer.reset();
        squatAnalyzer.reset();
        jumpingJackAnalyzer.reset();
        running = true;

        inferenceExecutor = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "ExerciseDetector-Inference");
            t.setPriority(Thread.NORM_PRIORITY - 1);
            return t;
        });

        try {
            BaseOptions baseOptions = BaseOptions.builder()
                .setModelAssetPath(MODEL_ASSET)
                .build();

            PoseLandmarker.PoseLandmarkerOptions options = PoseLandmarker.PoseLandmarkerOptions.builder()
                .setBaseOptions(baseOptions)
                .setRunningMode(RunningMode.LIVE_STREAM)
                .setMinPoseDetectionConfidence(0.5f)
                .setMinPosePresenceConfidence(0.5f)
                .setMinTrackingConfidence(0.5f)
                .setResultListener(this::handlePoseResult)
                .setErrorListener(error -> {
                    Log.e(TAG, "PoseLandmarker runtime error", error);
                    listener.onError("DETECTOR_ERROR", error.getMessage());
                })
                .build();

            poseLandmarker = PoseLandmarker.createFromOptions(context, options);
            bindCamera();
        } catch (Throwable t) {
            Log.e(TAG, "Failed to initialize ExerciseDetector", t);
            stop();
            listener.onError("INIT_FAILED", t.getMessage() != null ? t.getMessage() : "Init failed");
        }
    }

    private void bindCamera() {
        ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(context);
        future.addListener(() -> {
            if (!running) return;
            try {
                cameraProvider = future.get();
                cameraProvider.unbindAll();

                ImageAnalysis analysis = new ImageAnalysis.Builder()
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                    .build();

                analysis.setAnalyzer(inferenceExecutor, this::processFrame);

                CameraSelector selector = CameraSelector.DEFAULT_FRONT_CAMERA;
                if (!cameraProvider.hasCamera(selector)) {
                    selector = CameraSelector.DEFAULT_BACK_CAMERA;
                }
                cameraProvider.bindToLifecycle(lifecycleOwner, selector, analysis);
            } catch (Throwable t) {
                Log.e(TAG, "Camera bind failed", t);
                stop();
                listener.onError("CAMERA_FAILED", t.getMessage() != null ? t.getMessage() : "Camera failed");
            }
        }, ContextCompat.getMainExecutor(context));
    }

    private void processFrame(@NonNull ImageProxy imageProxy) {
        if (!running || poseLandmarker == null || !isProcessing.compareAndSet(false, true)) {
            imageProxy.close();
            return;
        }
        try {
            Bitmap bitmap = imageProxy.toBitmap();
            MPImage mpImage = new BitmapImageBuilder(bitmap).build();
            poseLandmarker.detectAsync(mpImage, SystemClock.uptimeMillis());
        } catch (Throwable t) {
            Log.w(TAG, "Frame processing failed", t);
        } finally {
            isProcessing.set(false);
            imageProxy.close();
        }
    }

    private void handlePoseResult(PoseLandmarkerResult result, MPImage input) {
        if (!running || result == null || result.landmarks() == null || result.landmarks().isEmpty()) {
            return;
        }
        if (state.markPoseReadyIfFirst()) {
            listener.onPoseReady();
        }

        List<NormalizedLandmark> lm = result.landmarks().get(0);
        long nowMs = System.currentTimeMillis();
        String type = state.getExerciseType();

        if ("pushup".equals(type)) {
            pushupAnalyzer.analyze(lm, nowMs, new PushupAnalyzer.Callback() {
                @Override public void onRep(long ts) { handleRep(ts); }
                @Override public void onFormError(String err) { handleFormError(err); }
            });
        } else if ("squat".equals(type) || "squats".equals(type)) {
            squatAnalyzer.analyze(lm, nowMs, new SquatAnalyzer.Callback() {
                @Override public void onRep(long ts) { handleRep(ts); }
                @Override public void onFormError(String err) { handleFormError(err); }
            });
        } else if ("jumpingjack".equals(type) || "jumping_jack".equals(type)) {
            jumpingJackAnalyzer.analyze(lm, nowMs, new JumpingJackAnalyzer.Callback() {
                @Override public void onRep(long ts) { handleRep(ts); }
                @Override public void onFormError(String err) { handleFormError(err); }
            });
        }
    }

    private void handleRep(long nowMs) {
        boolean accepted = state.tryIncrementRep(nowMs, MIN_REP_MS);
        if (!accepted) {
            if (!state.isCompleted()) handleFormError("too_fast");
            return;
        }
        if (state.shouldEmitCount(nowMs, COUNT_THROTTLE_MS)) {
            listener.onCount(state.getCount());
        }
        if (state.isCompleted()) {
            int finalCount = state.getCount();
            long durationMs = state.getDurationMs();
            listener.onComplete(finalCount, durationMs);
            mainHandler.post(this::stop);
        }
    }

    private void handleFormError(String error) {
        state.setFormError(error);
        listener.onFormError(error);
    }

    public void stop() {
        running = false;
        mainHandler.post(() -> {
            try {
                if (cameraProvider != null) {
                    cameraProvider.unbindAll();
                    cameraProvider = null;
                }
            } catch (Throwable t) {
                Log.w(TAG, "Error unbinding camera", t);
            }
        });
        try {
            if (poseLandmarker != null) {
                poseLandmarker.close();
                poseLandmarker = null;
            }
        } catch (Throwable t) {
            Log.w(TAG, "Error closing poseLandmarker", t);
        }
        if (inferenceExecutor != null) {
            inferenceExecutor.shutdownNow();
            inferenceExecutor = null;
        }
        isProcessing.set(false);
        state.reset();
    }
}
