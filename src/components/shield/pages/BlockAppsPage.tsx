import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search, Loader2, CheckCircle2, Lock, LockOpen, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import ShieldPlugin, { type InstalledApp } from '@/lib/capacitor/shieldPlugin';
import { AppIconImage } from '@/components/shield/AppIconImage';
import { AppRuleModal } from '@/components/shield/rules/AppRuleModal';
import {
  type SmartAppRule,
  getShortRuleBadge,
} from '@/components/shield/rules/types';

interface BlockAppsPageProps {
  onBack: () => void;
}

const STORAGE_KEY = 'shield_blocked_apps_v2';
const RULES_STORAGE_KEY = 'shield_smart_rules_v2';

export function BlockAppsPage({ onBack }: BlockAppsPageProps) {
  const [apps, setApps] = useState<InstalledApp[]>([]);
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [rules, setRules] = useState<Record<string, SmartAppRule>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'blocked' | 'rules'>('all');


  const [selectedApp, setSelectedApp] = useState<InstalledApp | null>(null);
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const storedBlocked = localStorage.getItem(STORAGE_KEY);
        const initialBlocked: string[] = storedBlocked ? JSON.parse(storedBlocked) : [];
        setBlocked(new Set<string>(initialBlocked));

        const storedRules = localStorage.getItem(RULES_STORAGE_KEY);
        if (storedRules) {
          try {
            setRules(JSON.parse(storedRules));
          } catch (e) {
            console.error('Error parsing stored rules', e);
          }
        }

        try {
          const native = await ShieldPlugin.getBlockedApps();
          if (native.apps?.length) {
            setBlocked(new Set<string>(native.apps));
          }
        } catch {/* fall through */}

        try {
          const installed = await ShieldPlugin.getInstalledApps();
          setApps(installed.apps || []);
        } catch (e) {
          console.error('getInstalledApps failed', e);
          const stats = await ShieldPlugin.getScreenTimeStats();
          setApps((stats.apps || []).map(a => ({
            packageName: a.packageName,
            appName: a.appName,
            isSystem: false,
          })));
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const sortedFiltered = useMemo(() => {
    const lower = search.toLowerCase();
    return apps
      .filter(a => {
        if (
          !a.appName.toLowerCase().includes(lower) &&
          !a.packageName.toLowerCase().includes(lower)
        ) {
          return false;
        }
        if (filter === 'blocked') return blocked.has(a.packageName);
        if (filter === 'rules') return !!rules[a.packageName]?.enabled;
        return true;
      })
      .sort((a, b) => {
        const aHasRule = rules[a.packageName] ? 0 : 1;
        const bHasRule = rules[b.packageName] ? 0 : 1;
        if (aHasRule !== bHasRule) return aHasRule - bHasRule;

        const aB = blocked.has(a.packageName) ? 0 : 1;
        const bB = blocked.has(b.packageName) ? 0 : 1;
        if (aB !== bB) return aB - bB;

        return a.appName.localeCompare(b.appName);
      });
  }, [apps, search, filter, blocked, rules]);

  const persistBlocked = async (next: Set<string>) => {
    setBlocked(new Set<string>(next));
    const list = Array.from(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    try {
      await ShieldPlugin.blockApps({ apps: list });
    } catch (e) {
      console.error('blockApps failed', e);
      toast.error('Could not save to Shield service');
    }
  };

  const toggle = (pkg: string) => {
    const next = new Set<string>(blocked);
    if (next.has(pkg)) {
      next.delete(pkg);
      toast.info('Unblocked');
    } else {
      next.add(pkg);
      toast.success('Blocked');
    }
    persistBlocked(next);
  };

  const handleOpenRule = (app: InstalledApp) => {
    setSelectedApp(app);
    setIsRuleModalOpen(true);
  };

  const handleSaveRule = (newRule: SmartAppRule) => {
    const updated = { ...rules, [newRule.packageName]: newRule };
    setRules(updated);
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(updated));

    if (newRule.enabled && newRule.blockAppLaunch) {
      const next = new Set<string>(blocked);
      next.add(newRule.packageName);
      persistBlocked(next);
    }

    toast.success(`Smart rule set for ${newRule.appName}`);
  };

  const handleDeleteRule = (packageName: string) => {
    const updated = { ...rules };
    delete updated[packageName];
    setRules(updated);
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(updated));
    toast.info('Rule removed');
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-lg border-b border-border">
        <div className="flex items-center gap-3 px-4 py-3">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-lg font-bold">Block Apps</h1>
            <p className="text-xs text-muted-foreground">
              {blocked.size} blocked • {Object.keys(rules).length} smart rules
            </p>
          </div>
        </div>
        <div className="px-4 pb-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search apps…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-11 rounded-xl"
            />
          </div>
          <div className="flex items-center gap-2 mt-2.5">
            {([
              { key: 'all' as const, label: 'All' },
              { key: 'blocked' as const, label: 'Blocked' },
              { key: 'rules' as const, label: 'With rules' },
            ]).map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilter(chip.key)}
                className={cn(
                  'h-8 px-3.5 rounded-full text-xs font-semibold border transition-colors',
                  filter === chip.key
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40'
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground mt-2.5 flex items-start gap-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 mt-px" />
            <span>Tap an app to set a smart rule (time limit, intervals). Use the switch to block it outright.</span>
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin mb-3" />
          <p>Loading apps…</p>
        </div>
      ) : (
        <div className="px-4 py-3 space-y-2">
          {sortedFiltered.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-8 text-center text-muted-foreground">
                {filter === 'blocked'
                  ? 'Nothing blocked yet. Flip a switch to block an app.'
                  : filter === 'rules'
                    ? 'No smart rules yet. Tap an app to set one.'
                    : 'No apps match your search.'}
              </CardContent>
            </Card>
          ) : (
            sortedFiltered.map((app) => {
              const isBlocked = blocked.has(app.packageName);
              const rule = rules[app.packageName];
              const hasRule = !!rule && rule.enabled;

              return (
                <Card
                  key={app.packageName}
                  className={`transition-colors ${
                    isBlocked || hasRule
                      ? 'border-primary/40 bg-primary/5'
                      : 'border-border'
                  }`}
                >
                  <CardContent className="p-3 flex items-center justify-between gap-3">
                    <div
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                      onClick={() => handleOpenRule(app)}
                    >
                      <div className="relative shrink-0">
                        <AppIconImage
                          icon={app.icon}
                          appName={app.appName}
                        />

                        {isBlocked && (
                          <div className="absolute -top-1 -right-1 bg-primary rounded-full p-0.5">
                            <CheckCircle2 className="h-3 w-3 text-primary-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="font-semibold text-sm truncate text-foreground">{app.appName}</p>
                          {hasRule && (
                            <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px] px-1.5 py-0 h-4 font-semibold">
                              Rule
                            </Badge>
                          )}
                        </div>

                        {hasRule ? (
                          <p className="text-[11px] font-medium text-primary truncate flex items-center gap-1 mt-0.5">
                            <span>🔒</span>
                            <span>{getShortRuleBadge(rule)}</span>
                          </p>
                        ) : (
                          <p className="text-[10px] text-muted-foreground truncate">
                            {app.packageName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="icon"
                        variant={hasRule ? 'default' : 'outline'}
                        onClick={() => handleOpenRule(app)}
                        className={`h-9 w-9 rounded-xl transition ${
                          hasRule
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm'
                            : 'border-border text-muted-foreground hover:text-primary hover:border-primary bg-card'
                        }`}
                        title="Configure smart blocking rule"
                      >
                        {hasRule ? (
                          <Lock className="h-4 w-4" />
                        ) : (
                          <LockOpen className="h-4 w-4" />
                        )}
                      </Button>

                      <Switch
                        checked={isBlocked}
                        onCheckedChange={() => toggle(app.packageName)}
                        className="data-[state=checked]:bg-primary"
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      )}

      <AppRuleModal
        isOpen={isRuleModalOpen}
        onClose={() => setIsRuleModalOpen(false)}
        app={selectedApp}
        existingRule={selectedApp ? rules[selectedApp.packageName] : undefined}
        onSave={handleSaveRule}
        onDelete={handleDeleteRule}
        allApps={apps}
      />
    </div>
  );
}
