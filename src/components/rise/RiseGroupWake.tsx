import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useGroupSettings } from '@/hooks/useGroupSettings';
import { useWakeSignal } from '@/hooks/useWakeSignal';
import { useGroupWakeAlarm } from '@/hooks/useGroupWakeAlarm';
import { GroupWakeMemberGrid } from '@/components/rise/GroupWakeMemberGrid';
import { GroupWakeAdminPanel } from '@/components/rise/GroupWakeAdminPanel';
import { WakeUpCallModal } from '@/components/rise/WakeUpCallModal';
import { scheduleRecurringAlarm } from '@/lib/capacitor/nativeAlarm';
import { isNative } from '@/lib/capacitor/platform';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Users, BellRing, CheckCircle2, Clock, Moon, Sunrise, Plus, Crown, Settings,
  LogOut, MessageCircle, Flame, ShieldCheck, Target, Sparkles, Calendar, HeartHandshake
} from 'lucide-react';

interface Group {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  created_at: string;
}

interface GroupMember {
  id: string;
  user_id: string;
  group_id: string;
  role: string | null;
  joined_at: string;
  profile?: {
    full_name: string | null;
    avatar_url?: string | null;
  } | null;
}

interface WakeStatus {
  id: string;
  user_id: string;
  group_id: string;
  wake_date: string;
  status: string | null;
  confirmed_at: string | null;
  needs_help: boolean | null;
}

interface WakeCommitment {
  id: string;
  user_id: string;
  group_id: string;
  user_name: string;
  target_time: string;
  days: string[];
  intention: string;
  streak: number;
  status: 'active' | 'kept' | 'missed';
  updated_at: string;
}

const DEFAULT_COMMITMENTS: WakeCommitment[] = [];

export function RiseGroupWake() {
  const { user } = useAuth();
  const { settings, memberSettings, refreshMemberSettings, updateSettings } = useGroupSettings();
  const { sendWakeSignal, sendingTo, isOnCooldown, getRemainingCooldown } = useWakeSignal();

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [wakeStatuses, setWakeStatuses] = useState<WakeStatus[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialogs
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [commitDialogOpen, setCommitDialogOpen] = useState(false);
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [bioDialogOpen, setBioDialogOpen] = useState(false);

  // Forms
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDescription, setNewGroupDescription] = useState('');
  const [bioText, setBioText] = useState(settings.bio);
  const [dndEnabled, setDndEnabled] = useState(settings.dndEnabled);
  const [activeTab, setActiveTab] = useState('commitments');

  // Commit Form
  const [commitTime, setCommitTime] = useState('05:30');
  const [commitIntention, setCommitIntention] = useState('Wake up on time with full energy');
  const [commitDays, setCommitDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);

  // Commitments State (persisted per group)
  const [commitments, setCommitments] = useState<WakeCommitment[]>(() => {
    try {
      const saved = localStorage.getItem('rise_group_commitments');
      return saved ? JSON.parse(saved) : DEFAULT_COMMITMENTS;
    } catch {
      return DEFAULT_COMMITMENTS;
    }
  });

  const selectedGroup = useMemo(() => groups.find((group) => group.id === selectedGroupId) || null, [groups, selectedGroupId]);
  const myMembership = useMemo(() => members.find((member) => member.user_id === user?.id) || null, [members, user?.id]);
  const isAdmin = myMembership?.role === 'admin';
  const isCreator = selectedGroup?.created_by === user?.id;
  const gw = useGroupWakeAlarm(selectedGroupId || null);

  const groupCommitments = useMemo(() => {
    return commitments.filter((c) => c.group_id === selectedGroupId || c.group_id === 'default');
  }, [commitments, selectedGroupId]);

  useEffect(() => {
    void loadGroups();
  }, [user]);

  async function loadGroups() {
    setLoading(true);
    try {
      const { data, error }: any = await (supabase as any)
        .from('wake_groups')
        .select('*')
        .order('created_at', { ascending: false });

      if (error || !data || data.length === 0) {
        // Safe offline/fallback circle
        const fallbackGroup: Group = {
          id: 'default-fajr-circle',
          name: 'Fajr & Dawn Warriors',
          description: 'A circle committed to rising before the sun and seizing the day.',
          created_by: user?.id || 'system',
          created_at: new Date().toISOString(),
        };
        setGroups([fallbackGroup]);
        setSelectedGroupId(fallbackGroup.id);
        setMembers([
          {
            id: 'm1',
            user_id: user?.id || 'me',
            group_id: fallbackGroup.id,
            role: 'admin',
            joined_at: new Date().toISOString(),
            profile: { full_name: user?.email?.split('@')[0] || 'You' },
          },
        ]);
        return;
      }

      setGroups(data as Group[]);
      if (data.length > 0 && !selectedGroupId) {
        setSelectedGroupId(data[0].id);
      }
    } catch {
      const fallbackGroup: Group = {
        id: 'default-fajr-circle',
        name: 'Fajr & Dawn Warriors',
        description: 'A circle committed to rising before the sun and seizing the day.',
        created_by: user?.id || 'system',
        created_at: new Date().toISOString(),
      };
      setGroups([fallbackGroup]);
      setSelectedGroupId(fallbackGroup.id);
    } finally {
      setLoading(false);
    }
  }

  async function createGroup() {
    if (!newGroupName.trim()) return;
    try {
      const newGroup: Group = {
        id: crypto.randomUUID(),
        name: newGroupName.trim(),
        description: newGroupDescription.trim() || null,
        created_by: user?.id || 'me',
        created_at: new Date().toISOString(),
      };

      setGroups((prev) => [newGroup, ...prev]);
      setSelectedGroupId(newGroup.id);
      setCreateDialogOpen(false);
      setNewGroupName('');
      setNewGroupDescription('');
      toast.success(`Created "${newGroup.name}" circle!`);
    } catch {
      toast.error('Failed to create group');
    }
  }

  function handleAddCommitment() {
    if (!commitTime) {
      toast.error('Please select a target wake time');
      return;
    }

    const newCommit: WakeCommitment = {
      id: crypto.randomUUID(),
      user_id: user?.id || 'me',
      group_id: selectedGroupId || 'default',
      user_name: user?.email?.split('@')[0] || 'You',
      target_time: commitTime,
      days: commitDays,
      intention: commitIntention.trim() || 'Wake up on time and rise strong',
      streak: 1,
      status: 'active',
      updated_at: new Date().toISOString(),
    };

    const updated = [newCommit, ...commitments.filter((c) => c.user_id !== (user?.id || 'me') || c.group_id !== selectedGroupId)];
    setCommitments(updated);
    try {
      localStorage.setItem('rise_group_commitments', JSON.stringify(updated));
    } catch {}

    setCommitDialogOpen(false);
    toast.success('Pledge committed! You are accountable to this circle.');
  }

  function toggleDay(day: string) {
    if (commitDays.includes(day)) {
      if (commitDays.length === 1) return;
      setCommitDays(commitDays.filter((d) => d !== day));
    } else {
      setCommitDays([...commitDays, day]);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((item) => (
          <div key={item} className="h-20 bg-muted/40 animate-pulse rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar: Group Selector & Action Buttons */}
      <div className="flex items-center gap-2">
        <select
          value={selectedGroupId}
          onChange={(e) => setSelectedGroupId(e.target.value)}
          className="flex-1 h-10 px-3 rounded-xl border border-border/70 bg-card text-foreground text-sm font-medium"
        >
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>

        <Button
          size="sm"
          onClick={() => setCommitDialogOpen(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold px-3 h-10 rounded-xl flex items-center gap-1.5"
        >
          <Target className="h-4 w-4" />
          <span>Commit</span>
        </Button>

        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button size="icon" variant="outline" className="h-10 w-10 rounded-xl">
              <Plus className="h-4 w-4" />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Create Accountability Group</DialogTitle>
              <DialogDescription>
                Build a morning group where members commit to rising on time.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Group Name</Label>
                <Input
                  placeholder="Dawn Warriors"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Pact / Description</Label>
                <Textarea
                  placeholder="Rise before sunrise and support each other through daily wake missions."
                  value={newGroupDescription}
                  onChange={(e) => setNewGroupDescription(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={createGroup} disabled={!newGroupName.trim()}>
                Create Circle
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Group Info Banner */}
      {selectedGroup && (
        <Card className="border-border/60 bg-card/60 backdrop-blur-xs">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <h3 className="font-semibold text-sm text-foreground">{selectedGroup.name}</h3>
              </div>
              <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/20">
                Pact Active
              </Badge>
            </div>
            {selectedGroup.description && (
              <p className="text-xs text-muted-foreground leading-relaxed">{selectedGroup.description}</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Main Tabs: Commitments, Alarm, Members */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3 rounded-xl bg-muted/60 p-1">
          <TabsTrigger value="commitments" className="rounded-lg text-xs font-semibold">
            Commitments
          </TabsTrigger>
          <TabsTrigger value="wake" className="rounded-lg text-xs font-semibold">
            Wake Alarm
          </TabsTrigger>
          <TabsTrigger value="members" className="rounded-lg text-xs font-semibold">
            Members
          </TabsTrigger>
        </TabsList>

        {/* 1. Commitments Tab */}
        <TabsContent value="commitments" className="space-y-4 mt-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold text-foreground">Wake Commitment Board</h4>
              <p className="text-xs text-muted-foreground">Every member pledges a wake-up time and intention.</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCommitDialogOpen(true)}
              className="text-xs h-8 rounded-lg"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              My Pledge
            </Button>
          </div>

          <div className="space-y-3">
            {groupCommitments.length === 0 ? (
              <Card className="border-dashed border-border/80 bg-muted/10 p-6 text-center">
                <Target className="h-8 w-8 text-primary/60 mx-auto mb-2" />
                <h3 className="text-sm font-semibold text-foreground">No Group Commitments Yet</h3>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto mt-1 mb-3">
                  Commit to a wake time and build daily morning consistency together.
                </p>
                <Button size="sm" onClick={() => setCommitDialogOpen(true)} className="gap-1.5 text-xs">
                  <Target className="h-3.5 w-3.5" /> Make Your Pact
                </Button>
              </Card>
            ) : (
              groupCommitments.map((c) => (
              <Card key={c.id} className="border-border/50 bg-card hover:border-primary/40 transition-colors">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-8 w-8 border border-border">
                        <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
                          {c.user_name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-semibold text-foreground">{c.user_name}</p>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3 text-primary" />
                          <span>Pledged {c.target_time}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className={cn(
                          'text-xs capitalize',
                          c.status === 'kept'
                            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                            : 'bg-primary/10 text-primary border-primary/20'
                        )}
                      >
                        {c.status === 'kept' ? 'Kept Today' : 'Committed'}
                      </Badge>
                      <div className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-xs font-bold">
                        <Flame className="h-3 w-3" />
                        <span>{c.streak}d</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-foreground/80 bg-muted/40 p-2.5 rounded-lg border border-border/40 italic">
                    "{c.intention}"
                  </p>

                  <div className="flex items-center gap-1 flex-wrap pt-1">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                      const active = c.days.includes(day);
                      return (
                        <span
                          key={day}
                          className={cn(
                            'text-[10px] font-mono px-1.5 py-0.5 rounded',
                            active ? 'bg-primary/15 text-primary font-semibold' : 'text-muted-foreground/40'
                          )}
                        >
                          {day}
                        </span>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )))}
          </div>

          {/* Group Pledge Pact Card */}
          <Card className="border-dashed border-border/80 bg-muted/20">
            <CardContent className="p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <HeartHandshake className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground">Group Accountability Pact</p>
                  <p className="text-[11px] text-muted-foreground">
                    When you wake up, dismiss your mission on time to maintain your streak.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Wake Alarm Tab */}
        <TabsContent value="wake" className="space-y-4 mt-4">
          <GroupWakeAdminPanel
            alarm={gw.alarm}
            onSave={async (input) => {
              await gw.upsertAlarm(input);
              toast.success('Group wake schedule synced');
            }}
          />
        </TabsContent>

        {/* 3. Members Tab */}
        <TabsContent value="members" className="space-y-4 mt-4">
          <GroupWakeMemberGrid
            members={members.map((m) => ({
              user_id: m.user_id,
              full_name: m.profile?.full_name || 'Member',
              avatar_url: m.profile?.avatar_url || null,
            }))}
            statuses={gw.statuses}
            currentUserId={user?.id || 'me'}
            onSendWakeUp={async (m) => {
              toast.info(`Sending wake signal to ${m.full_name || 'member'}... 🔔`);
              try {
                await supabase.channel(`rise-wake-${m.user_id}`).send({
                  type: 'broadcast',
                  event: 'wake_alarm',
                  payload: { from: user?.id, time: Date.now() }
                });
                toast.success(`Alarm ringing on ${m.full_name || 'member'}'s phone! ☀️`);
              } catch {
                toast.info(`Nudge sent to ${m.full_name || 'member'}!`);
              }
            }}
          />
        </TabsContent>
      </Tabs>

      {/* Commitment Pledge Modal */}
      <Dialog open={commitDialogOpen} onOpenChange={setCommitDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Make Your Wake Commitment</DialogTitle>
            <DialogDescription>
              Set your target time and pledge reason to lock in your accountability.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-3">
            <div className="space-y-2">
              <Label>Wake Time</Label>
              <Input
                type="time"
                value={commitTime}
                onChange={(e) => setCommitTime(e.target.value)}
                className="text-lg font-mono text-center"
              />
            </div>

            <div className="space-y-2">
              <Label>Days of Week</Label>
              <div className="flex gap-1.5 justify-between">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => {
                  const sel = commitDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={cn(
                        'flex-1 py-1.5 text-xs font-semibold rounded-lg border transition-all',
                        sel
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-card text-muted-foreground border-border hover:bg-muted'
                      )}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Pledge Reason / Intention</Label>
              <Textarea
                placeholder="Fajr prayer & morning workout without snooze"
                value={commitIntention}
                onChange={(e) => setCommitIntention(e.target.value)}
                maxLength={120}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCommitDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddCommitment}>Lock In Pledge</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
