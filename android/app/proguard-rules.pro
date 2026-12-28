# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# ── Aggressive R8 Optimization & Obfuscation ──
-optimizationpasses 5
-repackageclasses ''
-allowaccessmodification
-dontusemixedcaseclassnames

# Strip all source file names & line numbers
-renamesourcefileattribute ''
-keepattributes *Annotation*,Signature,InnerClasses

# Strip all Android logs from production release
-assumenosideeffects class android.util.Log {
    public static boolean isLoggable(java.lang.String, int);
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

# ── Your existing app-specific keeps ──
-keep class com.mylifeos.app.shield.** { *; }
-keep class com.mylifeos.app.plugins.** { *; }

# ── Capacitor essentials (so the bridge never breaks) ──
-keep class com.getcapacitor.** { *; }
-keep interface com.getcapacitor.** { *; }
-keep public class * extends com.getcapacitor.Plugin { public *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
}

# ── Room / SQLite models (if any) ──
-keepclassmembers class * extends androidx.room.RoomDatabase

# ── TensorFlow Lite (GPU delegate reflection needs this) ──
-keep class org.tensorflow.lite.** { *; }
-keep class org.tensorflow.lite.gpu.** { *; }
-keep class org.tensorflow.lite.support.** { *; }
-dontwarn org.tensorflow.**

# ── CameraX ──
-keep class androidx.camera.** { *; }
-dontwarn androidx.camera.**

# ── ML Kit (barcode + face detection use reflection internally) ──
-keep class com.google.mlkit.** { *; }
-keep class com.google.android.gms.internal.mlkit_vision_** { *; }
-dontwarn com.google.mlkit.**

# ── Firebase Messaging ──
-keep class com.google.firebase.** { *; }
-keep class com.google.firebase.messaging.** { *; }
-dontwarn com.google.firebase.**

# ── Gson (reflection-based JSON, must keep model fields) ──
-keepattributes Signature
-keepattributes *Annotation*
-keep class com.google.gson.** { *; }
-keep class * implements com.google.gson.TypeAdapterFactory
-keep class * implements com.google.gson.JsonSerializer
-keep class * implements com.google.gson.JsonDeserializer
-keepclassmembers,allowobfuscation class * {
  @com.google.gson.annotations.SerializedName <fields>;
}

# ── AndroidX WorkManager ──
-keep class androidx.work.** { *; }
-dontwarn androidx.work.**
# Android does not include javax.annotation-processing APIs at runtime
-dontwarn javax.lang.model.**
-dontwarn javax.lang.model.element.**
-dontwarn javax.lang.model.type.**
-dontwarn javax.lang.model.util.**
-dontwarn autovalue.shaded.com.squareup.javapoet.**
-dontwarn com.google.auto.value.**
-dontwarn com.google.auto.**

# ── MediaPipe Tasks Vision & Protobuf Lite (fixes release crash: Field platform_ not found) ──
-keep class com.google.mediapipe.** { *; }
-keepclassmembers class com.google.mediapipe.** { *; }
-keep class com.google.protobuf.** { *; }
-keepclassmembers class com.google.protobuf.** { *; }
-keep class * extends com.google.protobuf.GeneratedMessageLite { *; }
-keepclassmembers class * extends com.google.protobuf.GeneratedMessageLite {
    <fields>;
    <methods>;
}
-keep class com.google.common.util.concurrent.** { *; }
-dontwarn com.google.mediapipe.**
-dontwarn com.google.protobuf.**
-dontwarn com.google.common.**

# ── Exercise Detector & Rise Native ──
-keep class com.mylifeos.app.exercise.** { *; }
-keep class com.mylifeos.app.rise.** { *; }

