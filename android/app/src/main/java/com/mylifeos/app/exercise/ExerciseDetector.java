package com.mylifeos.app.exercise;

import android.app.Activity;
import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Outline;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewOutlineProvider;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.Preview;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.view.PreviewView;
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

import java.io.InputStream;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class ExerciseDetector {
    private static final String TAG = "ExerciseDetector";
    public static final String MODEL_ASSET = "pose_landmarker_lite.task";
    private static final long MIN_REP_MS = 300L;
    private static final long COUNT_THROTTLE_MS = 180L;
    private static final long STALE_PROCESSING_MS = 1500L;

    public interface Listener {
        void onPoseReady();
        void onCount(int count);
        void onFormError(String error);
        void onComplete(int count, long durationMs);
        void onError(String code, String message);
    }

    private final Context context;
    private final Activity activity;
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
    private FrameLayout overlayContainer;
    private PreviewView previewView;
    private PoseOverlayView poseOverlayView;

    private volatile boolean running = false;
    private volatile boolean useFrontCamera = true;
    private volatile long lastFrameSentMs = 0L;
    private volatile long lastTimestampMs = 0L;
    private volatile int lastInputW = 1;
    private volatile int lastInputH = 1;
    private volatile long lastWarningUntilMs = 0L;

    public ExerciseDetector(Context context, Activity activity, LifecycleOwner lifecycleOwner, Listener listener) {
        this.context = context.getApplicationContext();
        this.activity = activity;
        this.lifecycleOwner = lifecycleOwner;
        this.listener = listener;
    }

    /** Works for both uncompressed (openFd) and compressed (open) APK assets. */
    public boolean isModelAssetPresent() {
        try (AssetFileDescriptor afd = context.getAssets().openFd(MODEL_ASSET)) {
            if (afd != null && afd.getLength() > 0) return true;
        } catch (Throwable ignored) {
            // Asset may be compressed inside APK; verify via InputStream below.
        }
        try (InputStream is = context.getAssets().open(MODEL_ASSET)) {
            byte[] buf = new byte[16];
            return is != null && is.read(buf) > 0;
        } catch (Throwable t) {
            Log.e(TAG, "Model asset not accessible: " + MODEL_ASSET, t);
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
        lastFrameSentMs = 0L;
        lastWarningUntilMs = 0L;
        isProcessing.set(false);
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
                .setMinPoseDetectionConfidence(0.45f)
                .setMinPosePresenceConfidence(0.45f)
                .setMinTrackingConfidence(0.45f)
                .setResultListener(this::handlePoseResult)
                .setErrorListener(error -> {
                    isProcessing.set(false);
                    Log.e(TAG, "PoseLandmarker runtime error", error);
                    listener.onError("DETECTOR_ERROR", error.getMessage() != null ? error.getMessage() : "Detector error");
                })
                .build();

            poseLandmarker = PoseLandmarker.createFromOptions(context, options);
            attachPreviewOverlay();
            bindCamera();
        } catch (Throwable t) {
            Log.e(TAG, "Failed to initialize ExerciseDetector", t);
            stop();
            listener.onError("INIT_FAILED", t.getMessage() != null ? t.getMessage() : "Init failed");
        }
    }

    private int dp(float val) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, val, activity.getResources().getDisplayMetrics()
        ));
    }

    private void attachPreviewOverlay() {
        mainHandler.post(() -> {
            if (!running || activity == null) return;
            detachPreviewOverlayImmediate();

            ViewGroup root = activity.findViewById(android.R.id.content);
            if (root == null) return;

            final float cornerPx = dp(24);
            FrameLayout container = new FrameLayout(activity);
            container.setClickable(false);
            container.setFocusable(false);
            container.setElevation(dp(12));
            container.setClipToOutline(true);
            container.setOutlineProvider(new ViewOutlineProvider() {
                @Override
                public void getOutline(View view, Outline outline) {
                    outline.setRoundRect(0, 0, view.getWidth(), view.getHeight(), cornerPx);
                }
            });

            GradientDrawable bg = new GradientDrawable();
            bg.setColor(Color.parseColor("#0B1120"));
            bg.setCornerRadius(cornerPx);
            bg.setStroke(dp(2), Color.parseColor("#38BDF8"));
            container.setBackground(bg);

            PreviewView pv = new PreviewView(activity);
            pv.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
            pv.setScaleType(PreviewView.ScaleType.FILL_CENTER);
            pv.setClickable(false);
            pv.setFocusable(false);

            PoseOverlayView ov = new PoseOverlayView(activity);

            container.addView(pv, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            ));
            container.addView(ov, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            ));

            // Keep top header / counter & bottom form hint / Skip button fully clickable in React
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            );
            lp.gravity = Gravity.CENTER;
            lp.topMargin = dp(175);
            lp.bottomMargin = dp(125);
            lp.leftMargin = dp(16);
            lp.rightMargin = dp(16);

            root.addView(container, lp);
            overlayContainer = container;
            previewView = pv;
            poseOverlayView = ov;
        });
    }

    private void detachPreviewOverlayImmediate() {
        try {
            if (overlayContainer != null && overlayContainer.getParent() instanceof ViewGroup) {
                ((ViewGroup) overlayContainer.getParent()).removeView(overlayContainer);
            }
        } catch (Throwable ignored) {}
        overlayContainer = null;
        previewView = null;
        poseOverlayView = null;
    }

    private void bindCamera() {
        ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(context);
        future.addListener(() -> {
            if (!running) return;
            try {
                cameraProvider = future.get();
                cameraProvider.unbindAll();

                CameraSelector selector = CameraSelector.DEFAULT_FRONT_CAMERA;
                if (cameraProvider.hasCamera(selector)) {
                    useFrontCamera = true;
                } else {
                    selector = CameraSelector.DEFAULT_BACK_CAMERA;
                    useFrontCamera = false;
                }

                ImageAnalysis analysis = new ImageAnalysis.Builder()
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                    .build();
                analysis.setAnalyzer(inferenceExecutor, this::processFrame);

                Preview preview = null;
                if (previewView != null) {
                    preview = new Preview.Builder().build();
                    preview.setSurfaceProvider(previewView.getSurfaceProvider());
                }

                if (preview != null) {
                    cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview, analysis);
                } else {
                    cameraProvider.bindToLifecycle(lifecycleOwner, selector, analysis);
                }
            } catch (Throwable t) {
                Log.e(TAG, "Camera bind failed", t);
                stop();
                listener.onError("CAMERA_FAILED", t.getMessage() != null ? t.getMessage() : "Camera failed");
            }
        }, ContextCompat.getMainExecutor(context));
    }

    private void processFrame(@NonNull ImageProxy imageProxy) {
        long now = SystemClock.uptimeMillis();
        if (!running || poseLandmarker == null) {
            imageProxy.close();
            return;
        }
        // Prevent permanent stall if MediaPipe callback is delayed
        if (isProcessing.get() && (now - lastFrameSentMs) > STALE_PROCESSING_MS) {
            isProcessing.set(false);
        }
        if (!isProcessing.compareAndSet(false, true)) {
            imageProxy.close();
            return;
        }

        try {
            Bitmap raw = imageProxy.toBitmap();
            int rotation = imageProxy.getImageInfo().getRotationDegrees();
            Matrix matrix = new Matrix();
            if (rotation != 0) {
                matrix.postRotate(rotation);
            }
            if (useFrontCamera) {
                matrix.postScale(-1f, 1f);
            }
            Bitmap oriented = (rotation != 0 || useFrontCamera)
                ? Bitmap.createBitmap(raw, 0, 0, raw.getWidth(), raw.getHeight(), matrix, true)
                : raw;

            lastInputW = oriented.getWidth();
            lastInputH = oriented.getHeight();
            long ts = Math.max(lastTimestampMs + 1L, now);
            lastTimestampMs = ts;
            lastFrameSentMs = now;

            MPImage mpImage = new BitmapImageBuilder(oriented).build();
            poseLandmarker.detectAsync(mpImage, ts);
        } catch (Throwable t) {
            isProcessing.set(false);
            Log.w(TAG, "Frame processing failed", t);
        } finally {
            imageProxy.close();
        }
    }

    private void handlePoseResult(PoseLandmarkerResult result, MPImage input) {
        isProcessing.set(false);
        if (!running || result == null || result.landmarks() == null || result.landmarks().isEmpty()) {
            if (poseOverlayView != null) poseOverlayView.clearPose();
            return;
        }
        if (state.markPoseReadyIfFirst()) {
            listener.onPoseReady();
        }

        List<NormalizedLandmark> lm = result.landmarks().get(0);
        long nowMs = System.currentTimeMillis();
        boolean warning = nowMs < lastWarningUntilMs;

        if (poseOverlayView != null) {
            poseOverlayView.updatePose(lm, lastInputW, lastInputH, warning);
        }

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
        if (poseOverlayView != null) {
            poseOverlayView.triggerRepFlash();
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
        lastWarningUntilMs = System.currentTimeMillis() + 1400L;
        state.setFormError(error);
        listener.onFormError(error);
    }

    public void stop() {
        running = false;
        mainHandler.post(() -> {
            detachPreviewOverlayImmediate();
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
