import { supabase } from '@/integrations/supabase/client';

/**
 * broadcastAnonymousShieldUrgeAlert
 * কেউ ক্ষতিকর কনটেন্টে প্রবেশের চেষ্টা করলে অথবা তাগিদ অনুভব করলে
 * তার যুক্ত থাকা শিল্ড গ্রুপগুলোতে পরিচয় গোপন রেখে স্বয়ংক্রিয় সহায়তা বার্তা পাঠায়।
 */
export async function broadcastAnonymousShieldUrgeAlert(userId?: string) {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const uid = userId || user?.id;
    if (!uid) return;

    // ইউজার যে সব শিল্ড গ্রুপে জয়েন আছেন
    const { data: memberships } = await supabase
      .from('lifeos_group_members')
      .select('group_id, lifeos_groups!inner(type)')
      .eq('user_id', uid)
      .eq('lifeos_groups.type', 'shield');

    if (!memberships || memberships.length === 0) return;

    const alertText = '⚠️ Anonymous Alert: A member is battling an urge / attempted to access blocked content. Please pray and support them in spirit!';

    for (const m of memberships) {
      await supabase.from('group_chat_messages').insert({
        group_id: m.group_id,
        user_id: uid,
        content: alertText,
        is_system: true,
      });
    }
  } catch (err) {
    console.warn('Shield urge alert broadcast error:', err);
  }
}
