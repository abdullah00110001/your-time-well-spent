# Exercise Detection (AI-Only / MediaPipe Pose) — Real-Device Test Checklist

- [ ] Place `pose_landmarker_lite.task` (~5.8 MB) in `android/app/src/main/assets/` before building APK.
- [ ] Alarm fires with push-up → camera opens → count reaches target → alarm stops.
- [ ] Same for squat and jumping jack.
- [ ] Standalone challenge mode: tap Start → camera opens → count → challenge progress updates.
- [ ] Camera permission denied at alarm time → user sees clear message → can skip → alarm dismisses → streak records `partial`.
- [ ] Model file missing → `MODEL_MISSING` error shown → user can skip → no crash.
- [ ] App killed mid-mission → alarm still rings on next scheduled time.
- [ ] Form error feedback (`hip_sag`, `lean_forward`, `too_fast`, `pose_lost`) appears within 1 second of bad pose.
- [ ] Challenge progress updates after mission completes.
- [ ] English and Bangla copy both render correctly.
- [ ] No accelerometer, gyroscope, or sensor permission is requested anywhere in this flow.
