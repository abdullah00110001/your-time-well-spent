package com.mylifeos.app.nighttorise;

import android.content.Context;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * NightToRisePlugin — Lightweight bridge for card themes and status queries.
 * Real lock scheduling and enforcement is fully handled by Shield.
 */
@CapacitorPlugin(name = "NightToRise")
public class NightToRisePlugin extends Plugin {

    @PluginMethod
    public void setConfig(PluginCall call) {
        com.mylifeos.app.shield.core.ForegroundGuardService.forceSync(getContext());
        call.resolve();
    }

    @PluginMethod
    public void setRiseAlarm(PluginCall call) {
        com.mylifeos.app.shield.core.ForegroundGuardService.forceSync(getContext());
        call.resolve();
    }

    @PluginMethod
    public void setCardThemes(PluginCall call) {
        try {
            NightToRiseBlockCard.saveThemes(getContext(),
                call.getString("sleep", "default"), call.getString("rise", "default"));
            call.resolve();
        } catch (Throwable t) {
            call.reject("setCardThemes failed: " + t.getMessage());
        }
    }

    @PluginMethod
    public void consumePendingBreak(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("broke", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        JSObject ret = new JSObject();
        boolean active = com.mylifeos.app.shield.core.ShieldLockScheduler.isActive(ctx);
        String kind = active ? com.mylifeos.app.shield.core.ShieldLockScheduler.activeKind(ctx) : "OFF";
        long end = active ? com.mylifeos.app.shield.core.ShieldLockScheduler.activeEnd(ctx) : 0L;

        ret.put("enabled", active);
        ret.put("phase", active ? ("rise".equals(kind) ? "RISE_LOCK" : "SLEEP_LOCK") : "OFF");
        ret.put("locking", active);
        ret.put("endTimeMs", end);
        ret.put("accessibilityEnabled", isAccessibilityServiceEnabled(ctx));
        ret.put("safeModeNotice", com.mylifeos.app.shield.core.GlobalActionGovernor.consumeSafeModeNotice(ctx));
        call.resolve(ret);
    }

    @PluginMethod
    public void getDiagnostics(PluginCall call) {
        Context ctx = getContext();
        boolean active = com.mylifeos.app.shield.core.ShieldLockScheduler.isActive(ctx);
        String kind = active ? com.mylifeos.app.shield.core.ShieldLockScheduler.activeKind(ctx) : "OFF";
        long end = active ? com.mylifeos.app.shield.core.ShieldLockScheduler.activeEnd(ctx) : 0L;

        JSObject ret = new JSObject();
        ret.put("enabled", active);
        ret.put("configured", true);
        ret.put("phase", active ? ("rise".equals(kind) ? "RISE_LOCK" : "SLEEP_LOCK") : "OFF");
        ret.put("locking", active);
        ret.put("endTimeMs", end);
        ret.put("accessibilityEnabled", isAccessibilityServiceEnabled(ctx));
        ret.put("accessibilityConnected",
            com.mylifeos.app.shield.ShieldAccessibilityService.isConnected());
        ret.put("overlayGranted", hasOverlay(ctx));
        ret.put("guardServiceSynced", true);
        ret.put("guardServiceRunning", true);

        ret.put("lastPhase", com.mylifeos.app.shield.core.BlockEnforcer.lastPhase);
        ret.put("lastLocking", com.mylifeos.app.shield.core.BlockEnforcer.lastLocking);
        ret.put("lastForegroundPackage",
            com.mylifeos.app.shield.core.BlockEnforcer.lastForegroundPackage());
        ret.put("lastGuardPassAt", com.mylifeos.app.shield.core.BlockEnforcer.lastGuardPassAt);
        ret.put("lastUsageAccess", com.mylifeos.app.shield.core.BlockEnforcer.lastUsageAccess);
        ret.put("lastBlockAt", com.mylifeos.app.shield.core.BlockEnforcer.lastBlockAt);
        ret.put("lastBlockedPkg", com.mylifeos.app.shield.core.BlockEnforcer.lastBlockedPkg);
        ret.put("lastError", com.mylifeos.app.shield.core.BlockEnforcer.lastError);
        call.resolve(ret);
    }

    private boolean hasOverlay(Context ctx) {
        try {
            return android.os.Build.VERSION.SDK_INT < android.os.Build.VERSION_CODES.M
                || Settings.canDrawOverlays(ctx);
        } catch (Throwable t) {
            return false;
        }
    }

    private boolean isAccessibilityServiceEnabled(Context ctx) {
        try {
            String enabled = Settings.Secure.getString(
                ctx.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (enabled == null || enabled.isEmpty()) return false;
            String target = ctx.getPackageName() + "/"
                + com.mylifeos.app.shield.ShieldAccessibilityService.class.getName();
            for (String s : enabled.split(":")) {
                if (s.equalsIgnoreCase(target)) return true;
            }
            return false;
        } catch (Throwable t) {
            return false;
        }
    }
}
