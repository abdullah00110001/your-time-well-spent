package com.mylifeos.app.exercise;

import android.app.Activity;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;
import android.util.Size;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.camera.core.Camera;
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
import com.google.mediapipe.tasks.core.Delegate;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarker;
import com.google.mediapipe.tasks.vision.poselandmarker.PoseLandmarkerResult;
import com.mylifeos.app.rise.service.AlarmSoundService;

import java.io.InputStream;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

public class ExerciseDetector {
    private static final String TAG = "ExerciseDetector";
    public static final String MODEL_ASSET = "pose_landmarker_lite.task";
    private static final long MIN_REP_MS = 300L;
    private static final long COUNT_THROTTLE_MS = 180L;
    private static final long IDLE_RAMP_BACK_MS = 10_000L;
    private static final float ACTIVE_DUCK = 0.30f;
    private static final float SPEAK_DUCK = 0.10f;

    public interface Listener {
        void onPoseReady();
        void onCount(int count);
        void onFormError(String error);
        void onComplete(int count, long durationMs, int formScore);
        void onCountdown(int secondsLeft);
        void onLowLight(boolean isLow);
        void onPhase(String phase);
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
    private Camera boundCamera;
    private PoseLandmarker poseLandmarker;
    private FrameLayout previewContainer;
    private PreviewView previewView;
    private PoseOverlayView overlayView;
    private TextToSpeech tts;
    private ToneGenerator toneGen;
    private Vibrator vibrator;

    private volatile boolean running = false;
    private volatile boolean useFrontCamera = true;
    private volatile boolean torchOn = false;
    private volatile boolean voiceEnabled = true;
    private volatile boolean countdownStarted = false;
    private volatile boolean countdownDone = false;
    private final Object landmarkerLock = new Object();
    private volatile long lastBrightnessCheckMs = 0L;
    private volatile long lastFrameSentMs = 0L;
    private volatile long processingStartedMs = 0L;
    private static final long MIN_FRAME_INTERVAL_MS = 90L;
    private static final long PROCESSING_STALE_MS = 3000L;
    private volatile long lastFrameSentMs = 0L;
    private volatile long processingStartedMs = 0L;
    private static final long MIN_FRAME_INTERVAL_MS = 90L; // ~11 fps max on CPU
    private static final long PROCESSING_STALE_MS = 3000L;
    private volatile int frameLeft = -1, frameTop = -1, frameW = -1, frameH = -1;

    private final Runnable idleWatcher = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            long idle = System.currentTimeMillis() - state.getLastActivityMs();
            if (idle >= IDLE_RAMP_BACK_MS) {
                AlarmSoundService.setDuckLevel(1.0f);
            } else {
                AlarmSoundService.setDuckLevel(ACTIVE_DUCK);
            }
            mainHandler.postDelayed(this, 1000L);
        }
    };

    public ExerciseDetector(Context context, Activity activity, LifecycleOwner lifecycleOwner, Listener listener) {
        this.context = context.getApplicationContext();
        this.activity = activity;
        this.lifecycleOwner = lifecycleOwner;
        this.listener = listener;
        this.vibrator = (Vibrator) this.context.getSystemService(Context.VIBRATOR_SERVICE);
        initTts();
    }

    private void initTts() {
        try {
            tts = new TextToSpeech(context, status -> {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    tts.setLanguage(Locale.US);
                    tts.setSpeechRate(1.12f);
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String utteranceId) {
                            AlarmSoundService.setDuckLevel(SPEAK_DUCK);
                        }
                        @Override public void onDone(String utteranceId) {
                            if (running) AlarmSoundService.setDuckLevel(ACTIVE_DUCK);
                        }
                        @Override public void onError(String utteranceId) {
                            if (running) AlarmSoundService.setDuckLevel(ACTIVE_DUCK);
                        }
                    });
                }
            });
            toneGen = new ToneGenerator(AudioManager.STREAM_ALARM, 65);
        } catch (Throwable t) {
            Log.w(TAG, "TTS/Tone init warning", t);
        }
    }

    public boolean isModelAssetPresent() {
        try (InputStream is = context.getAssets().open(MODEL_ASSET)) {
            return is != null;
        } catch (Throwable t) {
            return false;
        }
    }

    public void setPreviewBounds(int leftPx, int topPx, int widthPx, int heightPx) {
        this.frameLeft = leftPx;
        this.frameTop = topPx;
        this.frameW = widthPx;
        this.frameH = heightPx;
        mainHandler.post(this::applyPreviewBounds);
    }

    public void setVoiceEnabled(boolean enabled) {
        this.voiceEnabled = enabled;
    }

    public void flipCamera() {
        if (!running) return;
        useFrontCamera = !useFrontCamera;
        torchOn = false;
        mainHandler.post(this::bindCamera);
    }

    public boolean setTorch(boolean on) {
        torchOn = on && !useFrontCamera;
        try {
            if (boundCamera != null && boundCamera.getCameraInfo().hasFlashUnit()) {
                boundCamera.getCameraControl().enableTorch(torchOn);
                return torchOn;
            }
        } catch (Throwable t) {
            Log.w(TAG, "Torch toggle failed", t);
        }
        return false;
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
        countdownStarted = false;
        countdownDone = false;
        running = true;

        // Duck alarm while user actively starts the exercise
        AlarmSoundService.setDuckLevel(ACTIVE_DUCK);
        mainHandler.postDelayed(idleWatcher, 1000L);

        mainHandler.post(() -> {
            activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            attachPreviewCard();
        });

        inferenceExecutor = Executors.newSingleThreadExecutor(r -> {
            Thread t = new Thread(r, "ExerciseDetector-Inference");
            t.setPriority(Thread.NORM_PRIORITY - 1);
            return t;
        });

        try {
            // CPU-only mode: avoids GPU/OpenGL errors on devices without GPU support
            poseLandmarker = createLandmarker(false);
            Log.i(TAG, "PoseLandmarker initialized on CPU delegate");
        } catch (Throwable cpuErr) {
            Log.e(TAG, "Failed to initialize PoseLandmarker on CPU", cpuErr);
            stop();
            listener.onError("INIT_FAILED", cpuErr.getMessage() != null ? cpuErr.getMessage() : "CPU init failed");
            return;
        }

        bindCamera();
    }

    private PoseLandmarker createLandmarker(boolean tryGpu) {
        BaseOptions.Builder baseBuilder = BaseOptions.builder().setModelAssetPath(MODEL_ASSET);
        baseBuilder.setDelegate(Delegate.CPU);

        PoseLandmarker.PoseLandmarkerOptions options = PoseLandmarker.PoseLandmarkerOptions.builder()
            .setBaseOptions(baseBuilder.build())
            .setRunningMode(RunningMode.LIVE_STREAM)
            .setMinPoseDetectionConfidence(0.5f)
            .setMinPosePresenceConfidence(0.5f)
            .setMinTrackingConfidence(0.5f)
            .setResultListener(this::handlePoseResult)
            .setErrorListener(error -> {
                isProcessing.set(false);
                Log.e(TAG, "PoseLandmarker runtime error", error);
                listener.onError("DETECTOR_ERROR", error.getMessage());
            })
            .build();
        return PoseLandmarker.createFromOptions(context, options);
    }

    private void attachPreviewCard() {
        removePreviewCard();
        float d = context.getResources().getDisplayMetrics().density;

        previewContainer = new FrameLayout(activity);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(Color.parseColor("#0F172A"));
        bg.setCornerRadius(20f * d);
        previewContainer.setBackground(bg);
        previewContainer.setClipToOutline(true);

        previewView = new PreviewView(activity);
        previewView.setScaleType(PreviewView.ScaleType.FILL_CENTER);
        previewContainer.addView(previewView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        overlayView = new PoseOverlayView(activity);
        previewContainer.addView(overlayView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        ViewGroup root = activity.findViewById(android.R.id.content);
        root.addView(previewContainer, buildPreviewLayoutParams(d));
        applyPreviewBounds();
    }

    private FrameLayout.LayoutParams buildPreviewLayoutParams(float d) {
        if (frameW > 0 && frameH > 0) {
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(frameW, frameH);
            lp.leftMargin = Math.max(0, frameLeft);
            lp.topMargin = Math.max(0, frameTop);
            return lp;
        }
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        lp.leftMargin = Math.round(18f * d);
        lp.rightMargin = Math.round(18f * d);
        lp.topMargin = Math.round(168f * d);
        lp.bottomMargin = Math.round(140f * d);
        lp.gravity = Gravity.CENTER;
        return lp;
    }

    private void applyPreviewBounds() {
        if (previewContainer == null) return;
        float d = context.getResources().getDisplayMetrics().density;
        previewContainer.setLayoutParams(buildPreviewLayoutParams(d));
    }

    private void removePreviewCard() {
        if (previewContainer != null) {
            try {
                ViewGroup parent = (ViewGroup) previewContainer.getParent();
                if (parent != null) parent.removeView(previewContainer);
            } catch (Throwable ignored) {}
            previewContainer = null;
            previewView = null;
            overlayView = null;
        }
    }

    private void bindCamera() {
        ListenableFuture<ProcessCameraProvider> future = ProcessCameraProvider.getInstance(context);
        future.addListener(() -> {
            if (!running) return;
            try {
                cameraProvider = future.get();
                cameraProvider.unbindAll();

                Preview preview = new Preview.Builder()
                    .setTargetResolution(new Size(480, 640))
                    .build();
                if (previewView != null) {
                    preview.setSurfaceProvider(previewView.getSurfaceProvider());
                }

                ImageAnalysis analysis = new ImageAnalysis.Builder()
                    .setTargetResolution(new Size(320, 480))
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_RGBA_8888)
                    .build();

                analysis.setAnalyzer(inferenceExecutor, this::processFrame);

                CameraSelector selector = useFrontCamera
                    ? CameraSelector.DEFAULT_FRONT_CAMERA
                    : CameraSelector.DEFAULT_BACK_CAMERA;
                if (!cameraProvider.hasCamera(selector)) {
                    selector = useFrontCamera
                        ? CameraSelector.DEFAULT_BACK_CAMERA
                        : CameraSelector.DEFAULT_FRONT_CAMERA;
                    useFrontCamera = (selector == CameraSelector.DEFAULT_FRONT_CAMERA);
                }

                boundCamera = cameraProvider.bindToLifecycle(lifecycleOwner, selector, preview, analysis);
                if (torchOn && !useFrontCamera && boundCamera.getCameraInfo().hasFlashUnit()) {
                    boundCamera.getCameraControl().enableTorch(true);
                }
            } catch (Throwable t) {
                Log.e(TAG, "Camera bind failed", t);
                stop();
                listener.onError("CAMERA_FAILED", t.getMessage() != null ? t.getMessage() : "Camera failed");
            }
        }, ContextCompat.getMainExecutor(context));
    }

    private void processFrame(@NonNull ImageProxy imageProxy) {
        long frameNow = SystemClock.uptimeMillis();
        if (!running || poseLandmarker == null) {
            imageProxy.close();
            return;
        }
        if (isProcessing.get() && (frameNow - processingStartedMs) > PROCESSING_STALE_MS) {
            Log.w(TAG, "Resetting stale processing lock after " + (frameNow - processingStartedMs) + "ms");
            isProcessing.set(false);
        }
        if ((frameNow - lastFrameSentMs) < MIN_FRAME_INTERVAL_MS || !isProcessing.compareAndSet(false, true)) {
            imageProxy.close();
            return;
        }
        lastFrameSentMs = frameNow;
        processingStartedMs = frameNow;
        try {
            Bitmap rawBitmap = imageProxy.toBitmap();
            int rotation = imageProxy.getImageInfo().getRotationDegrees();
            Bitmap bitmap = rawBitmap;
            if (rotation != 0 || useFrontCamera) {
                Matrix matrix = new Matrix();
                if (rotation != 0) matrix.postRotate(rotation);
                if (useFrontCamera) matrix.postScale(-1f, 1f);
                bitmap = Bitmap.createBitmap(rawBitmap, 0, 0, rawBitmap.getWidth(), rawBitmap.getHeight(), matrix, true);
                if (bitmap != rawBitmap) rawBitmap.recycle();
            }
            long nowMs = System.currentTimeMillis();
            if (nowMs - lastBrightnessCheckMs > 1200L) {
                lastBrightnessCheckMs = nowMs;
                boolean low = isFrameDark(bitmap);
                if (overlayView != null) overlayView.setLowLight(low);
                listener.onLowLight(low);
            }
            MPImage mpImage = new BitmapImageBuilder(bitmap).build();
            synchronized (landmarkerLock) {
                if (running && poseLandmarker != null) {
                    poseLandmarker.detectAsync(mpImage, SystemClock.uptimeMillis());
                } else {
                    isProcessing.set(false);
                }
            }
        } catch (Throwable t) {
            isProcessing.set(false);
            Log.w(TAG, "Frame processing failed", t);
        } finally {
            imageProxy.close();
        }
    }

    private boolean isFrameDark(Bitmap bmp) {
        if (bmp == null) return false;
        int stepX = Math.max(1, bmp.getWidth() / 16);
        int stepY = Math.max(1, bmp.getHeight() / 16);
        long sum = 0;
        int n = 0;
        for (int y = 0; y < bmp.getHeight(); y += stepY) {
            for (int x = 0; x < bmp.getWidth(); x += stepX) {
                int p = bmp.getPixel(x, y);
                int lum = (int) (0.299 * Color.red(p) + 0.587 * Color.green(p) + 0.114 * Color.blue(p));
                sum += lum;
                n++;
            }
        }
        return n > 0 && (sum / n) < 42;
    }

    private void handlePoseResult(PoseLandmarkerResult result, MPImage input) {
        isProcessing.set(false);
        if (!running || result == null || result.landmarks() == null || result.landmarks().isEmpty()) {
            if (overlayView != null) overlayView.setLandmarks(null, false);
            return;
        }

        List<NormalizedLandmark> lm = result.landmarks().get(0);
        if (overlayView != null) overlayView.setLandmarks(lm, false);

        if (state.markPoseReadyIfFirst()) {
            listener.onPoseReady();
            startCountdownIfNeeded();
        }

        if (!countdownDone) return;

        long nowMs = System.currentTimeMillis();
        String type = state.getExerciseType();

        if ("pushup".equals(type)) {
            pushupAnalyzer.analyze(lm, nowMs, new PushupAnalyzer.Callback() {
                @Override public void onRep(long ts) { handleRep(ts); }
                @Override public void onFormError(String err) { handleFormError(err); }
                @Override public void onMetrics(double angle, String phase, int jointIdx) {
                    updateMetrics(angle, phase, jointIdx);
                }
            });
        } else if ("squat".equals(type) || "squats".equals(type)) {
            squatAnalyzer.analyze(lm, nowMs, new SquatAnalyzer.Callback() {
                @Override public void onRep(long ts) { handleRep(ts); }
                @Override public void onFormError(String err) { handleFormError(err); }
                @Override public void onMetrics(double angle, String phase, int jointIdx) {
                    updateMetrics(angle, phase, jointIdx);
                }
            });
        } else if ("jumpingjack".equals(type) || "jumping_jack".equals(type)) {
            jumpingJackAnalyzer.analyze(lm, nowMs, new JumpingJackAnalyzer.Callback() {
                @Override public void onRep(long ts) { handleRep(ts); }
                @Override public void onFormError(String err) { handleFormError(err); }
                @Override public void onMetrics(double angle, String phase, int jointIdx) {
                    updateMetrics(angle, phase, jointIdx);
                }
            });
        }
    }

    private void startCountdownIfNeeded() {
        if (countdownStarted) return;
        countdownStarted = true;
        int[] secs = {3, 2, 1};
        for (int i = 0; i < secs.length; i++) {
            final int val = secs[i];
            mainHandler.postDelayed(() -> {
                if (!running) return;
                if (overlayView != null) overlayView.setCountdown(val);
                listener.onCountdown(val);
                speakOrBeep(String.valueOf(val));
            }, i * 850L);
        }
        mainHandler.postDelayed(() -> {
            if (!running) return;
            countdownDone = true;
            state.markActivity(System.currentTimeMillis());
            if (overlayView != null) overlayView.setCountdown(0);
            listener.onCountdown(0);
            speakOrBeep("Go!");
        }, 3 * 850L);
    }

    private void updateMetrics(double angle, String phase, int jointIdx) {
        if (overlayView != null) overlayView.setMetrics(jointIdx, angle, phase);
        if (!phase.equals(state.getPhase())) {
            state.setPhase(phase);
            listener.onPhase(phase);
        }
    }

    private void handleRep(long nowMs) {
        boolean accepted = state.tryIncrementRep(nowMs, MIN_REP_MS);
        if (!accepted) {
            if (!state.isCompleted()) handleFormError("too_fast");
            return;
        }
        AlarmSoundService.setDuckLevel(ACTIVE_DUCK);
        if (overlayView != null) overlayView.flashRep();
        vibrate(45L);

        int current = state.getCount();
        int remaining = Math.max(0, state.getTarget() - current);
        if (remaining == 0) {
            speakOrBeep("Done! Great job!");
        } else if (remaining <= 3) {
            speakOrBeep(current + ". " + remaining + " left");
        } else {
            speakOrBeep(String.valueOf(current));
        }

        if (state.shouldEmitCount(nowMs, COUNT_THROTTLE_MS)) {
            listener.onCount(current);
        }
        if (state.isCompleted()) {
            int finalCount = state.getCount();
            long durationMs = state.getDurationMs();
            int formScore = state.getFormScorePct();
            vibratePattern();
            listener.onComplete(finalCount, durationMs, formScore);
            mainHandler.postDelayed(this::stop, 350L);
        }
    }

    private void handleFormError(String error) {
        state.setFormError(error);
        if (overlayView != null) overlayView.flashError();
        vibrate(25L);
        listener.onFormError(error);
    }

    private void speakOrBeep(String text) {
        if (!voiceEnabled) {
            try { if (toneGen != null) toneGen.startTone(ToneGenerator.TONE_PROP_BEEP, 80); } catch (Throwable ignored) {}
            return;
        }
        try {
            if (tts != null) {
                AlarmSoundService.setDuckLevel(SPEAK_DUCK);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "ex_" + SystemClock.uptimeMillis());
                return;
            }
        } catch (Throwable ignored) {}
        try { if (toneGen != null) toneGen.startTone(ToneGenerator.TONE_PROP_BEEP, 80); } catch (Throwable ignored) {}
    }

    private void vibrate(long ms) {
        try {
            if (vibrator == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                //noinspection deprecation
                vibrator.vibrate(ms);
            }
        } catch (Throwable ignored) {}
    }

    private void vibratePattern() {
        try {
            if (vibrator == null) return;
            long[] p = {0, 80, 70, 140};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vibrator.vibrate(VibrationEffect.createWaveform(p, -1));
            } else {
                //noinspection deprecation
                vibrator.vibrate(p, -1);
            }
        } catch (Throwable ignored) {}
    }

    public void stop() {
        running = false;
        mainHandler.removeCallbacksAndMessages(null);
        AlarmSoundService.resetDuck();

        mainHandler.post(() -> {
            try {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                if (boundCamera != null && torchOn) {
                    boundCamera.getCameraControl().enableTorch(false);
                }
                torchOn = false;
                boundCamera = null;
                if (cameraProvider != null) {
                    cameraProvider.unbindAll();
                    cameraProvider = null;
                }
                removePreviewCard();
            } catch (Throwable t) {
                Log.w(TAG, "Error stopping camera", t);
            }
        });

        final PoseLandmarker toClose = poseLandmarker;
        poseLandmarker = null;
        if (toClose != null) {
            try {
                toClose.close();
            } catch (Throwable t) {
                Log.w(TAG, "Error closing poseLandmarker", t);
            }
        }

        if (inferenceExecutor != null) {
            inferenceExecutor.shutdownNow();
            inferenceExecutor = null;
        }
        isProcessing.set(false);
        state.reset();
    }

    public void release() {
        stop();
        try { if (tts != null) { tts.stop(); tts.shutdown(); tts = null; } } catch (Throwable ignored) {}
        try { if (toneGen != null) { toneGen.release(); toneGen = null; } } catch (Throwable ignored) {}
    }
}
