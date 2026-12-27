import { useEffect, useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { clearDeviceLog, readDeviceLog, shareDeviceLog } from '@/lib/logger';
import { RefreshCw, Share2, Trash2, Copy, Search, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

export default function DeviceLogPanel() {
  const [text, setText] = useState('');
  const [path, setPath] = useState('');
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'ERROR' | 'WARN' | 'INFO'>('ALL');
  const [search, setSearch] = useState('');

  const refresh = async () => {
    setLoading(true);
    try {
      const r = await readDeviceLog();
      setText(r.text || '');
      setPath(r.path || '');
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 2500);
    return () => clearInterval(interval);
  }, []);

  const lines = useMemo(() => {
    if (!text) return [];
    return text.split('\n');
  }, [text]);

  const filteredLines = useMemo(() => {
    return lines.filter((l) => {
      if (filter !== 'ALL' && !l.includes(`[${filter}]`)) return false;
      if (search.trim() && !l.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [lines, filter, search]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Logs copied to clipboard');
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <Card className="border-border">
      <CardHeader className="pb-3 space-y-1">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <span>Device Live Logs</span>
            <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider">
              {filteredLines.length} / {lines.length} lines
            </Badge>
          </CardTitle>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" onClick={refresh} disabled={loading} className="h-8 px-2.5">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            <Button size="sm" variant="outline" onClick={handleCopy} className="h-8 px-2.5">
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => shareDeviceLog()} className="h-8 px-2.5">
              <Share2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={async () => { await clearDeviceLog(); refresh(); }} className="h-8 px-2.5 text-destructive hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground break-all font-mono">{path}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search logs..."
              className="h-8 pl-8 text-xs font-mono"
            />
          </div>
          <div className="flex gap-1 shrink-0">
            {(['ALL', 'ERROR', 'WARN', 'INFO'] as const).map((lvl) => (
              <Button
                key={lvl}
                size="sm"
                variant={filter === lvl ? 'default' : 'outline'}
                onClick={() => setFilter(lvl)}
                className="h-8 px-2.5 text-xs font-semibold"
              >
                {lvl}
              </Button>
            ))}
          </div>
        </div>

        <pre className="max-h-[360px] overflow-auto rounded-lg bg-muted/60 border border-border p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-words">
          {filteredLines.length > 0 ? filteredLines.join('\n') : 'No matching log entries.'}
        </pre>
      </CardContent>
    </Card>
  );
}
