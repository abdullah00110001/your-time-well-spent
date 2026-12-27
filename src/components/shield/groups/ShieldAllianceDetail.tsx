import { useState } from "react";
import { ArrowLeft, Copy, MessageCircle, Send, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useGroupDetail, useGroupLeaderboard, useLeaveGroup } from "@/hooks/useLifeosGroups";
import { useGroupChat, useSendChatMessage } from "@/hooks/useGroupChat";
import { broadcastAnonymousShieldAlert } from "@/lib/shield/shieldUrgeNotifier";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type GroupTab = "members" | "goal" | "chat";

export function ShieldAllianceDetail({ groupId, onBack }: { groupId: string; onBack: () => void }) {
  const { user } = useAuth();
  const [tab, setTab] = useState<GroupTab>("members");
  const [message, setMessage] = useState("");
  const [sendingAlert, setSendingAlert] = useState(false);
  const { data: group, isLoading: groupLoading } = useGroupDetail(groupId);
  const { data: members = [], isLoading: membersLoading } = useGroupLeaderboard(groupId, "shield");
  const { data: messages = [] } = useGroupChat(groupId);
  const sendMessage = useSendChatMessage(groupId);
  const leaveGroup = useLeaveGroup();

  const copyCode = async () => {
    if (!group?.invite_code) return;
    try {
      await navigator.clipboard.writeText(group.invite_code);
      toast.success("Invite code copied");
    } catch {
      toast.error("Could not copy invite code");
    }
  };

  const submitMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || sendMessage.isPending) return;
    setMessage("");
    try {
      await sendMessage.mutateAsync({ content: text });
    } catch {
      setMessage(text);
    }
  };

  const triggerAnonymousHelp = async () => {
    if (sendingAlert) return;
    setSendingAlert(true);
    try {
      await broadcastAnonymousShieldAlert();
      setTab("chat");
      toast.success("Anonymous strength request posted to group");
    } catch {
      toast.error("Could not send alert");
    } finally {
      setSendingAlert(false);
    }
  };

  if (groupLoading || !group) {
    return <div className="space-y-3 py-3"><Skeleton className="h-12 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-48 w-full" /></div>;
  }

  const tabs: { id: GroupTab; label: string; icon: typeof Users }[] = [
    { id: "members", label: "Members", icon: Users },
    { id: "goal", label: "Goal & Pact", icon: Shield },
    { id: "chat", label: "Chat & Support", icon: MessageCircle },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={onBack} aria-label="Go back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h2 className="text-base font-bold">{group.name}</h2>
            <p className="text-xs text-muted-foreground">{members.length} members</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {group.invite_code && (
            <Button variant="outline" size="sm" onClick={copyCode} className="gap-1.5 text-xs">
              <Copy className="h-3.5 w-3.5" />
              {group.invite_code}
            </Button>
          )}
        </div>
      </div>

      {/* 3 Tabs: NO separate SOS tab */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors",
              tab === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab: Members */}
      {tab === "members" && (
        <div className="space-y-2">
          {membersLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            members.map((m) => (
              <div key={m.user_id} className="flex items-center justify-between rounded-xl border bg-card p-3">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {(m.display_name || "M").slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{m.display_name}{m.user_id === user?.id && " (You)"}</p>
                    <p className="text-[11px] text-muted-foreground">{m.focus_minutes}m focused today</p>
                  </div>
                </div>
                <span className={cn("text-xs font-semibold", m.status === "focusing" ? "text-emerald-500" : "text-muted-foreground")}>
                  {m.status === "focusing" ? "Shield Active" : "Resting"}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Goal & Pact */}
      {tab === "goal" && (
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-4 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              Shared Shield Pact
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">{group.goal || "No specific goal set yet."}</p>
          </div>

          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-2">
            <p className="text-xs font-bold text-primary">🛡️ Anonymous Guard Protection</p>
            <p className="text-[11px] text-muted-foreground">
              কোনো মেম্বার ক্ষতিকর কনটেন্টে প্রবেশের চেষ্টা করলে তা স্বয়ংক্রিয়ভাবে বেনামী সতর্কবার্তা হিসেবে গ্রুপ চ্যাটে প্রেরিত হয়, যাতে অন্যরা দ্রুত মানসিক শক্তি ও সাপোর্ট পাঠাতে পারে।
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={triggerAnonymousHelp}
              disabled={sendingAlert}
              className="mt-2 text-xs border-primary/30"
            >
              {sendingAlert ? "Sending..." : "Test Anonymous Support Alert"}
            </Button>
          </div>
        </div>
      )}

      {/* Tab: Chat & Support */}
      {tab === "chat" && (
        <div className="space-y-3">
          <div className="h-80 overflow-y-auto space-y-2.5 rounded-2xl border bg-card/50 p-3">
            {messages.length === 0 ? (
              <p className="text-center text-xs text-muted-foreground py-10">No messages yet. Send an encouraging word!</p>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "rounded-xl p-2.5 text-xs max-w-[85%]",
                    msg.is_system
                      ? "mx-auto bg-amber-500/15 border border-amber-500/30 text-amber-900 dark:text-amber-200 text-center font-medium max-w-full"
                      : msg.user_id === user?.id
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "mr-auto bg-muted",
                  )}
                >
                  {!msg.is_system && (
                    <p className="text-[10px] font-bold opacity-70 mb-0.5">
                      {msg.user_id === user?.id ? "You" : (msg.author_name || "Member")}
                    </p>
                  )}
                  <p>{msg.content}</p>
                  {msg.is_system && (
                    <div className="flex justify-center gap-1.5 mt-2">
                      {["Stay strong! 💪", "Hold the line! 🛡️", "Drink water & breathe 💧"].map((quick) => (
                        <button
                          key={quick}
                          type="button"
                          onClick={() => sendMessage.mutateAsync({ content: quick })}
                          className="px-2 py-0.5 rounded-full bg-background border text-[10px] font-semibold hover:bg-muted"
                        >
                          {quick}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={submitMessage} className="flex gap-2">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write support message..."
              className="h-10 text-xs"
            />
            <Button type="submit" size="icon" disabled={!message.trim() || sendMessage.isPending}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
