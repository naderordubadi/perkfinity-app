# =============================================================================
# Perkfinity Consumer App (v3.3 / Capacitor 8 + Next.js + Firebase)
# Targeted ProGuard / R8 Keep Rules for Android Release Shrinking
# Target: Maximize R8 DEX shrinking (>=25% coverage / <10 MB) without breaking native bridges
# =============================================================================

# Preserve source files and line numbers for Play Console Crashlytics / stack traces
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# 1. App Custom Native Plugins & Entry Activity
-keep class net.perkfinity.app.*Plugin { *; }
-keep class net.perkfinity.app.MainActivity { *; }

# 2. Capacitor Core & WebView JS Bridge (@PluginMethod / @JavascriptInterface)
-keep class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.annotation.PluginMethod <methods>;
}
-keepclassmembers class * {
    @com.getcapacitor.annotation.PluginMethod <methods>;
    @com.getcapacitor.PluginMethod <methods>;
}
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-dontwarn com.getcapacitor.**

# 3. Capacitor Plugin Bridges Without Upstream Consumer Rules
# (Play Services, Firebase, AndroidX Credentials, Play Age Signals, and SocialLogin ship their own AAR rules)
-keep class io.capawesome.capacitorjs.plugins.** { *; }
-keep class ee.forgr.autofill_password.** { *; }
-keep class com.capacitorjs.plugins.** { *; }
-keep class io.ionic.libs.iongeolocationlib.** { *; }
-dontwarn io.ionic.libs.**

# 4. Kotlin Coroutines & Gson Serialization Models
-keepclassmembers class * {
    @com.google.gson.annotations.SerializedName <fields>;
}
-keepnames class kotlinx.coroutines.internal.MainDispatcherFactory {}
-keepnames class kotlinx.coroutines.CoroutineExceptionHandler {}
-dontwarn kotlinx.coroutines.**
-dontwarn org.slf4j.**
