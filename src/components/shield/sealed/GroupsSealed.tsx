import React, { useState } from 'react';
import { useSealed } from './store';
import { Users, Lock, CheckCircle2, XCircle, Clock, Plus, ShieldCheck, UserCheck, Flame } from 'lucide-react';

interface PromiseItem {
  id: string;
  userName: string;
  title: string;
  description: string;
  deadline: string;
  status: 'in_progress' | 'kept' | 'broken';
}

export function GroupsSealed() {
  const { groups, members } = useSealed();
  const currentGroup = groups[0] || {
    id: 'grp-default',
    name: 'Dawn Watch Circle',
    description: 'A circle of disciplined souls dedicated to phoneless evenings and unbroken deep focus.',
  };

  const [isJoined, setIsJoined] = useState<boolean>(() => {
    const saved = localStorage.getItem(`group_joined_${currentGroup.id}`);
    return saved !== null ? saved === 'true' : true;
  });

  const [promises, setPromises] = useState<PromiseItem[]>(() => {
    const saved = localStorage.getItem(`group_promises_${currentGroup.id}`);
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: 'p-1',
            userName: 'You',
            title: 'No phone after 11 PM',
            description: 'Screens off at 11 sharp for restorative sleep.',
            deadline: 'Tonight, 11:00 PM',
            status: 'in_progress',
          },
          {
            id: 'p-2',
            userName: 'Farhan',
            title: '2-hour Deep Work',
            description: 'Completing algorithm sprint with zero distraction.',
            deadline: 'Today, 04:00 PM',
            status: 'kept',
          },
          {
            id: 'p-3',
            userName: 'Tariq',
            title: 'No Social Media',
            description: 'Zero Instagram or Shorts during work hours.',
            deadline: 'Yesterday',
            status: 'broken',
          },
        ];
  });

  const [showPromiseModal, setShowPromiseModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDeadline, setNewDeadline] = useState('Tonight, 11:00 PM');

  const handleJoin = () => {
    setIsJoined(true);
    localStorage.setItem(`group_joined_${currentGroup.id}`, 'true');
  };

  const handleToggleStatus = (id: string) => {
    const updated = promises.map((p) => {
      if (p.id !== id) return p;
      const nextStatus: 'in_progress' | 'kept' | 'broken' =
        p.status === 'in_progress' ? 'kept' : p.status === 'kept' ? 'broken' : 'in_progress';
      return { ...p, status: nextStatus };
    });
    setPromises(updated);
    localStorage.setItem(`group_promises_${currentGroup.id}`, JSON.stringify(updated));
  };

  const handleAddPromise = () => {
    if (!newTitle.trim()) return;
    const item: PromiseItem = {
      id: `p-${Date.now()}`,
      userName: 'You',
      title: newTitle.trim(),
      description: newDesc.trim() || 'A personal covenant with the circle.',
      deadline: newDeadline,
      status: 'in_progress',
    };
    const updated = [item, ...promises];
    setPromises(updated);
    localStorage.setItem(`group_promises_${currentGroup.id}`, JSON.stringify(updated));
    setShowPromiseModal(false);
    setNewTitle('');
    setNewDesc('');
  };

  const keptCount = promises.filter((p) => p.status === 'kept').length;
  const brokenCount = promises.filter((p) => p.status === 'broken').length;
  const inProgressCount = promises.filter((p) => p.status === 'in_progress').length;

  return (
    <div className="space-y-5">
      {/* Circle Banner */}
      <div className="rounded-3xl border border-primary/30 bg-primary/10 p-5 relative overflow-hidden shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <ShieldCheck className="w-4 h-4 text-primary" />
              <span className="text-[10px] font-mono uppercase tracking-wider text-primary font-bold">
                Accountability Circle
              </span>
            </div>
            <h2 className="text-xl font-bold text-foreground">{currentGroup.name}</h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm leading-relaxed">
              {'description' in currentGroup ? (currentGroup as any).description : 'A dedicated circle for collective focus.'}
            </p>
          </div>

          {!isJoined ? (
            <button
              type="button"
              onClick={handleJoin}
              className="min-h-[44px] px-5 py-2 rounded-2xl bg-primary text-primary-foreground font-bold text-xs shadow-lg hover:brightness-110 active:scale-95 transition-all shrink-0"
            >
              Join Group
            </button>
          ) : (
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card border border-border text-xs font-bold text-primary shrink-0 shadow-sm">
              <UserCheck className="w-4 h-4" /> Active
            </span>
          )}
        </div>
      </div>

      {/* Promise Board */}
      <div className="rounded-3xl border border-border bg-card p-5 space-y-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
              <span>Promise Board</span>
            </h3>
            <p className="text-xs text-muted-foreground">Tap any status badge to update progress</p>
          </div>

          <button
            type="button"
            onClick={() => setShowPromiseModal(true)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1.5 shadow-md hover:brightness-110 transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" /> Make Promise
          </button>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-border bg-muted/20 p-3 text-center">
            <span className="text-[10px] font-mono text-muted-foreground uppercase block">In Progress</span>
            <span className="font-mono text-lg font-bold text-amber-400">{inProgressCount} ⏳</span>
          </div>
          <div className="rounded-2xl border border-border bg-muted/20 p-3 text-center">
            <span className="text-[10px] font-mono text-muted-foreground uppercase block">Kept</span>
            <span className="font-mono text-lg font-bold text-emerald-400">{keptCount} ✅</span>
          </div>
          <div className="rounded-2xl border border-border bg-muted/20 p-3 text-center">
            <span className="text-[10px] font-mono text-muted-foreground uppercase block">Broken</span>
            <span className="font-mono text-lg font-bold text-destructive">{brokenCount} ❌</span>
          </div>
        </div>

        {/* Promise Items List */}
        <div className="space-y-3 pt-1">
          {promises.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-2 hover:border-border/80 transition-all"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 truncate">
                  <span className="text-xs font-bold text-primary font-mono">{p.userName}</span>
                  <span className="text-xs font-bold text-foreground truncate">· {p.title}</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleStatus(p.id)}
                  className="shrink-0 cursor-pointer transition-transform active:scale-90"
                  title="Tap to change status"
                >
                  {p.status === 'kept' && (
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 shadow-sm">
                      <CheckCircle2 className="w-3 h-3" /> Kept
                    </span>
                  )}
                  {p.status === 'broken' && (
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-destructive/15 text-destructive border border-destructive/30 flex items-center gap-1 shadow-sm">
                      <XCircle className="w-3 h-3" /> Broken
                    </span>
                  )}
                  {p.status === 'in_progress' && (
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 shadow-sm">
                      <Clock className="w-3 h-3" /> In Progress
                    </span>
                  )}
                </button>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">{p.description}</p>
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground/80 pt-0.5">
                <span>Deadline: {p.deadline}</span>
                <span className="text-[9px] text-muted-foreground/60">tap badge to cycle</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Circle Members Roster */}
      <div className="rounded-3xl border border-border bg-card p-5 space-y-3 shadow-sm">
        <h4 className="font-bold text-sm text-foreground flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <span>Circle Members ({members.length})</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {members.map((m) => (
            <div
              key={m.id}
              className="p-3 rounded-2xl border border-border bg-muted/10 flex items-center gap-3 hover:bg-muted/20 transition-all"
            >
              <div className="w-9 h-9 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center border border-primary/30">
                {m.initials}
              </div>
              <div className="truncate">
                <p className="text-xs font-bold text-foreground truncate">{m.name}</p>
                <span className="text-[10px] font-mono text-muted-foreground">{m.role || 'Guardian'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* New Promise Modal */}
      {showPromiseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <h4 className="font-bold text-base text-foreground">Make a Group Promise</h4>
              <button
                type="button"
                onClick={() => setShowPromiseModal(false)}
                className="p-1 rounded-full text-muted-foreground hover:bg-muted transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-left">
              <div>
                <label className="text-[11px] font-mono text-muted-foreground block mb-1">Promise Title</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. No phone after 11 PM"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-muted/30 border border-border text-foreground text-xs font-semibold focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-muted-foreground block mb-1">Description / Intention</label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Why this matters to the circle..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-muted/30 border border-border text-foreground text-xs resize-none h-20 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-muted-foreground block mb-1">Target Deadline</label>
                <input
                  type="text"
                  value={newDeadline}
                  onChange={(e) => setNewDeadline(e.target.value)}
                  placeholder="e.g. Tonight, 11:00 PM"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-muted/30 border border-border text-foreground text-xs font-semibold focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowPromiseModal(false)}
                className="min-h-[44px] rounded-xl border border-border bg-card text-muted-foreground font-semibold text-xs hover:bg-muted transition-all"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAddPromise}
                className="min-h-[44px] rounded-xl bg-primary text-primary-foreground font-bold text-xs shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Commit Promise
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
