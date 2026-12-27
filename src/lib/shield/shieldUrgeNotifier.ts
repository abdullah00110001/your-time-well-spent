import { supabase } from "@/integrations/supabase/client";

const LAST_ALERT_KEY = "last_shield_urge_alert_ts";
const COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes cooldown to prevent flood

/**
 * Triggered automatically when user attempts harmful/blocked content.
 * Broadcasts an ANONYMOUS encouragement request to all joined Shield groups.
 */
export async function broadcastAnonymousShieldAlert(): Promise<boolean> {
  try {
    const { data: authData } = await supabase.auth.getUser();
    const user = authData?.user;
    if (!user) return false;

    // Local cooldown check
    const last = parseInt(localStorage.getItem(LAST_ALERT_KEY) || "0", 10);
    if (Date.now() - last < COOLDOWN_MS) {
      return false;
    }

    // Get user joined shield groups
    const { data: memberships, error } = await supabase
      .from("lifeos_group_members")
      .select("group_id, lifeos_groups!inner(type)")
      .eq("user_id", user.id)
      .eq("lifeos_groups.type", "shield");

    if (error || !memberships || memberships.length === 0) return false;

    const anonymousContent = "🛡️ একজন সদস্য ক্ষতিকর সাইট/অ্যাপে প্রবেশের মুখে পড়েছেন এবং সুরক্ষা কার্যকর হয়েছে। সবাই তাকে অটল থাকতে মানসিক শক্তি ও দোয়া দিন!";

    // Insert system message into each shield group anonymously
    for (const m of memberships) {
      await supabase.from("group_chat_messages").insert({
        group_id: m.group_id,
        user_id: user.id,
        content: anonymousContent,
        is_system: true,
      });
    }

    localStorage.setItem(LAST_ALERT_KEY, Date.now().toString());
    return true;
  } catch (e) {
    console.error("Failed to broadcast anonymous shield alert:", e);
    return false;
  }
}
