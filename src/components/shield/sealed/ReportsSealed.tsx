import React, { useState } from 'react';
import { useSealed } from './store';
import { Clock, Globe, Smartphone, Calendar, TrendingUp, BarChart3 } from 'lucide-react';

interface AppUsageItem {
  id: string;
  name: string;
  minutes: number;
  percentage: number;
  color: string;
}

interface WebVisitItem {
  domain: string;
  minutes: number;
  category: string;
}

export function ReportsSealed() {
  const [filter, setFilter] = useState<'daily' | 'weekly'>('daily');

  // Multiplier for weekly vs daily view
  const factor = filter === 'weekly' ? 6.5 : 1.0;

  const appData: AppUsageItem[] = [
    { id: '1', name: 'YouTube', minutes: Math.round(75 * factor), percentage: 38, color: '#EF4444' },
    { id: '2', name: 'Chrome', minutes: Math.round(45 * factor), percentage: 23, color: '#3B82F6' },
    { id: '3', name: 'Telegram', minutes: Math.round(32 * factor), percentage: 16, color: '#06B6D4' },
    { id: '4', name: 'Instagram', minutes: Math.round(25 * factor), percentage: 13, color: '#EC4899' },
    { id: '5', name: 'X / Twitter', minutes: Math.round(18 * factor), percentage: 10, color: '#6B7280' },
  ].sort((a, b) => b.minutes - a.minutes);

  const webData: WebVisitItem[] = [
    { domain: 'reddit.com', minutes: Math.round(28 * factor), category: 'Forums' },
    { domain: 'github.com', minutes: Math.round(24 * factor), category: 'Development' },
    { domain: 'news.ycombinator.com', minutes: Math.round(15 * factor), category: 'Reading' },
    { domain: 'medium.com', minutes: Math.round(12 * factor), category: 'Articles' },
  ];

  const timelineHours = [
    { hour: '08 AM', app: 'Telegram', min: 10 },
    { hour: '11 AM', app: 'Chrome', min: 25 },
    { hour: '02 PM', app: 'YouTube', min: 40 },
    { hour: '05 PM', app: 'Instagram', min: 20 },
    { hour: '09 PM', app: 'Chrome', min: 20 },
  ];

  return (
    <div className="space-y-6">
      {/* Daily / Weekly Filter */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Usage Ledger</h2>
          <p className="text-xs text-muted-foreground">Comprehensive app & web time audit</p>
        </div>

        <div className="flex p-1 rounded-xl bg-muted/40 border border-border">
          <button
            type="button"
            onClick={() => setFilter('daily')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filter === 'daily'
                ? 'bg-primary text-primary-foreground shadow'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Daily
          </button>
          <button
            type="button"
            onClick={() => setFilter('weekly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              filter === 'weekly'
                ? 'bg-primary text-primary-foreground shadow'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Weekly
          </button>
        </div>
      </div>

      {/* 2.2 App Usage with Percentage Bars (Sorted Most to Least) */}
      <div className="rounded-3xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-sm text-foreground">Application Usage</h3>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">Sorted by time</span>
        </div>

        <div className="space-y-3.5">
          {appData.map((app) => (
            <div key={app.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-foreground">{app.name}</span>
                <span className="font-mono text-muted-foreground">{app.minutes} mins ({app.percentage}%)</span>
              </div>
              <div className="w-full h-2 rounded-full bg-muted/40 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${app.percentage}%`, backgroundColor: app.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2.2 Visual Timeline / Timelapse View */}
      <div className="rounded-3xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-sm text-foreground">Day Timeline</h3>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">Activity distribution</span>
        </div>

        <div className="relative pl-6 border-l-2 border-primary/30 space-y-4 my-2">
          {timelineHours.map((slot, i) => (
            <div key={i} className="relative">
              <div className="absolute -left-[31px] top-1 w-3 h-3 rounded-full bg-primary ring-4 ring-card" />
              <div className="text-xs font-mono font-bold text-primary">{slot.hour}</div>
              <p className="text-xs font-medium text-foreground">{slot.app} ({slot.min} mins)</p>
            </div>
          ))}
        </div>
      </div>

      {/* 2.2 Websites Visited (Separate Section) */}
      <div className="rounded-3xl border border-border bg-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-sm text-foreground">Websites Visited</h3>
          </div>
          <span className="text-[11px] font-mono text-muted-foreground">Browser audit</span>
        </div>

        <div className="divide-y divide-border">
          {webData.map((w, i) => (
            <div key={i} className="py-2.5 flex items-center justify-between text-xs">
              <div>
                <p className="font-semibold text-foreground">{w.domain}</p>
                <span className="text-[10px] text-muted-foreground">{w.category}</span>
              </div>
              <span className="font-mono font-bold text-primary">{w.minutes} mins</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
