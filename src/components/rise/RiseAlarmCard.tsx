import { Switch } from '@/components/ui/switch';
import { ChevronRight, Camera, Calculator, Smartphone, QrCode, Trash2, Type, Footprints, Dumbbell, MoreVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { missionLabel } from '@/lib/rise/missionLabel';

interface RiseAlarm {
  id: string;
  alarm_time: string;
  days_of_week: number[];
  alarm_type: string;
  is_enabled: boolean;
  intention: string | null;
  label: string | null;
  verification_type: string;
  snooze_limit: number;
  sound_type?: string;
}

interface RiseAlarmCardProps {
  alarm: RiseAlarm;
  onToggle: (id: string, enabled: boolean) => void;
  onEdit: (alarm: RiseAlarm) => void;
  onDelete: (id: string) => void;
  onDuplicate: (alarm: RiseAlarm) => void;
}

const MISSION_ICONS: Record<string, any> = {
  photo: Camera,
  math: Calculator,
  shake: Smartphone,
  qr: QrCode,
  barcode: QrCode,
  typing: Type,
  steps: Footprints,
  step: Footprints,
  squats: Dumbbell,
};

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function RiseAlarmCard({
  alarm,
  onToggle,
  onEdit,
  onDelete,
  onDuplicate,
}: RiseAlarmCardProps) {
  const [h, m] = alarm.alarm_time.split(':').map(Number);
  const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const timeFormatted = `${hour12}:${String(m).padStart(2, '0')}`;

  const MissionIcon = MISSION_ICONS[alarm.verification_type] || QrCode;
  const hasDays = alarm.days_of_week.length > 0;
  const isEveryday = alarm.days_of_week.length === 7;
  const isWeekdays =
    alarm.days_of_week.length === 5 &&
    [1, 2, 3, 4, 5].every((d) => alarm.days_of_week.includes(d));
  const isWeekends =
    alarm.days_of_week.length === 2 &&
    [0, 6].every((d) => alarm.days_of_week.includes(d));

  return (
    <div
      onClick={() => onEdit(alarm)}
      className={cn(
        'group relative rounded-2xl border p-4 transition-all duration-300 cursor-pointer',
        alarm.is_enabled
          ? 'bg-card/90 border-border/80 shadow-sm hover:border-primary/40 hover:shadow-md'
          : 'bg-muted/20 border-border/40 opacity-60 hover:opacity-80'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-3xl font-bold tracking-tight text-foreground">
              {timeFormatted}
            </span>
            <span className="font-mono text-sm font-semibold text-muted-foreground uppercase">
              {ampm}
            </span>
          </div>

          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            {alarm.label && (
              <span className="text-xs font-medium text-foreground/80 truncate max-w-[140px]">
                {alarm.label}
              </span>
            )}
            <Badge
              variant="outline"
              className="text-[10px] px-1.5 py-0 h-4 border-primary/30 text-primary flex items-center gap-1"
            >
              <MissionIcon className="h-2.5 w-2.5" />
              {missionLabel(alarm.verification_type)}
            </Badge>
          </div>

          <div className="flex items-center gap-1 mt-2.5">
            {isEveryday ? (
              <span className="text-[11px] font-medium text-primary">Every day</span>
            ) : isWeekdays ? (
              <span className="text-[11px] font-medium text-primary">Weekdays</span>
            ) : isWeekends ? (
              <span className="text-[11px] font-medium text-primary">Weekends</span>
            ) : hasDays ? (
              DAY_LABELS.map((day, idx) => {
                const active = alarm.days_of_week.includes(idx);
                return (
                  <span
                    key={idx}
                    className={cn(
                      'text-[10px] font-semibold w-4 h-4 rounded-full flex items-center justify-center',
                      active
                        ? 'bg-primary/15 text-primary'
                        : 'text-muted-foreground/40'
                    )}
                  >
                    {day}
                  </span>
                );
              })
            ) : (
              <span className="text-[11px] text-muted-foreground">Once</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <Switch
            checked={alarm.is_enabled}
            onCheckedChange={(val) => onToggle(alarm.id, val)}
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onDuplicate(alarm)}>
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onDelete(alarm.id)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}
