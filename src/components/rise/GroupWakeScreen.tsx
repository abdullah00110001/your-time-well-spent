import { useEffect, useState } from "react";
import { ArrowLeft, Home, CalendarDays, BarChart2, Target, MessageCircle, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export type Tab = "home" | "attendance" | "rankings" | "commitments" | "chat";

const TABS: { id: Tab; label: string; Icon: any }[] = [
  { id: "home",        label: "Home",        Icon: Home },
  { id: "attendance",  label: "Attendance",  Icon: CalendarDays },
  { id: "rankings",    label: "Rankings",    Icon: BarChart2 },
  { id: "commitments", label: "Commitments", Icon: Target },
  { id: "chat",        label: "Chat",        Icon: MessageCircle },
];

interface Props {
  groupName: string;
  groupSubtitle?: string;
  homeContent: React.ReactNode;
  attendanceContent: React.ReactNode;
  rankingsContent: React.ReactNode;
  commitmentsContent?: React.ReactNode;
  inviteContent?: React.ReactNode;
  chatContent: React.ReactNode;
  defaultTab?: Tab;
  onTabChange?: (tab: Tab) => void;
  chatUnread?: number;
  onBack?: () => void;
  onOpenSettings?: () => void;
  pinnedBanner?: { text: string; count?: number; onClick?: () => void };
  activeTab?: Tab;
}

export function GroupWakeScreen({
  groupName,
  groupSubtitle,
  homeContent,
  attendanceContent,
  rankingsContent,
  commitmentsContent,
  chatContent,
  defaultTab = "home",
  onTabChange,
  chatUnread = 0,
  onBack,
  onOpenSettings,
  pinnedBanner,
  activeTab: controlledTab,
}: Props) {
  const [internalTab, setInternalTab] = useState<Tab>(defaultTab);
  const active = controlledTab ?? internalTab;

  const handleTab = (t: Tab) => {
    setInternalTab(t);
    onTabChange?.(t);
  };

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 py-3.5 border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-foreground">{groupName}</h1>
            {groupSubtitle && (
              <p className="text-xs text-muted-foreground truncate leading-tight mt-0.5">{groupSubtitle}</p>
            )}
          </div>
        </div>

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <Settings className="h-5 w-5" />
          </button>
        )}
      </header>


      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto">
        {active === "home" && homeContent}
        {active === "attendance" && attendanceContent}
        {active === "rankings" && rankingsContent}
        {active === "commitments" && commitmentsContent}
        {active === "chat" && chatContent}
      </div>

      {/* 5-Tab Bar */}
      <nav className="border-t border-border bg-card/90 backdrop-blur grid grid-cols-5 py-1 px-1 z-20">
        {TABS.map(({ id, label, Icon }) => {
          const isSelected = active === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleTab(id)}
              className={cn(
                "relative flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition-all",
                isSelected
                  ? "text-primary font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className={cn("h-5 w-5", isSelected && "stroke-[2.5]")} />
              <span className="text-[10px] mt-1 truncate">{label}</span>
              {id === "chat" && chatUnread > 0 && (
                <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-destructive" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
