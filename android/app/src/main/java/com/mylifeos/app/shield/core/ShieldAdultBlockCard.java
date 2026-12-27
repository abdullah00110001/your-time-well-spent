package com.mylifeos.app.shield.core;

import android.content.Context;
import com.mylifeos.app.shield.ShieldPreferences;

public final class ShieldAdultBlockCard {
    private ShieldAdultBlockCard() {}

    public static void applyAdultSpec(Context ctx, ShieldBlockCard.Spec s, ShieldPreferences sp, long escMs) {
        s.kind = ShieldBlockCard.Kind.CONTENT;
        s.chipIcon = ShieldBlockCard.ICON_SHIELD;
        s.chipText = "Pure Shield Active";

        String style = sp.getAdultBlockScreenStyle();
        if (style == null || style.trim().isEmpty()) style = "focus";
        String c = sp.getAdultBlockCustomMessage();
        boolean has = c != null && !c.trim().isEmpty();

        switch (style.toLowerCase()) {
            case "reminder":
                s.emoji = "💔"; s.title = "Not Today";
                s.sub = has ? c : "Remember your goals.\nYou are stronger than this impulse.";
                pal(s, 0xFFF43F5E, 0xFFFB923C, 0xFFF43F5E, 0xFFFB923C); break;
            case "strict":
                s.emoji = "🚫"; s.title = "Access Blocked";
                s.sub = has ? c : "Harmful content was intercepted.\nFocus Shield is guarding your peace.";
                pal(s, 0xFFEF4444, 0xFFB91C1C, 0xFFDC2626, 0xFF7F1D1D); break;
            case "motivate":
                s.emoji = "⚡"; s.title = "Rise Above";
                s.sub = has ? c : "Every time you resist,\nyou take back control of your mind.";
                pal(s, 0xFF8B5CF6, 0xFF00D9FF, 0xFF8B5CF6, 0xFF1E90FF); break;
            case "streak":
                s.emoji = "🔥"; s.title = "Don't Break It!";
                s.sub = has ? c : "Protect your clean streak.\nTemporary comfort isn't worth regret.";
                pal(s, 0xFFF97316, 0xFFEF4444, 0xFFF97316, 0xFFEF4444); break;
            case "islamic":
                s.emoji = "🌙"; s.title = "اتق الله";
                s.sub = has ? c : "Guard your eyes and protect your soul.\n\"Allah sees what you do.\"";
                pal(s, 0xFF10B981, 0xFF0D9488, 0xFF10B981, 0xFF0D9488); break;
            default:
                s.emoji = "🛡️"; s.title = "Stay Focused";
                s.sub = has ? c : "Clean mind, clear vision.\nFocus on what truly matters to you.";
                pal(s, 0xFF1E90FF, 0xFF87CEEB, 0xFF001F3F, 0xFF00D9FF); break;
        }

        if (escMs > 0) {
            int mins = (int) Math.max(1, (escMs + 59_999L) / 60_000L);
            s.chipIcon = ShieldBlockCard.ICON_CLOCK;
            s.chipText = "Shield Pause · " + mins + "m left";
            s.showCountdownRing = true;
            s.escRemainingMsAtOpen = escMs;
            s.ringBig = String.valueOf(mins);
            s.ringLabel = "remaining";
            s.ringProgress = 1f;
        }
    }

    private static void pal(ShieldBlockCard.Spec s, int a1, int a2, int g1, int g2) {
        s.a1 = a1; s.a2 = a2; s.glow1 = g1; s.glow2 = g2;
    }
}
