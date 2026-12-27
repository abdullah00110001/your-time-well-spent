import React, { useState, useMemo, useEffect } from 'react';
import { Target, Clock, Flame, CheckCircle2, ShieldCheck, Trash2, Plus, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import type { UnifiedMember } from '@/components/groups/UnifiedGroupDetail';

export interface WakePact {
  id: string;
  user_id: string;
  user_name: string;
  target_time: string;
  days: string[];
  intention: string;
  stake?: string;
  streak: number;
  status: 'active' | 'kept';
  last_checked_in?: string;
}

interface Props {
  groupId: string;
  groupName: string;
  members: UnifiedMember[];
}

const QUICK_TIMES = ['05:00', '05:30', '06:00', '06:30', '07:00'];
const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function GroupWakeCommitments({ groupId, groupName, members }: Props) {
  const { user } = useAuth();
  const myId = user?.id || 'me';
  const myName = user?.user_metadata?.full_name || 'Me';

  const [pacts, setPacts] = useState<WakePact[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPact, setEditingPact] = useState<WakePact | null>(null);

  const [targetTime, setTargetTime] = useState('06:00');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [intention, setIntention] = useState('');
  const [stake, setStake] = useState('');

  const storageKey = useMemo(() => `rise_pacts_${groupId}`, [groupId]);

  useEffect(() => {
    let isMounted = true;
    async function loadPacts() {
      setLoading(true);
      try {
        const { data, error } = await supabase
          .from('group_activity_feed')
          .select('*')
          .eq('group_id', groupId)
          .eq('activity_type', 'wake_pact')
          .order('created_at', { ascending: false });

        if (!error && data && data.length > 0) {
          const remotePacts: WakePact[] = data.map((d: any) => ({
            id: d.id,
            user_id: d.user_id,
            user_name: d.metadata?.user_name || 'Member',
            target_time: d.metadata?.target_time || '06:00',
            days: d.metadata?.days || ALL_DAYS,
            intention: d.metadata?.intention || '',
            stake: d.metadata?.stake || '',
            streak: Number(d.metadata?.streak || 0),
            status: d.metadata?.status || 'active',
            last_checked_in: d.metadata?.last_checked_in,
          }));
          if (isMounted) setPacts(remotePacts);
          return;
        }
      } catch (err) {
        console.warn('Using local fallback for commitments:', err);
      }

      try {
        const raw = localStorage.getItem(storageKey);
        if (raw && isMounted) {
          setPacts(JSON.parse(raw));
        } else if (isMounted) {
          setPacts([
            {
              id: 'pact-sample',
              user_id: myId,
              user_name: myName,
              target_time: '05:30',
              days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
              intention: 'Rise before dawn, perform Fajr and complete 1 hour of deep focus.',
              stake: 'Lead morning sprint',
              streak: 3,
              status: 'active',
            }
          ]);
        }
      } catch (_) {}
      if (isMounted) setLoading(false);
    }

    loadPacts();
    return () => { isMounted = false; };
  }, [groupId, storageKey, myId, myName]);

  const saveToLocal = (newPacts: WakePact[]) => {
    setPacts(newPacts);
    try {
      localStorage.setItem(storageKey, JSON.stringify(newPacts));
    } catch (_) {}
  };

  const myPact = useMemo(() => pacts.find((p) => p.user_id === myId), [pacts, myId]);

  const openCreateOrEdit = (pact?: WakePact) => {
    if (pact) {
      setEditingPact(pact);
      setTargetTime(pact.target_time);
      setSelectedDays(pact.days);
      setIntention(pact.intention);
      setStake(pact.stake || '');
    } else {
      setEditingPact(null);
      setTargetTime('06:00');
      setSelectedDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
      setIntention('');
      setStake('');
    }
    setDialogOpen(true);
  };

  const handleSavePact = async () => {
    if (!targetTime) {
      toast.error('Please choose a wake-up time');
      return;
    }
    if (selectedDays.length === 0) {
      toast.error('Select at least one day');
      return;
    }

    const payload: WakePact = {
      id: editingPact ? editingPact.id : `pact_${Date.now()}`,
      user_id: myId,
      user_name: myName,
      target_time: targetTime,
      days: selectedDays,
      intention: intention.trim() || 'Committed to rising with determination.',
      stake: stake.trim() || undefined,
      streak: editingPact ? editingPact.streak : 1,
      status: 'active',
      last_checked_in: editingPact?.last_checked_in,
    };

    let updatedList: WakePact[];
    if (editingPact) {
      updatedList = pacts.map((p) => (p.id === editingPact.id ? payload : p));
    } else {
      updatedList = [payload, ...pacts.filter((p) => p.user_id !== myId)];
    }
    saveToLocal(updatedList);

    if (user && user.id) {
      try {
        await supabase.from('group_activity_feed').insert({
          group_id: groupId,
          user_id: user.id,
          activity_type: 'wake_pact',
          message: editingPact ? 'Updated wake commitment' : 'Created wake commitment',
          metadata: {
            user_name: myName,
            target_time: payload.target_time,
            days: payload.days,
            intention: payload.intention,
            stake: payload.stake,
            streak: payload.streak,
            status: payload.status,
            last_checked_in: payload.last_checked_in,
          },
        });
      } catch (e) {
        console.warn('Remote sync failed, stored locally:', e);
      }
    }

    toast.success(editingPact ? 'Pact updated!' : 'Wake pact sealed!');
    setDialogOpen(false);
  };

  const handleCheckIn = async (pact: WakePact) => {
    const today = new Date().toISOString().slice(0, 10);
    if (pact.last_checked_in === today) {
      toast.info('You have already checked in for today!');
      return;
    }

    const updated: WakePact = {
      ...pact,
      streak: (pact.streak || 0) + 1,
      status: 'kept',
      last_checked_in: today,
    };

    const nextList = pacts.map((p) => (p.id === pact.id ? updated : p));
    saveToLocal(nextList);
    toast.success(`Checked in! Streak is now ${updated.streak} days 🔥`);
  };

  return (
    <div className="space-y-4 pb-12">
      <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground flex items-center gap-1.5 text-base">
              <Target className="h-4 w-4 text-amber-500" /> Morning Commitments
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Lock in your wake time and morning intention. Group members hold you accountable.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => openCreateOrEdit(myPact || undefined)}
            className="rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs h-8 px-3 shrink-0"
          >
            {myPact ? <><Edit2 className="h-3 w-3 mr-1" /> Edit Pact</> : <><Plus className="h-3 w-3 mr-1" /> Seal Pact</>}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {pacts.length === 0 ? (
          <Card className="border-border/60 bg-card/60 p-6 text-center">
            <p className="text-sm text-muted-foreground">No commitments yet. Seal your first morning pact above!</p>
          </Card>
        ) : (
          pacts.map((pact) => {
            const isMe = pact.user_id === myId;
            const today = new Date().toISOString().slice(0, 10);
            const isCheckedIn = pact.last_checked_in === today;

            return (
              <Card key={pact.id} className="border-border/60 bg-card/80 backdrop-blur-sm overflow-hidden">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-9 w-9 border border-amber-500/30">
                        <AvatarFallback className="bg-amber-500/10 text-amber-600 text-xs font-bold">
                          {pact.user_name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-sm text-foreground">{pact.user_name}</span>
                          {isMe && <Badge variant="secondary" className="text-[10px] py-0 px-1.5">You</Badge>}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <Clock className="h-3 w-3 text-amber-500" />
                          <span className="font-mono font-medium text-foreground">{pact.target_time}</span>
                          <span>•</span>
                          <span>{pact.days.join(', ')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
                      <Flame className="h-3.5 w-3.5 text-amber-500" />
                      <span className="text-xs font-bold text-amber-500">{pact.streak}d streak</span>
                    </div>
                  </div>

                  <p className="text-xs text-foreground/90 bg-muted/40 p-2.5 rounded-lg border border-border/40 whitespace-pre-line leading-relaxed">
                    "{pact.intention}"
                  </p>

                  <div className="flex items-center justify-between pt-1">
                    {pact.stake ? (
                      <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3 text-emerald-500" /> Stake: <span className="text-foreground">{pact.stake}</span>
                      </div>
                    ) : <div />}

                    {isMe && (
                      <Button
                        size="sm"
                        variant={isCheckedIn ? 'outline' : 'default'}
                        disabled={isCheckedIn}
                        onClick={() => handleCheckIn(pact)}
                        className={`text-xs h-7 px-3 rounded-full ${isCheckedIn ? 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10' : 'bg-emerald-600 hover:bg-emerald-700 text-white'}`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                        {isCheckedIn ? 'Checked in today' : "I'm Awake Today"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingPact ? 'Edit Morning Pact' : 'Seal a Morning Pact'}</DialogTitle>
            <DialogDescription>
              Commit to waking up at a specific time with your group.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div>
              <Label className="text-xs">Wake-up Time</Label>
              <div className="flex items-center gap-2 mt-1.5">
                <Input
                  type="time"
                  value={targetTime}
                  onChange={(e) => setTargetTime(e.target.value)}
                  className="font-mono text-base"
                />
              </div>
              <div className="flex gap-1.5 mt-2">
                {QUICK_TIMES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTargetTime(t)}
                    className={`text-[11px] px-2 py-0.5 rounded border transition-colors ${targetTime === t ? 'bg-amber-500 text-white border-amber-500' : 'border-border bg-muted/30'}`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label className="text-xs">Active Days</Label>
              <div className="grid grid-cols-7 gap-1 mt-1.5">
                {ALL_DAYS.map((d) => {
                  const sel = selectedDays.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setSelectedDays(sel ? selectedDays.filter((x) => x !== d) : [...selectedDays, d]);
                      }}
                      className={`text-xs py-1.5 rounded font-medium border transition-colors ${sel ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted/40 border-border text-muted-foreground'}`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label className="text-xs">Intention / Focus (2-3 lines)</Label>
              <Textarea
                rows={3}
                placeholder="e.g. Wake up for prayer, drink water, 30 min morning walk and planning."
                value={intention}
                onChange={(e) => setIntention(e.target.value)}
                className="mt-1.5 text-xs resize-none"
              />
            </div>

            <div>
              <Label className="text-xs">Stakes / Accountability (Optional)</Label>
              <Input
                placeholder="e.g. Lead the team standup / $5 to group fund"
                value={stake}
                onChange={(e) => setStake(e.target.value)}
                className="mt-1.5 text-xs"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSavePact} className="bg-amber-500 hover:bg-amber-600 text-white">Save Commitment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
