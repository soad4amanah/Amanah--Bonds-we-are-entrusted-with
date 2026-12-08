import { useMemo, useState } from 'react';
import { AlertTriangle, Leaf, Plus, RotateCcw, Search, SearchX, Sun, UserPlus, Users, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePeople } from '@/hooks/use-people';
import { useToast } from '@/hooks/use-toast';
import { isDue, isSoon, ROOT_ID, type Person } from '@/lib/people';
import { type OutreachGroupId } from '@/lib/outreach';
import { PersonCard } from '@/components/amanah/person-card';
import { PersonDialog } from '@/components/amanah/person-dialog';
import { ConfirmDialog } from '@/components/amanah/confirm-dialog';
import { GroupOutreachDialog } from '@/components/amanah/group-outreach-dialog';

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'due', label: 'Needs Check-in', test: isDue },
  { id: 'soon', label: 'Coming Up Soon', test: isSoon },
  { id: 'family', label: 'Family', test: (p: Person) => p.branch === 'Immediate Family' || p.branch === 'Extended Family' },
  { id: 'friends', label: 'Friends', test: (p: Person) => p.branch === 'Close Friends' },
  { id: 'mentors', label: 'Mentors & Elders', test: (p: Person) => p.branch === 'Mentors & Elders' },
  { id: 'community', label: 'Community', test: (p: Person) => p.branch === 'Community & Neighbors' },
] as const;
type FilterId = (typeof FILTERS)[number]['id'];

export default function PeoplePage() {
  const { people, loadError, saveError, add, update, remove, logCheckIn, logCheckInMany, resetSample, retrySave } = usePeople();
  const { toast } = useToast();
  const [filter, setFilter] = useState<FilterId>('all');
  const [query, setQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [removing, setRemoving] = useState<Person | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const dueCount = people.filter(isDue).length;
  const soonCount = people.filter(isSoon).length;
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter)!;
    const q = query.trim().toLowerCase();
    return people.filter(
      (p) =>
        f.test(p) &&
        (!q || [p.name, p.branch, p.context, p.notes, p.phone ?? '', p.email ?? '', ...p.roles].some((s) => s.toLowerCase().includes(q))),
    );
  }, [people, filter, query]);

  const initialOutreachGroup: OutreachGroupId =
    filter === 'friends' || filter === 'mentors' || filter === 'community' || filter === 'family'
      ? filter
      : 'family';

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, people.filter(f.test).length])),
    [people],
  );

  const openAdd = () => { setEditing(null); setDialogOpen(true); };
  const childCount = removing ? people.filter((p) => p.parentId === removing.id).length : 0;
  const locked = !!loadError;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[17rem_1fr] gap-6 lg:gap-8 mt-6">
      <aside className="lg:sticky lg:top-6 self-start space-y-5 rise" aria-label="Circle summary and filters">
        <section className="rounded-2xl bg-sidebar border border-sidebar-border p-5">
          <h2 className="text-xs uppercase tracking-[0.16em] text-muted-foreground mb-4">Your circle</h2>
          <div className="grid grid-cols-3 gap-2 text-center" aria-live="polite" aria-atomic="true">
            {[
              { label: 'People', n: people.length, cls: 'text-primary' },
              { label: 'Due', n: dueCount, cls: 'text-accent' },
              { label: 'Soon', n: soonCount, cls: 'text-[hsl(186_30%_45%)]' },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-card/70 py-3">
                <div className={cn('font-display text-3xl', s.cls)} data-testid={`count-${s.label.toLowerCase()}`}>{s.n}</div>
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </section>

        <nav aria-label="Filters" className="flex lg:flex-col gap-1.5 overflow-x-auto -mx-5 px-5 lg:mx-0 lg:px-0 pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              data-testid={`button-filter-${f.id}`}
              onClick={() => setFilter(f.id)}
              className={cn(
                'shrink-0 flex items-center justify-between gap-3 rounded-full lg:rounded-xl px-4 py-2 text-sm transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filter === f.id ? 'bg-primary text-primary-foreground' : 'hover:bg-sidebar-accent text-foreground/80 border border-border lg:border-transparent',
              )}
            >
              {f.label}
              <span className={cn('text-xs tabular-nums', filter === f.id ? 'opacity-80' : 'text-muted-foreground')}>{counts[f.id]}</span>
            </button>
          ))}
        </nav>

        <div className="flex flex-wrap lg:flex-col gap-2">
          <button type="button" onClick={openAdd} disabled={locked} data-testid="button-add-person" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-accent text-accent-foreground px-4 py-2.5 text-sm font-medium hover:bg-accent/90 transition active:scale-[0.97] disabled:opacity-50">
            <Plus className="h-4 w-4" aria-hidden /> Add Person
          </button>
          <button type="button" onClick={() => setOutreachOpen(true)} disabled={locked || people.length === 0} data-testid="button-group-outreach" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-primary/35 bg-primary/10 text-primary px-4 py-2.5 text-sm font-medium hover:bg-primary/15 transition active:scale-[0.97] disabled:opacity-50">
            <Users className="h-4 w-4" aria-hidden /> Group Outreach
          </button>
          <button type="button" onClick={() => setConfirmReset(true)} data-testid="button-reset-sample" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary transition">
            <RotateCcw className="h-4 w-4" aria-hidden /> Reset Sample Data
          </button>
        </div>
      </aside>

      <section aria-label="People board" className="min-w-0 space-y-5">
        {loadError && (
          <div role="alert" data-testid="status-load-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" aria-hidden />
            <div className="text-sm">
              <p className="font-medium">Your saved people could not be read.</p>
              <p className="text-muted-foreground mt-1">({loadError}) Nothing has been overwritten — your original data is still in this browser's storage. Editing is paused to protect it. Use Reset Sample Data only if you want to replace it.</p>
            </div>
          </div>
        )}
        {saveError && (
          <div role="alert" data-testid="status-save-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
            <p className="text-sm flex-1">Couldn't save to this browser: {saveError}. Your changes are visible here but may not survive a refresh.</p>
            <button type="button" onClick={retrySave} data-testid="button-retry-save" className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary">Try again</button>
          </div>
        )}

        <div className="rise rounded-2xl p-5 sm:p-6 bg-[linear-gradient(120deg,hsl(186_38%_30%),hsl(196_32%_26%))] text-primary-foreground relative overflow-hidden" data-testid="banner-summary">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-accent/30 blur-2xl" aria-hidden />
          <div className="relative flex items-start gap-4">
            {dueCount ? <Sun className="h-6 w-6 text-[hsl(30_80%_75%)] shrink-0 mt-1" aria-hidden /> : <Leaf className="h-6 w-6 text-[hsl(30_80%_75%)] shrink-0 mt-1" aria-hidden />}
            <div>
              <p className="font-display text-2xl leading-snug">
                {people.length === 0
                  ? 'Your circle is waiting for its first name.'
                  : dueCount
                    ? `${dueCount} ${dueCount === 1 ? 'person' : 'people'} might enjoy hearing from you.`
                    : 'Everyone has been held in mind recently.'}
              </p>
              <p className="text-sm opacity-80 mt-1">
                {soonCount ? `${soonCount} more coming up in the next few days. ` : ''}
                A short message counts. There is no score here — just people.
              </p>
            </div>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
          <label htmlFor="search" className="sr-only">Search people</label>
          <input
            id="search"
            type="search"
            data-testid="input-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search names, roles, notes, places"
            className="w-full rounded-full border border-input bg-card pl-11 pr-11 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring/40 focus:border-primary transition"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} aria-label="Clear search" data-testid="button-clear-search" className="absolute right-3 top-1/2 -translate-y-1/2 h-7 w-7 grid place-items-center rounded-full hover:bg-secondary">
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        <p className="text-xs text-muted-foreground" aria-live="polite" data-testid="text-result-count">
          Showing {visible.length} of {people.length}
        </p>

        {visible.length === 0 ? (
          <div className="rise rounded-2xl border border-dashed border-border bg-card/50 py-14 px-6 text-center" data-testid="empty-state">
            <div className="mx-auto h-14 w-14 rounded-full bg-secondary grid place-items-center mb-4">
              {people.length === 0 ? <UserPlus className="h-6 w-6 text-primary" aria-hidden /> : <SearchX className="h-6 w-6 text-primary" aria-hidden />}
            </div>
            <p className="font-display text-xl">
              {people.length === 0 ? 'Start with one person you think of often.' : filter === 'due' && !query ? 'No one is waiting right now.' : 'No one matches this view.'}
            </p>
            <p className="text-sm text-muted-foreground mt-1.5 max-w-sm mx-auto">
              {people.length === 0 ? 'A parent, a friend, a neighbor — anyone entrusted to you.' : 'Try another filter or clear the search.'}
            </p>
            {people.length === 0 ? (
              <button type="button" onClick={openAdd} disabled={locked} className="mt-5 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-sm" data-testid="button-empty-add">Add Person</button>
            ) : (
              <button type="button" onClick={() => { setFilter('all'); setQuery(''); }} className="mt-5 rounded-full border border-border px-5 py-2.5 text-sm hover:bg-secondary" data-testid="button-show-all">Show everyone</button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
            {visible.map((p, i) => (
              <PersonCard
                key={p.id}
                person={p}
                index={i}
                anchorName={p.parentId === ROOT_ID ? 'You' : byId.get(p.parentId)?.name ?? 'You'}
                onLog={() => logCheckIn(p.id)}
                onEdit={() => { if (!locked) { setEditing(p); setDialogOpen(true); } }}
                onRemove={() => { if (!locked) setRemoving(p); }}
              />
            ))}
          </div>
        )}
      </section>

      <PersonDialog open={dialogOpen} onOpenChange={setDialogOpen} editing={editing} people={people} onSave={(p) => {
        if (editing) update(p);
        else {
          add(p);
          setFilter('all');
          setQuery('');
        }
      }} />
      <GroupOutreachDialog
        open={outreachOpen}
        onOpenChange={setOutreachOpen}
        people={people}
        initialGroup={initialOutreachGroup}
        onLogCheckIns={(ids, groupLabel) => {
          logCheckInMany(ids);
          toast({
            title: `Logged check-in for ${ids.length} ${ids.length === 1 ? 'person' : 'people'}`,
            description: `${groupLabel} check-ins updated for today.`,
          });
        }}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? ''}?`}
        description={`This removes them from your circle on this device.${childCount ? ` ${childCount} ${childCount === 1 ? 'person' : 'people'} connected through them will be re-anchored to you.` : ''}`}
        confirmLabel="Remove"
        onConfirm={() => { if (removing) remove(removing.id); setRemoving(null); }}
      />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Replace your people with sample data?"
        description="This replaces everyone currently in My People with the sample circle. Your Kickoff Notes are not affected. This cannot be undone."
        confirmLabel="Replace people"
        onConfirm={() => { resetSample(); setConfirmReset(false); setFilter('all'); setQuery(''); }}
      />
    </div>
  );
}
