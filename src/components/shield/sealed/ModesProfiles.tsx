import React, { useState } from 'react';
import { useSealed } from './store';
import { Shield, Plus, Trash2, Edit3, Clock, Check, X, Globe, Smartphone } from 'lucide-react';
import type { Strength } from './types';

interface CustomMode {
  id: string;
  name: string;
  durationMin: number;
  strength: Strength;
  schedule: string;
  blockedApps: string[];
  blockedSites: string[];
}

export function ModesProfiles() {
  const [customModes, setCustomModes] = useState<CustomMode[]>(() => {
    const saved = localStorage.getItem('focus_shield_custom_modes');
    return saved
      ? JSON.parse(saved)
      : [
          {
            id: 'mode-1',
            name: 'Study Sanctuary',
            durationMin: 90,
            strength: 'locked',
            schedule: 'Daily 08:00 PM',
            blockedApps: ['com.instagram.android', 'com.zhiliaoapp.musically'],
            blockedSites: ['reddit.com', 'twitter.com'],
          },
        ];
  });

  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [durationMin, setDurationMin] = useState(60);
  const [schedule, setSchedule] = useState('Daily 09:00 PM');
  const [appInput, setAppInput] = useState('');
  const [siteInput, setSiteInput] = useState('');
  const [blockedApps, setBlockedApps] = useState<string[]>([]);
  const [blockedSites, setBlockedSites] = useState<string[]>([]);

  const persist = (modes: CustomMode[]) => {
    setCustomModes(modes);
    localStorage.setItem('focus_shield_custom_modes', JSON.stringify(modes));
  };

  const handleOpenCreate = () => {
    setEditingId(null);
    setName('');
    setDurationMin(60);
    setSchedule('Daily 09:00 PM');
    setBlockedApps(['Social Networks']);
    setBlockedSites(['Short-form media']);
    setIsEditing(true);
  };

  const handleOpenEdit = (m: CustomMode) => {
    setEditingId(m.id);
    setName(m.name);
    setDurationMin(m.durationMin);
    setSchedule(m.schedule);
    setBlockedApps(m.blockedApps);
    setBlockedSites(m.blockedSites);
    setIsEditing(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    if (editingId) {
      const updated = customModes.map((m) =>
        m.id === editingId
          ? { ...m, name, durationMin, schedule, blockedApps, blockedSites }
          : m
      );
      persist(updated);
    } else {
      const newMode: CustomMode = {
        id: `mode-${Date.now()}`,
        name,
        durationMin,
        strength: 'locked',
        schedule,
        blockedApps,
        blockedSites,
      };
      persist([...customModes, newMode]);
    }
    setIsEditing(false);
  };

  const handleDelete = (id: string) => {
    persist(customModes.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-5">
      {/* Header with Create action */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-foreground">Custom Shield Modes</h3>
          <p className="text-xs text-muted-foreground">Tailor custom schedules, blocked apps and websites.</p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1.5 shadow"
        >
          <Plus className="w-4 h-4" /> Create Mode
        </button>
      </div>

      {/* Editor Modal */}
      {isEditing && (
        <div className="rounded-2xl border border-primary/40 bg-card p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h4 className="font-bold text-sm text-foreground">
              {editingId ? 'Edit Shield Mode' : 'New Custom Mode'}
            </h4>
            <button
              onClick={() => setIsEditing(false)}
              className="p-1 rounded-md text-muted-foreground hover:bg-muted"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-mono text-muted-foreground block mb-1">Mode Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Deep Work Sprint"
                className="w-full px-3 py-2 rounded-xl bg-muted/30 border border-border text-foreground text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-mono text-muted-foreground block mb-1">Duration (Mins)</label>
                <input
                  type="number"
                  value={durationMin}
                  onChange={(e) => setDurationMin(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-muted/30 border border-border text-foreground text-sm font-mono font-semibold"
                />
              </div>
              <div>
                <label className="text-[11px] font-mono text-muted-foreground block mb-1">Schedule</label>
                <input
                  type="text"
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="e.g. Daily 8 PM"
                  className="w-full px-3 py-2 rounded-xl bg-muted/30 border border-border text-foreground text-sm font-semibold"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-4 py-2 rounded-xl border border-border text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" /> Save Mode
            </button>
          </div>
        </div>
      )}

      {/* Modes List */}
      <div className="space-y-3">
        {customModes.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
            No custom modes created yet. Tap "Create Mode" above to configure your first one.
          </div>
        ) : (
          customModes.map((mode) => (
            <div key={mode.id} className="rounded-2xl border border-border bg-card p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="font-bold text-sm text-foreground">{mode.name}</h4>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground font-mono">
                    <Clock className="w-3.5 h-3.5 text-primary" /> {mode.durationMin} mins · {mode.schedule}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleOpenEdit(mode)}
                    className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(mode.id)}
                    className="p-2 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
