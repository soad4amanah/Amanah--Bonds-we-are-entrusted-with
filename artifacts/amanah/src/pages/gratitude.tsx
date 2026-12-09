import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, BookHeart, Brain, Check, Heart, MessageCircleHeart, Pencil, RefreshCw, Search, Trash2, UserRound, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePeople } from '@/hooks/use-people';
import { useToast } from '@/hooks/use-toast';
import { daysUntil, isDue, isSoon, lastContactLabel, type Person } from '@/lib/people';
import { BRANCH_TINT } from '@/lib/tree-export';
import {
  consumeGratitudeDraft, filterGratitude, formatReflectionDate, GRATITUDE_KEY, loadGratitude, newGratitudeId,
  PILLARS, saveGratitude, type GratitudeEntry, type Pillar,
} from '@/lib/gratitude';
import { AMANAH_DATA_IMPORTED_EVENT } from '@/lib/backup';
import { PersonDialog } from '@/components/amanah/person-dialog';
import { ConfirmDialog } from '@/components/amanah/confirm-dialog';

const PILLAR_ICON: Record<Pillar, typeof Heart> = {
  Remember: Brain,
  Appreciate: Heart,
  Reconnect: RefreshCw,
  Express: MessageCircleHeart,
};

const STARTER_PROMPTS = [
  'Someone who made today lighter was...',
  'A small kindness I noticed this week...',
  'A memory with someone I want to keep close...',
  'Something I never thanked someone for...',
];

function statusOf(p: Person) {
  if (isDue(p)) return { label: 'Due for a check-in', short: 'Due', cls: 'bg-accent text-accent-foreground' };
  if (isSoon(p)) return { label: `In ${daysUntil(p)} day${daysUntil(p) === 1 ? '' : 's'}`, short: 'Soon', cls: 'bg-[hsl(44_60%_86%)] text-[hsl(36_50%_26%)]' };
  return { label: 'In rhythm', short: 'Steady', cls: 'bg-[hsl(186_30%_88%)] text-primary' };
}

export default function GratitudePage() {
  const { people, loadError: peopleLoadError, saveError: peopleSaveError, update, logCheckIn, retrySave: retryPeopleSave } = usePeople();
  const { toast } = useToast();

  const [initial] = useState(loadGratitude);
  const [entries, setEntries] = useState<GratitudeEntry[]>(initial.status === 'ok' ? initial.entries : []);
  const [loadError, setLoadError] = useState<string | null>(initial.status === 'corrupt' ? initial.error : null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Composer state (consumes any handoff draft from Connection Prompts)
  const [initialDraft] = useState(consumeGratitudeDraft);
  const [text, setText] = useState(initialDraft?.text ?? '');
  const reflectionRef = useRef<HTMLTextAreaElement>(null);
  const [pillar, setPillar] = useState<Pillar | undefined>(initialDraft?.pillar);
  const [personId, setPersonId] = useState<string | undefined>(initialDraft?.personId);
  const [promptId, setPromptId] = useState<string | undefined>(initialDraft?.promptId);
  const [personQuery, setPersonQuery] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  // Filters
  const [filterPillar, setFilterPillar] = useState<Pillar | 'All'>('All');
  const [filterPerson, setFilterPerson] = useState<string>('All');
  const [search, setSearch] = useState('');

  // Dialogs
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    const prevTitle = document.title;
    const desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = desc?.content;
    document.title = 'Gratitude Journal · Amanah';
    if (desc) desc.content = 'Write private gratitude reflections linked to the people you care about. Saved only in your browser, with zero streaks or guilt scores.';
    return () => {
      document.title = prevTitle;
      if (desc && prevDesc !== undefined) desc.content = prevDesc;
    };
  }, []);

  useEffect(() => {
    if (loadError) return;
    try {
      saveGratitude(entries);
      setSaveError(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    }
  }, [entries, loadError]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || (event.key !== GRATITUDE_KEY && event.key !== null)) return;
      if (saveError) return;
      const loaded = loadGratitude();
      if (loaded.status === 'corrupt') {
        setLoadError(loaded.error);
        return;
      }
      setLoadError(null);
      setEntries(loaded.entries);
    };
    const onImported = () => {
      const loaded = loadGratitude();
      if (loaded.status === 'corrupt') {
        setLoadError(loaded.error);
        return;
      }
      setLoadError(null);
      setSaveError(null);
      setEntries(loaded.entries);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
    };
  }, [saveError]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setPickerOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [pickerOpen]);

  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const personNames = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people]);

  const sortedPeople = useMemo(
    () => [...people].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    [people],
  );

  const pickerMatches = useMemo(() => {
    const q = personQuery.trim().toLocaleLowerCase();
    if (!q) return sortedPeople;
    return sortedPeople.filter((p) =>
      [p.name, p.branch, ...p.roles].some((v) => v.toLocaleLowerCase().includes(q)),
    );
  }, [sortedPeople, personQuery]);

  const linkedPeopleInEntries = useMemo(() => {
    const ids = new Set(entries.map((e) => e.personId).filter((id): id is string => !!id));
    return sortedPeople.filter((p) => ids.has(p.id));
  }, [entries, sortedPeople]);

  const pillarCounts = useMemo(() => {
    const out: Record<Pillar | 'All', number> = { All: entries.length, Remember: 0, Appreciate: 0, Reconnect: 0, Express: 0 };
    for (const e of entries) {
      if (e.pillar) out[e.pillar] += 1;
    }
    return out;
  }, [entries]);

  const filtered = useMemo(
    () => filterGratitude(entries, { pillar: filterPillar, personId: filterPerson, query: search }, personNames),
    [entries, filterPillar, filterPerson, search, personNames],
  );

  const selectedPerson = personId ? byId.get(personId) ?? null : null;
  const editingPerson = editingPersonId ? byId.get(editingPersonId) ?? null : null;
  const deletingEntry = deletingId ? entries.find((e) => e.id === deletingId) ?? null : null;

  const handleSave = () => {
    const clean = text.trim();
    if (!clean || loadError) return;
    const entry: GratitudeEntry = {
      id: newGratitudeId(),
      text: clean,
      personId: personId && byId.has(personId) ? personId : undefined,
      pillar,
      promptId,
      createdAt: new Date().toISOString(),
    };
    setEntries((prev) => [entry, ...prev]);
    setText('');
    setPillar(undefined);
    setPersonId(undefined);
    setPromptId(undefined);
    setPersonQuery('');
    toast({ title: 'Reflection saved', description: 'Kept privately in this browser.' });
  };

  const handleDelete = (id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
    setDeletingId(null);
    toast({ title: 'Reflection removed' });
  };

  const retrySave = () => {
    try {
      saveGratitude(entries);
      setSaveError(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    }
  };

  const useStarterPrompt = (starter: string) => {
    setText(starter);
    window.requestAnimationFrame(() => {
      const textarea = reflectionRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(starter.length, starter.length);
    });
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Header */}
      <div className="rise flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight flex items-center gap-2.5">
            <BookHeart className="h-7 w-7 text-accent shrink-0" aria-hidden />
            Gratitude Journal
          </h2>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            A quiet place to remember small kindnesses and appreciate the people entrusted to you. Private in this browser—no streaks, no scores, no pressure.
          </p>
        </div>
        <p className="text-xs text-muted-foreground shrink-0">
          {entries.length} {entries.length === 1 ? 'reflection' : 'reflections'} saved on this device
        </p>
      </div>

      {/* Error banners */}
      {loadError && (
        <div role="alert" data-testid="status-gratitude-load-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          <p className="flex-1">Your saved reflections could not be read ({loadError}). Nothing has been overwritten.</p>
          <button type="button" onClick={() => { setLoadError(null); setEntries([]); }} className="rounded-full border border-border px-3 py-1.5 hover:bg-secondary">Start fresh</button>
        </div>
      )}
      {saveError && (
        <div role="alert" data-testid="status-gratitude-save-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          <p className="flex-1">Couldn't save reflections to browser storage ({saveError}).</p>
          <button type="button" onClick={retrySave} className="rounded-full border border-border px-3 py-1.5 hover:bg-secondary">Try again</button>
        </div>
      )}
      {peopleSaveError && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 flex items-center gap-3 text-sm">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0" aria-hidden />
          <span className="flex-1">Couldn't save people update: {peopleSaveError}</span>
          <button type="button" onClick={retryPeopleSave} className="rounded-full border border-border px-3 py-1 hover:bg-secondary">Try again</button>
        </div>
      )}

      {/* Composer */}
      <section aria-label="Write a gratitude reflection" className="rise rounded-3xl border border-card-border bg-card p-5 sm:p-6 shadow-[0_10px_28px_-18px_hsl(200_30%_17%/.35)]">
        <label htmlFor="gratitude-input" className="block font-display text-xl font-medium">
          Write a quiet reflection
        </label>
        <p className="text-xs text-muted-foreground mt-0.5">
          Note a kindness, a memory, or something you're thankful for today. Link a person or pillar if you'd like.
        </p>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Reflection starters">
          {STARTER_PROMPTS.map((starter) => (
            <button
              key={starter}
              type="button"
              disabled={!!loadError}
              onClick={() => useStarterPrompt(starter)}
              data-testid={`button-gratitude-starter-${STARTER_PROMPTS.indexOf(starter) + 1}`}
              className="rounded-full border border-card-border bg-background/75 px-3 py-1.5 text-xs text-foreground/80 hover:bg-secondary hover:text-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {starter}
            </button>
          ))}
        </div>

        <textarea
          ref={reflectionRef}
          id="gratitude-input"
          data-testid="input-gratitude-text"
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={!!loadError}
          placeholder="Today I'm grateful for…"
          className="mt-3 w-full rounded-2xl border border-input bg-background/70 px-4 py-3 text-base leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y disabled:opacity-60"
        />

        <div className="mt-4 flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Optional person picker */}
          <div ref={pickerRef} className="relative flex-1 min-w-[220px] max-w-sm">
            <div className="flex items-center gap-2 rounded-full border border-input bg-background/70 px-3.5 py-2 text-sm focus-within:ring-2 focus-within:ring-ring/40">
              <UserRound className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
              <input
                type="text"
                role="combobox"
                aria-expanded={pickerOpen}
                aria-label="Link a person (optional)"
                data-testid="input-gratitude-person"
                value={pickerOpen ? personQuery : selectedPerson ? selectedPerson.name : ''}
                placeholder="Link a person (optional)…"
                onFocus={() => { setPickerOpen(true); setPersonQuery(''); }}
                onChange={(e) => { setPersonQuery(e.target.value); setPickerOpen(true); }}
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
              />
              {selectedPerson && (
                <button
                  type="button"
                  onClick={() => { setPersonId(undefined); setPersonQuery(''); }}
                  aria-label="Clear linked person"
                  data-testid="button-clear-gratitude-person"
                  className="rounded-full p-0.5 text-muted-foreground hover:text-foreground hover:bg-secondary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {pickerOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 max-h-60 overflow-y-auto rounded-2xl border border-card-border bg-card shadow-lg p-1.5" role="listbox">
                <button
                  type="button"
                  onClick={() => { setPersonId(undefined); setPickerOpen(false); setPersonQuery(''); }}
                  className="w-full text-left rounded-xl px-3 py-2 text-xs text-muted-foreground hover:bg-secondary"
                >
                  No person linked (general reflection)
                </button>
                {pickerMatches.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-muted-foreground">No matching people in your circle.</p>
                ) : (
                  pickerMatches.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="option"
                      aria-selected={personId === p.id}
                      data-testid={`option-gratitude-person-${p.id}`}
                      onClick={() => { setPersonId(p.id); setPickerOpen(false); setPersonQuery(''); }}
                      className={cn(
                        'w-full text-left rounded-xl px-3 py-2 text-sm flex items-center justify-between gap-2 hover:bg-secondary',
                        personId === p.id && 'bg-secondary font-medium',
                      )}
                    >
                      <span className="truncate">{p.name}</span>
                      <span className="text-[11px] text-muted-foreground shrink-0">{p.roles[0] || p.branch}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Optional pillar pills */}
          <div role="group" aria-label="Link a pillar (optional)" className="flex flex-wrap items-center gap-1.5">
            {PILLARS.map((p) => {
              const Icon = PILLAR_ICON[p];
              const active = pillar === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={active}
                  data-testid={`button-compose-pillar-${p.toLowerCase()}`}
                  onClick={() => setPillar(active ? undefined : p)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    active ? 'bg-primary border-primary text-primary-foreground' : 'bg-background/60 border-card-border text-muted-foreground hover:text-foreground hover:bg-secondary',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {p}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!text.trim() || !!loadError}
            onClick={handleSave}
            data-testid="button-save-gratitude"
            className="lg:ml-auto rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-sm font-medium hover:bg-primary/90 active:scale-[0.98] transition disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Save reflection
          </button>
        </div>
      </section>

      {/* Filter bar */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div role="group" aria-label="Filter reflections by pillar" className="flex flex-wrap gap-1.5">
          {(['All', ...PILLARS] as const).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={filterPillar === p}
              data-testid={`button-filter-pillar-${p.toLowerCase()}`}
              onClick={() => setFilterPillar(p)}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                filterPillar === p ? 'bg-primary border-primary text-primary-foreground' : 'bg-card/70 border-card-border hover:bg-secondary',
              )}
            >
              {p}
              <span className={cn('text-xs tabular-nums rounded-full px-1.5', filterPillar === p ? 'bg-white/20' : 'bg-secondary text-muted-foreground')}>
                {pillarCounts[p]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 md:ml-auto">
          {linkedPeopleInEntries.length > 0 && (
            <select
              aria-label="Filter reflections by person"
              data-testid="select-filter-person"
              value={filterPerson}
              onChange={(e) => setFilterPerson(e.target.value)}
              className="rounded-full border border-card-border bg-card/80 px-3.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="All">All people</option>
              {linkedPeopleInEntries.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
          <div className="flex items-center gap-2 rounded-full border border-card-border bg-card/80 px-3.5 py-1.5 text-sm focus-within:ring-2 focus-within:ring-ring">
            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden />
            <input
              type="search"
              aria-label="Search reflections"
              data-testid="input-search-gratitude"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes…"
              className="w-36 sm:w-44 bg-transparent outline-none placeholder:text-muted-foreground"
            />
          </div>
        </div>
      </div>

      {/* Reflections list */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-card-border bg-card/50 p-10 text-center" data-testid="empty-gratitude">
          <BookHeart className="h-8 w-8 text-muted-foreground/60 mx-auto" aria-hidden />
          <p className="font-display text-xl mt-3">
            {entries.length === 0 ? 'Your journal is quiet and ready.' : 'No reflections match this filter.'}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {entries.length === 0
              ? 'Write a sentence whenever something warm crosses your mind—there are no schedules or streaks here.'
              : 'Try clearing a filter or search term to see your other reflections.'}
          </p>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => { setFilterPillar('All'); setFilterPerson('All'); setSearch(''); }}
              className="mt-4 rounded-full border border-border px-4 py-1.5 text-sm hover:bg-secondary"
            >
              Show all reflections
            </button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="list-gratitude">
          {filtered.map((entry) => {
            const linked = entry.personId ? byId.get(entry.personId) : undefined;
            const tint = linked ? BRANCH_TINT[linked.branch] : null;
            const st = linked ? statusOf(linked) : null;
            const PillarIcon = entry.pillar ? PILLAR_ICON[entry.pillar] : null;
            return (
              <li
                key={entry.id}
                data-testid={`card-gratitude-${entry.id}`}
                className="rounded-3xl border border-card-border bg-card p-5 flex flex-col gap-3.5 shadow-[0_6px_18px_-14px_hsl(200_30%_17%/.4)]"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-2">
                    <span>{formatReflectionDate(entry.createdAt)}</span>
                    {entry.pillar && PillarIcon && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-foreground/85">
                        <PillarIcon className="h-3 w-3 text-accent" aria-hidden />
                        {entry.pillar}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeletingId(entry.id)}
                    aria-label="Delete reflection"
                    data-testid={`button-delete-gratitude-${entry.id}`}
                    className="rounded-full p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="font-display text-[17px] leading-relaxed whitespace-pre-wrap text-foreground">
                  {entry.text}
                </p>

                {linked && tint && st ? (
                  <div className="mt-auto pt-3 border-t border-border/70 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium truncate"
                        style={{ borderColor: tint.edge, background: tint.fill, color: tint.ink }}
                      >
                        {linked.name}
                      </span>
                      <span className={cn('text-[10px] uppercase tracking-wider rounded-full px-2 py-0.5 shrink-0', st.cls)}>
                        {st.short}
                      </span>
                      <span className="text-[11px] text-muted-foreground hidden sm:inline">
                        {lastContactLabel(linked.daysAgo)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!!peopleLoadError}
                        data-testid={`button-gratitude-checkin-${entry.id}`}
                        onClick={() => {
                          logCheckIn(linked.id);
                          toast({ title: `Checked in with ${linked.name}`, description: 'Logged for today.' });
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-primary text-primary-foreground px-3 py-1.5 text-xs font-medium hover:bg-primary/90 transition disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden />
                        Log Check-in
                      </button>
                      <button
                        type="button"
                        disabled={!!peopleLoadError}
                        data-testid={`button-gratitude-person-${entry.id}`}
                        onClick={() => setEditingPersonId(linked.id)}
                        className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1.5 text-xs hover:bg-secondary transition disabled:opacity-50"
                      >
                        <Pencil className="h-3 w-3" aria-hidden />
                        Details
                      </button>
                    </div>
                  </div>
                ) : entry.personId ? (
                  <p className="mt-auto pt-2 border-t border-border/60 text-xs text-muted-foreground italic">
                    Linked person is no longer in My People.
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <PersonDialog
        open={!!editingPerson}
        onOpenChange={(o) => { if (!o) setEditingPersonId(null); }}
        editing={editingPerson}
        people={people}
        onSave={(p) => update(p)}
      />
      <ConfirmDialog
        open={!!deletingEntry}
        onOpenChange={(o) => { if (!o) setDeletingId(null); }}
        title="Remove this reflection?"
        description="This deletes the reflection from this browser. Your people and check-ins are not affected."
        confirmLabel="Remove"
        onConfirm={() => { if (deletingEntry) handleDelete(deletingEntry.id); }}
      />
    </div>
  );
}
