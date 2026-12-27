import { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BellRing, Check, Moon, SunMedium, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { deriveAgedStatus, type GroupWakeMemberStatus, type WakeMemberStatusKind } from "@/hooks/useGroupWakeAlarm";

export interface MemberLite {
  user_id: string;
  full_name?: string | null;
  avatar_url?: string | null;
  woke_at_today?: string | null;
  is_ringing?: boolean;
}

interface Props {
  members: MemberLite[];
  statuses: GroupWakeMemberStatus[];
  currentUserId: string;
  onSendWakeUp: (member: MemberLite) => void;
  onCardClick?: (member: MemberLite) => void;
}

type FilterKind = "all" | "sleeping" | "risen";

function fmtWakeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function GroupWakeMemberGrid({ members, statuses, currentUserId, onSendWakeUp, onCardClick }: Props) {
  const [, setNow] = useState(Date.now());
  const [filter, setFilter] = useState<FilterKind>("all");
  const [nudgedMap, setNudgedMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const memberData = useMemo(() => {
    return members.map((m) => {
      const s = statuses.find((x) => x.user_id === m.user_id);
      let kind: WakeMemberStatusKind | "ringing" = s ? deriveAgedStatus(s, Date.now()) : "pending";
      if (m.is_ringing) kind = "ringing";

      const isMe = m.user_id === currentUserId;
      const isRisen = kind === "mission_done" || kind === "active";
      const isRinging = kind === "ringing";
      const isSleeping = !isRisen && !isRinging;

      const rawName = isMe ? "You" : (m.full_name?.trim() || "");
      const displayName = isMe ? "You" : (rawName || "Member");

      let initials = "M";
      if (isMe) {
        initials = "YOU";
      } else if (rawName && rawName.toLowerCase() !== "member") {
        const parts = rawName.split(/\s+/).filter(Boolean);
        initials = parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase();
      } else if (m.user_id) {
        initials = m.user_id.slice(0, 2).toUpperCase();
      }

      return {
        member: m,
        kind,
        isMe,
        isRisen,
        isRinging,
        isSleeping,
        displayName,
        initials,
        wokeTime: m.woke_at_today ? fmtWakeTime(m.woke_at_today) : null,
      };
    });
  }, [members, statuses, currentUserId]);

  const counts = useMemo(() => {
    const risen = memberData.filter((m) => m.isRisen).length;
    const sleeping = memberData.filter((m) => m.isSleeping || m.isRinging).length;
    return { all: memberData.length, risen, sleeping };
  }, [memberData]);

  const filtered = useMemo(() => {
    if (filter === "risen") return memberData.filter((m) => m.isRisen);
    if (filter === "sleeping") return memberData.filter((m) => m.isSleeping || m.isRinging);
    return memberData;
  }, [memberData, filter]);

  const handleNudge = (e: React.MouseEvent, m: MemberLite) => {
    e.stopPropagation();
    setNudgedMap((prev) => ({ ...prev, [m.user_id]: Date.now() }));
    onSendWakeUp(m);
  };

  return (
    <div className="space-y-2.5">
      {/* ফিল্টার বার */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/60 border border-border/40 text-[11px]">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "flex-1 py-1 px-1.5 rounded-lg font-medium transition-all text-center",
            filter === "all"
              ? "bg-card text-foreground shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          All ({counts.all})
        </button>
        <button
          type="button"
          onClick={() => setFilter("sleeping")}
          className={cn(
            "flex-1 py-1 px-1.5 rounded-lg font-medium transition-all text-center flex items-center justify-center gap-1",
            filter === "sleeping"
              ? "bg-card text-amber-500 shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Moon className="h-3 w-3" /> Asleep ({counts.sleeping})
        </button>
        <button
          type="button"
          onClick={() => setFilter("risen")}
          className={cn(
            "flex-1 py-1 px-1.5 rounded-lg font-medium transition-all text-center flex items-center justify-center gap-1",
            filter === "risen"
              ? "bg-card text-emerald-500 shadow-xs font-semibold"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <SunMedium className="h-3 w-3" /> Risen ({counts.risen})
        </button>
      </div>

      {/* ৩-কলাম মেম্বার গ্রিড */}
      <div className="grid grid-cols-3 gap-2">
        {filtered.map(({ member, isMe, isRisen, isRinging, isSleeping, displayName, initials, wokeTime }) => {
          const lastNudge = nudgedMap[member.user_id];
          const isRecentlyNudged = !!lastNudge && Date.now() - lastNudge < 30_000;
          const canWake = !isMe && (isSleeping || isRinging);

          return (
            <div
              key={member.user_id}
              onClick={() => onCardClick?.(member)}
              role="button"
              tabIndex={0}
              className={cn(
                "relative flex flex-col items-center rounded-2xl border p-2 pt-2.5 transition-all cursor-pointer text-center select-none active:scale-[0.97]",
                isRinging
                  ? "border-amber-500 bg-amber-500/10 shadow-md ring-2 ring-amber-500/30 animate-pulse"
                  : isRisen
                  ? "border-emerald-500/40 bg-emerald-500/5 shadow-xs hover:border-emerald-500/60"
                  : "border-border/80 bg-card hover:border-border hover:shadow-xs",
                isMe && "ring-1 ring-primary/40"
              )}
            >
              {/* অ্যাভাটার ও স্ট্যাটাস আলো */}
              <div className="relative mb-1.5">
                <Avatar className={cn(
                  "h-10 w-10 transition-all",
                  isRisen && "ring-2 ring-emerald-500",
                  isRinging && "ring-2 ring-amber-500",
                  isSleeping && "ring-1 ring-border"
                )}>
                  {member.avatar_url && <AvatarImage src={member.avatar_url} alt={displayName} />}
                  <AvatarFallback className={cn(
                    "text-[10px] font-bold",
                    isRisen ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400" :
                    isRinging ? "bg-amber-500/20 text-amber-600 dark:text-amber-400" :
                    "bg-muted text-muted-foreground"
                  )}>
                    {initials}
                  </AvatarFallback>
                </Avatar>

                {isRisen && (
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-xs">
                    <Check className="h-2 w-2 stroke-[3]" />
                  </span>
                )}
                {isRinging && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-white shadow-xs animate-bounce text-[9px]">
                    🔔
                  </span>
                )}
              </div>

              {/* নাম */}
              <p className="text-[11px] font-semibold text-foreground truncate w-full leading-tight">
                {displayName}
              </p>

              {/* ওয়েক টাইম বা স্ট্যাটাস */}
              <p className="text-[10px] text-muted-foreground font-mono mt-0.5 leading-tight truncate w-full">
                {isRisen ? (wokeTime || "Risen ✓") :
                 isRinging ? "Ringing!" :
                 "Sleeping"}
              </p>

              {/* অ্যাকশন বাটন / ক্যাপসুল */}
              <div className="mt-auto w-full pt-1.5" onClick={(e) => e.stopPropagation()}>
                {canWake ? (
                  <Button
                    size="sm"
                    variant={isRinging ? "default" : "outline"}
                    disabled={isRecentlyNudged}
                    onClick={(e) => handleNudge(e, member)}
                    className={cn(
                      "h-6 w-full text-[10px] px-1 font-semibold transition-all shadow-xs",
                      isRecentlyNudged
                        ? "bg-muted text-muted-foreground border-border cursor-not-allowed opacity-80"
                        : isRinging
                        ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 animate-pulse"
                        : "border-primary/40 text-primary hover:bg-primary/10 hover:border-primary"
                    )}
                  >
                    {isRecentlyNudged ? (
                      "Nudged ✓"
                    ) : isRinging ? (
                      "Ring 🔔"
                    ) : (
                      "Wake Up"
                    )}
                  </Button>
                ) : (
                  <div className={cn(
                    "h-6 rounded-lg flex items-center justify-center text-[9px] font-medium border w-full",
                    isRisen
                      ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-border/60 bg-muted/40 text-muted-foreground"
                  )}>
                    {isMe ? "You" : (isRisen ? "Awake ✓" : "Offline")}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-6 text-muted-foreground text-xs">
          No members found in this filter.
        </div>
      )}
    </div>
  );
}
