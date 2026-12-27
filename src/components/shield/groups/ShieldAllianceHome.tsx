import { useMemo, useState } from "react";
import { ArrowRight, KeyRound, Plus, Search, Shield, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateGroup, useJoinGroup, useMyGroups } from "@/hooks/useLifeosGroups";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ShieldAllianceDetail } from "./ShieldAllianceDetail";

export function ShieldAllianceHome() {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);
  const { data: groups = [], isLoading } = useMyGroups("shield");
  const createGroup = useCreateGroup();
  const joinGroup = useJoinGroup();

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (!query) return groups;
    return groups.filter((group) => `${group.name} ${group.goal} ${group.description ?? ""}`.toLocaleLowerCase().includes(query));
  }, [groups, search]);

  if (selectedGroupId) {
    return <ShieldAllianceDetail groupId={selectedGroupId} onBack={() => setSelectedGroupId(null)} />;
  }

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanGoal = goal.trim();
    if (!cleanName || !cleanGoal) return;
    try {
      await createGroup.mutateAsync({ name: cleanName, goal: cleanGoal, type: "shield", is_public: false });
      setName("");
      setGoal("");
      setCreateOpen(false);
    } catch {
      // Shared mutation handles error display
    }
  };

  const handleJoin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = inviteCode.trim().toUpperCase();
    if (!code || joining) return;
    setJoining(true);
    try {
      const { data, error } = await supabase
        .from("lifeos_groups")
        .select("id")
        .eq("type", "shield")
        .eq("invite_code", code)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        toast.error("Invite code was not found. Please check and try again.");
        return;
      }
      await joinGroup.mutateAsync(data.id);
      setInviteCode("");
      setJoinOpen(false);
      setSelectedGroupId(data.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not join this group");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="space-y-5 pb-20">
      <header className="space-y-1 pt-1">
        <div className="flex items-center gap-2 text-primary">
          <Shield className="h-4 w-4" />
          <span className="text-xs font-medium">Shield groups</span>
        </div>
        <h1 className="text-xl font-semibold text-foreground">Your groups</h1>
        <p className="text-sm text-muted-foreground">Keep focus together and support one another.</p>
      </header>

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your groups" aria-label="Search your groups" className="pl-9" />
        </div>
        <Button onClick={() => setCreateOpen(true)} className="shrink-0 gap-1.5 px-3" aria-label="Create group">
          <Plus className="h-4 w-4" /> Create
        </Button>
      </div>

      <Button type="button" variant="outline" onClick={() => setJoinOpen(true)} className="w-full justify-start gap-2">
        <KeyRound className="h-4 w-4" /> Join with invite code
      </Button>

      <section aria-label="Your groups">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Groups you joined</h2>
          <span className="text-xs text-muted-foreground">{filteredGroups.length}</span>
        </div>
        {isLoading ? (
          <div className="space-y-2"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>
        ) : filteredGroups.length > 0 ? (
          <ul className="divide-y divide-border border-y border-border">
            {filteredGroups.map((group) => (
              <li key={group.id}>
                <button type="button" onClick={() => setSelectedGroupId(group.id)} className="flex w-full items-center gap-3 py-4 text-left transition-colors hover:bg-muted/40">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"><Shield className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{group.name}</span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{group.goal}</span>
                    <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3 w-3" />{group.member_count ?? 1} members</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="border-y border-border py-8 text-center">
            <Users className="mx-auto mb-3 h-7 w-7 text-muted-foreground" />
            <p className="text-sm font-medium">{search ? "No groups found" : "No groups yet"}</p>
            <p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-muted-foreground">{search ? "Try a different search." : "Create a group or join one with an invite code."}</p>
            {!search && <Button onClick={() => setCreateOpen(true)} className="mt-4 gap-2"><Plus className="h-4 w-4" />Create group</Button>}
          </div>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create group</DialogTitle>
            <DialogDescription>Set a shared focus goal. You can invite people after the group is created.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="shield-group-name">Group name</Label>
              <Input id="shield-group-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Study group" autoComplete="off" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="shield-group-goal">Shared goal</Label>
              <Textarea id="shield-group-goal" value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={240} rows={3} placeholder="e.g. Focus for two hours each day" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!name.trim() || !goal.trim() || createGroup.isPending}>{createGroup.isPending ? "Creating…" : "Create group"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={joinOpen} onOpenChange={setJoinOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Join a group</DialogTitle>
            <DialogDescription>Enter the invite code shared by a group member.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleJoin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="shield-group-code">Invite code</Label>
              <Input id="shield-group-code" value={inviteCode} onChange={(e) => setInviteCode(e.target.value.toUpperCase())} maxLength={12} autoComplete="off" placeholder="Enter code" className="font-mono" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setJoinOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={!inviteCode.trim() || joining}>{joining ? "Joining…" : "Join group"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
