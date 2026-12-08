import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import {
  AlertTriangle, BookHeart, Brain, Check, CheckCircle2, ChevronDown, ChevronUp, Circle, Copy, Heart,
  MessageCircleHeart, MoonStar, NotebookPen, RefreshCw, Search, Shuffle, Sparkles, Sun, UserCheck, UserPlus, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePeople } from '@/hooks/use-people';
import { useToast } from '@/hooks/use-toast';
import { BRANCHES, daysUntil, isDue, isSoon, lastContactLabel, type Branch, type Person } from '@/lib/people';
import { BRANCH_TINT } from '@/lib/tree-export';
import { PILLARS, saveGratitudeDraft, type Pillar } from '@/lib/gratitude';
import {
  assignPersonToStep, CONNECTION_PROMPTS, emptyProgress, filterJourneySteps, filterPrompts, firstNameOf,
  loadPromptsProgress, pickRamadanAmanah, PROMPTS_PROGRESS_KEY, RAMADAN_AMANAHS, RAMADAN_JOURNEY_STEPS,
  renderMessageStarter, renderReflectionStarter, savePromptsProgress, setStepNote, suggestPeopleForCircles,
  toggleProgressId, type ChallengeTrack, type ConnectionPrompt, type JourneyStatusFilter, type PromptsProgress,
  type RamadanJourneyStep,
} from '@/lib/prompts';

const PILLAR_ICON: Record<Pillar, typeof Heart> = {
  Remember: Brain,
  Appreciate: Heart,
  Reconnect: RefreshCw,
  Express: MessageCircleHeart,
};

interface PickerModalState {
  heading: string;
  subtitle: string;
  circles: Branch[];
  onSelect: (person: Person) => void;
}

function statusPill(p: Person) {
  if (isDue(p)) return { label: 'Due for a check-in', short: 'Due', cls: 'bg-accent text-accent-foreground' };
  if (isSoon(p)) return { label: `In ${daysUntil(p)} day${daysUntil(p) === 1 ? '' : 's'}`, short: 'Soon', cls: 'bg-[hsl(44_60%_86%)] text-[hsl(36_50%_26%)]' };
  return { label: 'In rhythm', short: 'Steady', cls: 'bg-[hsl(186_30%_88%)] text-primary' };
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through
  }
  try {
    const el = document.createElement('textarea');
    el.value = value;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export default function PromptsPage() {
  const { people, loadError: peopleLoadError, logCheckIn } = usePeople();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  // Persisted progress (journey fulfillment, assigned people, private intention notes, prompt checkmarks)
  const [initial] = useState(loadPromptsProgress);
  const [progress, setProgress] = useState<PromptsProgress>(initial.status === 'ok' ? initial.progress : emptyProgress());
  const [loadError, setLoadError] = useState<string | null>(initial.status === 'corrupt' ? initial.error : null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Today's Ramadan Amanah spotlight pairing (compact, calm card above the Journey)
  const [spotlightSelection, setSpotlightSelection] = useState<{ amanahId: string; personId: string | null }>(() => {
    const picked = pickRamadanAmanah(people);
    return { amanahId: picked.amanah.id, personId: picked.person?.id ?? null };
  });
  const [spotlightCustomMessage, setSpotlightCustomMessage] = useState<string | null>(null);
  const [spotlightMessageOpen, setSpotlightMessageOpen] = useState(false);

  // Ramadan Bonds Journey filters & open private note editors
  const [trackFilter, setTrackFilter] = useState<ChallengeTrack | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<JourneyStatusFilter>('all');
  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});

  // Collapsible secondary section: Connection Prompts & Warm Message Starters
  const [promptsOpen, setPromptsOpen] = useState(false);
  const [pillarFilter, setPillarFilter] = useState<Pillar | 'All'>('All');
  const [circleFilter, setCircleFilter] = useState<Branch | 'All'>('All');
  const [promptPersonIds, setPromptPersonIds] = useState<Record<string, string>>({});
  const [promptCustomMessages, setPromptCustomMessages] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Shared searchable person picker modal
  const [pickerModal, setPickerModal] = useState<PickerModalState | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  useEffect(() => {
    const prevTitle = document.title;
    const desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = desc?.content;
    document.title = 'Ramadan Bonds Journey · Amanah';
    if (desc) desc.content = 'Live Ramadan intentionally through the Ramadan Bonds Journey across Deen and Dunya, paired with your real circle, private intention notes, and gentle message starters.';
    return () => {
      document.title = prevTitle;
      if (desc && prevDesc !== undefined) desc.content = prevDesc;
    };
  }, []);

  useEffect(() => {
    if (loadError) return;
    try {
      savePromptsProgress(progress);
      setSaveError(null);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
    }
  }, [progress, loadError]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage || (event.key !== PROMPTS_PROGRESS_KEY && event.key !== null)) return;
      if (saveError) return;
      const loaded = loadPromptsProgress();
      if (loaded.status === 'corrupt') {
        setLoadError(loaded.error);
        return;
      }
      setLoadError(null);
      setProgress(loaded.progress);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [saveError]);

  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);

  const spotlightAmanah = useMemo(
    () => RAMADAN_AMANAHS.find((a) => a.id === spotlightSelection.amanahId) ?? RAMADAN_AMANAHS[0],
    [spotlightSelection.amanahId],
  );

  const spotlightPerson: Person | null = useMemo(() => {
    if (spotlightSelection.personId && byId.has(spotlightSelection.personId)) {
      return byId.get(spotlightSelection.personId)!;
    }
    return suggestPeopleForCircles(people, spotlightAmanah.circles, 1)[0] ?? null;
  }, [spotlightSelection.personId, byId, people, spotlightAmanah]);

  const spotlightMessage = spotlightCustomMessage ?? renderMessageStarter(spotlightAmanah.messageTemplate, spotlightPerson);

  const rotateSpotlight = () => {
    const currentKey = `${spotlightAmanah.id}::${spotlightPerson?.id ?? 'none'}`;
    const next = pickRamadanAmanah(people, currentKey);
    setSpotlightSelection({ amanahId: next.amanah.id, personId: next.person?.id ?? null });
    setSpotlightCustomMessage(null);
  };

  const visibleSteps = useMemo(
    () => filterJourneySteps(RAMADAN_JOURNEY_STEPS, { track: trackFilter, status: statusFilter }, progress.completedChallengeIds),
    [trackFilter, statusFilter, progress.completedChallengeIds],
  );

  const filteredPrompts = useMemo(
    () => filterPrompts(CONNECTION_PROMPTS, { pillar: pillarFilter, circle: circleFilter }),
    [pillarFilter, circleFilter],
  );

  const deenTotal = RAMADAN_JOURNEY_STEPS.filter((s) => s.track === 'deen').length;
  const deenDone = RAMADAN_JOURNEY_STEPS.filter((s) => s.track === 'deen' && progress.completedChallengeIds.includes(s.id)).length;
  const dunyaTotal = RAMADAN_JOURNEY_STEPS.filter((s) => s.track === 'dunya').length;
  const dunyaDone = RAMADAN_JOURNEY_STEPS.filter((s) => s.track === 'dunya' && progress.completedChallengeIds.includes(s.id)).length;
  const totalDone = deenDone + dunyaDone;
  const totalInProgress = RAMADAN_JOURNEY_STEPS.length - totalDone;

  const togglePromptDone = (id: string) => {
    if (loadError) return;
    setProgress((prev) => ({ ...prev, completedPromptIds: toggleProgressId(prev.completedPromptIds, id) }));
  };

  const toggleJourneyStep = (step: RamadanJourneyStep, assignedPerson?: Person | null) => {
    if (loadError) return;
    const willBeDone = !progress.completedChallengeIds.includes(step.id);
    setProgress((prev) => ({
      ...prev,
      completedChallengeIds: toggleProgressId(prev.completedChallengeIds, step.id),
    }));
    if (willBeDone) {
      toast({
        title: assignedPerson ? `Fulfilled with ${assignedPerson.name}` : 'Ramadan intention fulfilled',
        description: step.fulfilledMessage,
      });
    }
  };

  const assignStepPerson = (stepId: string, personId: string | undefined) => {
    if (loadError) return;
    setProgress((prev) => ({
      ...prev,
      assignedPeople: assignPersonToStep(prev.assignedPeople, stepId, personId),
    }));
  };

  const updateStepNote = (stepId: string, note: string) => {
    if (loadError) return;
    setProgress((prev) => ({
      ...prev,
      stepNotes: setStepNote(prev.stepNotes, stepId, note),
    }));
  };

  const openAsGratitude = (textValue: string, pillar: Pillar, promptId: string, person?: Person | null) => {
    saveGratitudeDraft({
      text: textValue,
      pillar,
      personId: person?.id,
      promptId,
    });
    navigate('/gratitude');
  };

  const handleCopyMessage = async (key: string, text: string) => {
    const ok = await copyText(text);
    if (ok) {
      setCopiedId(key);
      toast({ title: 'Message copied', description: 'Ready to paste and send whenever you like.' });
      window.setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 2200);
    } else {
      toast({ title: 'Could not copy automatically', description: 'You can select the text and copy it manually.' });
    }
  };

  const handleLogCheckInForPerson = (person: Person, extraNote?: string) => {
    logCheckIn(person.id);
    toast({
      title: `Checked in with ${person.name}`,
      description: extraNote ?? 'Logged for today in My People.',
    });
  };

  const pickerCandidates = useMemo(() => {
    const q = pickerQuery.trim().toLocaleLowerCase();
    const circles = pickerModal?.circles ?? [];
    return [...people]
      .filter((p) => !q || [p.name, p.branch, ...p.roles].some((v) => v.toLocaleLowerCase().includes(q)))
      .sort((a, b) => {
        const aMatch = circles.includes(a.branch) ? 0 : 1;
        const bMatch = circles.includes(b.branch) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        const aDue = isDue(a) ? 0 : isSoon(a) ? 1 : 2;
        const bDue = isDue(b) ? 0 : isSoon(b) ? 1 : 2;
        if (aDue !== bDue) return aDue - bDue;
        return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      });
  }, [people, pickerQuery, pickerModal]);

  const closePicker = () => {
    setPickerModal(null);
    setPickerQuery('');
  };

  const spotlightTint = spotlightPerson ? BRANCH_TINT[spotlightPerson.branch] : null;
  const spotlightStatus = spotlightPerson ? statusPill(spotlightPerson) : null;

  return (
    <div className="mt-6 space-y-8">
      {/* Page Header */}
      <div className="rise flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight flex items-center gap-2.5">
            <MoonStar className="h-7 w-7 text-accent shrink-0" aria-hidden />
            Ramadan Bonds Journey
          </h2>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            Live Ramadan intentionally across Deen and Dunya—tending the people entrusted to you at an unhurried, personal pace.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs shrink-0">
          <div className="rounded-2xl border border-card-border bg-card/80 px-3.5 py-2">
            <span className="text-muted-foreground">Deen: Heart & Kinship</span>
            <p className="font-medium text-foreground mt-0.5 tabular-nums" data-testid="text-deen-progress">
              {deenDone} of {deenTotal} fulfilled
            </p>
          </div>
          <div className="rounded-2xl border border-card-border bg-card/80 px-3.5 py-2">
            <span className="text-muted-foreground">Dunya: Everyday Care</span>
            <p className="font-medium text-foreground mt-0.5 tabular-nums" data-testid="text-dunya-progress">
              {dunyaDone} of {dunyaTotal} fulfilled
            </p>
          </div>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          <p className="flex-1">Saved Ramadan progress could not be read ({loadError}). Nothing has been overwritten.</p>
          <button type="button" onClick={() => { setLoadError(null); setProgress(emptyProgress()); }} className="rounded-full border border-border px-3 py-1.5 hover:bg-secondary">Start fresh</button>
        </div>
      )}
      {saveError && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0" aria-hidden />
          Couldn't save progress to this browser ({saveError}).
        </div>
      )}

      {/* Compact Spotlight: Today's Ramadan Amanah */}
      <section
        aria-label="Today's Ramadan Amanah"
        data-testid="card-ramadan-amanah"
        className="rise rounded-3xl border border-card-border bg-[linear-gradient(135deg,hsl(40_78%_98%),hsl(35_55%_94%))] p-5 sm:p-6 shadow-[0_12px_30px_-22px_hsl(200_30%_17%/.42)] space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-accent font-medium">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              Today’s Ramadan Amanah
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-card border border-card-border px-2.5 py-0.5 text-xs">
              {(() => { const Icon = PILLAR_ICON[spotlightAmanah.pillar]; return <Icon className="h-3 w-3 text-accent" aria-hidden />; })()}
              {spotlightAmanah.pillar}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {people.length > 1 && (
              <button
                type="button"
                data-testid="button-spotlight-switch-person"
                onClick={() => setPickerModal({
                  heading: 'Pair Today’s Ramadan Amanah with someone',
                  subtitle: spotlightAmanah.title,
                  circles: spotlightAmanah.circles,
                  onSelect: (person) => {
                    setSpotlightSelection((prev) => ({ ...prev, personId: person.id }));
                    setSpotlightCustomMessage(null);
                    closePicker();
                  },
                })}
                className="inline-flex items-center gap-1 rounded-full border border-card-border bg-card/85 px-2.5 py-1 text-xs hover:bg-secondary transition"
              >
                <UserPlus className="h-3 w-3" aria-hidden />
                Switch person
              </button>
            )}
            <button
              type="button"
              onClick={rotateSpotlight}
              data-testid="button-shuffle-spotlight"
              className="inline-flex items-center gap-1 rounded-full border border-card-border bg-card/85 px-2.5 py-1 text-xs hover:bg-secondary transition"
            >
              <Shuffle className="h-3 w-3" aria-hidden />
              Another pairing
            </button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0 flex-1">
            {spotlightPerson && spotlightTint && spotlightStatus && (
              <div data-testid="spotlight-paired-person" className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-muted-foreground">With</span>
                <span
                  className="inline-flex items-center rounded-full border px-2.5 py-0.5 font-medium"
                  style={{ borderColor: spotlightTint.edge, background: spotlightTint.fill, color: spotlightTint.ink }}
                >
                  {spotlightPerson.name}
                </span>
                <span className="text-muted-foreground">{spotlightPerson.roles[0] || spotlightPerson.branch}</span>
                <span className={cn('text-[10px] uppercase tracking-wider rounded-full px-2 py-0.5', spotlightStatus.cls)}>
                  {spotlightStatus.short}
                </span>
                <span className="text-muted-foreground">· {lastContactLabel(spotlightPerson.daysAgo)}</span>
              </div>
            )}
            <h3 className="font-display text-xl sm:text-2xl font-medium leading-snug" data-testid="text-featured-prompt-title">
              {spotlightAmanah.title}
            </h3>
            <p className="text-sm text-foreground/85 max-w-2xl leading-relaxed">
              {spotlightAmanah.prompt}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!!peopleLoadError || people.length === 0}
              data-testid="button-featured-log-checkin"
              onClick={() => {
                if (spotlightPerson) {
                  handleLogCheckInForPerson(spotlightPerson, 'Logged from Today’s Ramadan Amanah.');
                } else {
                  setPickerModal({
                    heading: 'Log a Ramadan check-in',
                    subtitle: spotlightAmanah.title,
                    circles: spotlightAmanah.circles,
                    onSelect: (person) => {
                      handleLogCheckInForPerson(person, 'Logged from Today’s Ramadan Amanah.');
                      closePicker();
                    },
                  });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-4 py-2 text-xs sm:text-sm font-medium hover:bg-primary/90 transition disabled:opacity-50"
            >
              <UserCheck className="h-4 w-4" aria-hidden />
              {spotlightPerson ? `Log Check-in (${firstNameOf(spotlightPerson)})` : 'Log Check-in'}
            </button>
            <button
              type="button"
              data-testid="button-featured-use-gratitude"
              onClick={() => openAsGratitude(
                renderReflectionStarter(spotlightAmanah.reflectionStarter, spotlightPerson),
                spotlightAmanah.pillar,
                spotlightAmanah.id,
                spotlightPerson,
              )}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-xs sm:text-sm hover:bg-secondary transition"
            >
              <BookHeart className="h-4 w-4 text-accent" aria-hidden />
              Save to Gratitude Journal
            </button>
            <button
              type="button"
              aria-expanded={spotlightMessageOpen}
              data-testid="button-toggle-spotlight-message"
              onClick={() => setSpotlightMessageOpen((o) => !o)}
              className="inline-flex items-center gap-1 rounded-full border border-card-border bg-card/80 px-3 py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden />
              {spotlightMessageOpen ? 'Hide message' : 'Message starter'}
            </button>
          </div>
        </div>

        {spotlightMessageOpen && (
          <div className="rounded-2xl border border-card-border/90 bg-card/90 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="spotlight-message-starter" className="text-xs font-medium text-muted-foreground">
                Warm message starter{spotlightPerson ? ` for ${firstNameOf(spotlightPerson)}` : ''} (editable)
              </label>
              <button
                type="button"
                data-testid="button-copy-spotlight-message"
                onClick={() => handleCopyMessage('spotlight', spotlightMessage)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition',
                  copiedId === 'spotlight'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background hover:bg-secondary',
                )}
              >
                {copiedId === 'spotlight' ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                {copiedId === 'spotlight' ? 'Copied' : 'Copy Message'}
              </button>
            </div>
            <textarea
              id="spotlight-message-starter"
              data-testid="input-spotlight-message"
              rows={2}
              value={spotlightMessage}
              onChange={(e) => setSpotlightCustomMessage(e.target.value)}
              className="w-full rounded-xl border border-input/80 bg-background/70 px-3 py-2 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
            />
          </div>
        )}
      </section>

      {/* CENTERPIECE: Ramadan Bonds Journey: Deen & Dunya */}
      <section
        aria-label="Ramadan Bonds Journey: Deen & Dunya"
        data-testid="section-ramadan-journey"
        className="rise rounded-3xl border border-card-border bg-card/95 p-6 sm:p-8 space-y-6 shadow-[0_14px_36px_-22px_hsl(200_30%_17%/.38)]"
      >
        <div className="space-y-2 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-accent font-medium">
            <MoonStar className="h-3.5 w-3.5" aria-hidden />
            Centerpiece · Unhurried & self-paced
          </span>
          <h3 className="font-display text-2xl sm:text-3xl font-medium">
            Ramadan Bonds Journey: Deen & Dunya
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Fourteen calm intentions spanning Remember, Appreciate, Reconnect, and Express. Pair someone from your circle, jot a private reflection, and move at your own pace—inclusive for Muslims and non-Muslims, never a religious ruling or obligation, with zero streaks or missed-day penalties.
          </p>
        </div>

        {/* Filter bar: Track pills + Status pills */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-1">
          <div role="group" aria-label="Filter Ramadan Bonds Journey by track" className="flex flex-wrap gap-2">
            {([
              { id: 'all', label: `All intentions (${RAMADAN_JOURNEY_STEPS.length})`, icon: Sparkles },
              { id: 'deen', label: `Deen: Heart & Kinship (${deenTotal})`, icon: MoonStar },
              { id: 'dunya', label: `Dunya: Everyday Care (${dunyaTotal})`, icon: Sun },
            ] as const).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                aria-pressed={trackFilter === id}
                data-testid={`button-challenge-track-${id}`}
                onClick={() => setTrackFilter(id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  trackFilter === id ? 'bg-primary border-primary text-primary-foreground' : 'bg-background/70 border-card-border hover:bg-secondary',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {label}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Filter Ramadan Bonds Journey by status" className="flex flex-wrap gap-1.5">
            {([
              { id: 'all', label: 'All' },
              { id: 'in_progress', label: `In Progress (${totalInProgress})` },
              { id: 'fulfilled', label: `Fulfilled (${totalDone})` },
            ] as const).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={statusFilter === id}
                data-testid={`button-journey-status-${id}`}
                onClick={() => setStatusFilter(id)}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  statusFilter === id
                    ? 'bg-accent border-accent text-accent-foreground'
                    : 'bg-background/70 border-card-border text-muted-foreground hover:text-foreground hover:bg-secondary',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visibleSteps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-card-border bg-background/50 p-8 text-center" data-testid="empty-journey-filter">
            <p className="font-display text-lg">
              {statusFilter === 'fulfilled'
                ? 'No intentions fulfilled in this track yet—take your time.'
                : 'Every intention in this view is already fulfilled.'}
            </p>
            <button
              type="button"
              onClick={() => { setTrackFilter('all'); setStatusFilter('all'); }}
              className="mt-3 rounded-full border border-border px-4 py-1.5 text-sm hover:bg-secondary"
            >
              Show all intentions
            </button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="list-ramadan-journey">
            {visibleSteps.map((step: RamadanJourneyStep) => {
              const done = progress.completedChallengeIds.includes(step.id);
              const TrackIcon = step.track === 'deen' ? MoonStar : Sun;
              const PillarIcon = PILLAR_ICON[step.pillar];
              const assignedId = progress.assignedPeople[step.id];
              const assignedPerson = assignedId ? byId.get(assignedId) ?? null : null;
              const assignedTint = assignedPerson ? BRANCH_TINT[assignedPerson.branch] : null;
              const noteValue = progress.stepNotes[step.id] ?? '';
              const noteOpen = !!openNoteIds[step.id] || noteValue.length > 0;

              return (
                <li
                  key={step.id}
                  data-testid={`card-challenge-${step.id}`}
                  className={cn(
                    'rounded-2xl border p-5 flex flex-col gap-3.5 transition',
                    done ? 'border-primary/40 bg-primary/[0.04]' : 'border-card-border bg-background/65',
                  )}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={done}
                      aria-label={`Mark "${step.title}" as fulfilled`}
                      data-testid={`checkbox-challenge-${step.id}`}
                      onClick={() => toggleJourneyStep(step, assignedPerson)}
                      className={cn(
                        'mt-0.5 h-5 w-5 rounded-full border grid place-items-center shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        done ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground/50 bg-card hover:border-primary',
                      )}
                    >
                      {done && <Check className="h-3 w-3" aria-hidden />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-1.5">
                        <span className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium',
                          step.track === 'deen' ? 'bg-[hsl(186_30%_88%)] text-primary' : 'bg-[hsl(44_65%_88%)] text-[hsl(36_55%_26%)]',
                        )}>
                          <TrackIcon className="h-3 w-3" aria-hidden />
                          {step.track === 'deen' ? 'Deen' : 'Dunya'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-muted-foreground">
                          <PillarIcon className="h-3 w-3 text-accent" aria-hidden />
                          {step.pillar}
                        </span>
                        {done && (
                          <span className="text-primary font-medium">· Fulfilled</span>
                        )}
                      </div>
                      <h4 className={cn('font-display text-lg font-medium leading-snug', done && 'opacity-85')}>
                        {step.title}
                      </h4>
                      <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                    </div>
                  </div>

                  {/* Person pairing row */}
                  <div className="pl-8 flex flex-wrap items-center gap-2 text-xs">
                    {assignedPerson && assignedTint ? (
                      <>
                        <span className="text-muted-foreground">Paired with</span>
                        <span
                          data-testid={`assigned-person-${step.id}`}
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium"
                          style={{ borderColor: assignedTint.edge, background: assignedTint.fill, color: assignedTint.ink }}
                        >
                          {assignedPerson.name}
                          {isDue(assignedPerson) && <span className="text-[9px] uppercase tracking-wider opacity-80">· Due</span>}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPickerModal({
                            heading: 'Change person for this intention',
                            subtitle: step.title,
                            circles: step.circles,
                            onSelect: (person) => {
                              assignStepPerson(step.id, person.id);
                              closePicker();
                            },
                          })}
                          className="text-muted-foreground hover:text-foreground underline underline-offset-2"
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          aria-label={`Clear assigned person for ${step.title}`}
                          onClick={() => assignStepPerson(step.id, undefined)}
                          className="rounded-full p-0.5 text-muted-foreground hover:bg-secondary"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={!!peopleLoadError || people.length === 0}
                        data-testid={`button-assign-person-${step.id}`}
                        onClick={() => setPickerModal({
                          heading: 'Assign someone from your circle',
                          subtitle: step.title,
                          circles: step.circles,
                          onSelect: (person) => {
                            assignStepPerson(step.id, person.id);
                            toast({ title: `Paired with ${person.name}`, description: step.title });
                            closePicker();
                          },
                        })}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-card/80 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition disabled:opacity-50"
                      >
                        <UserPlus className="h-3 w-3" aria-hidden />
                        Assign a person
                      </button>
                    )}

                    {!noteOpen && (
                      <button
                        type="button"
                        data-testid={`button-add-note-${step.id}`}
                        onClick={() => setOpenNoteIds((prev) => ({ ...prev, [step.id]: true }))}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-card/80 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition"
                      >
                        <NotebookPen className="h-3 w-3" aria-hidden />
                        Add private note
                      </button>
                    )}
                  </div>

                  {/* Private reflection / note directly on the intention */}
                  {noteOpen && (
                    <div className="pl-8 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor={`note-${step.id}`} className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                          <NotebookPen className="h-3 w-3 text-accent" aria-hidden />
                          Private reflection (saved only in this browser)
                        </label>
                        {noteValue.length === 0 && (
                          <button
                            type="button"
                            onClick={() => setOpenNoteIds((prev) => ({ ...prev, [step.id]: false }))}
                            className="text-[11px] text-muted-foreground hover:text-foreground"
                          >
                            Hide
                          </button>
                        )}
                      </div>
                      <textarea
                        id={`note-${step.id}`}
                        data-testid={`input-step-note-${step.id}`}
                        rows={2}
                        value={noteValue}
                        onChange={(e) => updateStepNote(step.id, e.target.value)}
                        placeholder="Jot a quiet thought, du‘a, or small detail you want to remember…"
                        className="w-full rounded-xl border border-input/80 bg-card/90 px-3 py-2 text-xs leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
                      />
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto pt-2 pl-8 border-t border-border/60 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!!peopleLoadError || people.length === 0}
                      data-testid={`button-challenge-checkin-${step.id}`}
                      onClick={() => {
                        if (assignedPerson) {
                          handleLogCheckInForPerson(assignedPerson, step.fulfilledMessage);
                          if (!done) toggleJourneyStep(step, assignedPerson);
                        } else {
                          setPickerModal({
                            heading: 'Log a check-in for this intention',
                            subtitle: step.title,
                            circles: step.circles,
                            onSelect: (person) => {
                              assignStepPerson(step.id, person.id);
                              handleLogCheckInForPerson(person, step.fulfilledMessage);
                              if (!done) toggleJourneyStep(step, person);
                              closePicker();
                            },
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-medium hover:bg-primary/20 transition disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      {assignedPerson ? `Log Check-in (${firstNameOf(assignedPerson)})` : 'Log Check-in'}
                    </button>
                    <button
                      type="button"
                      data-testid={`button-challenge-gratitude-${step.id}`}
                      onClick={() => openAsGratitude(
                        noteValue.trim() ? noteValue.trim() : renderReflectionStarter(step.reflectionStarter, assignedPerson),
                        step.pillar,
                        step.id,
                        assignedPerson,
                      )}
                      className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs hover:bg-secondary transition"
                    >
                      <BookHeart className="h-3.5 w-3.5 text-accent" aria-hidden />
                      Save to Gratitude Journal
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* SECONDARY COLLAPSIBLE SECTION: Connection Prompts & Warm Message Starters */}
      <section
        aria-label="Connection Prompts and Warm Message Starters"
        data-testid="section-connection-prompts"
        className="rounded-3xl border border-card-border bg-card/75 overflow-hidden"
      >
        <button
          type="button"
          aria-expanded={promptsOpen}
          data-testid="button-toggle-prompts-drawer"
          onClick={() => setPromptsOpen((o) => !o)}
          className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-secondary/40 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl font-medium">Connection Prompts & Warm Message Starters</h3>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs text-muted-foreground">
                {CONNECTION_PROMPTS.length} ready-to-send ideas
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Need words for a quick message? Expand to browse prompts by pillar or circle and copy a customizable greeting.
            </p>
          </div>
          <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium">
            {promptsOpen ? (
              <>
                Hide
                <ChevronUp className="h-4 w-4" aria-hidden />
              </>
            ) : (
              <>
                Browse prompts
                <ChevronDown className="h-4 w-4" aria-hidden />
              </>
            )}
          </span>
        </button>

        {promptsOpen && (
          <div className="px-6 pb-6 pt-2 border-t border-border/60 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div role="group" aria-label="Filter prompts by pillar" className="flex flex-wrap gap-2">
                {(['All', ...PILLARS] as const).map((p) => {
                  const Icon = p === 'All' ? null : PILLAR_ICON[p];
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={pillarFilter === p}
                      data-testid={`button-prompt-pillar-${p.toLowerCase()}`}
                      onClick={() => setPillarFilter(p)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        pillarFilter === p ? 'bg-primary border-primary text-primary-foreground' : 'bg-background/70 border-card-border hover:bg-secondary',
                      )}
                    >
                      {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
                      {p}
                    </button>
                  );
                })}
              </div>
              <select
                aria-label="Filter prompts by relationship circle"
                data-testid="select-prompt-circle"
                value={circleFilter}
                onChange={(e) => setCircleFilter(e.target.value as Branch | 'All')}
                className="self-start lg:self-auto rounded-full border border-card-border bg-background/85 px-3.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="All">All circles</option>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {filteredPrompts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-card-border bg-background/50 p-6 text-center">
                <p className="font-display text-lg">No prompts match that combination.</p>
                <button
                  type="button"
                  onClick={() => { setPillarFilter('All'); setCircleFilter('All'); }}
                  className="mt-3 rounded-full border border-border px-4 py-1.5 text-sm hover:bg-secondary"
                >
                  Show all prompts
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="list-prompts">
                {filteredPrompts.map((item: ConnectionPrompt) => {
                  const Icon = PILLAR_ICON[item.pillar];
                  const done = progress.completedPromptIds.includes(item.id);
                  const suggested = suggestPeopleForCircles(people, item.circles, 2);
                  const selectedId = promptPersonIds[item.id];
                  const activePerson = (selectedId && byId.get(selectedId)) || suggested[0] || null;
                  const messageText = promptCustomMessages[item.id] ?? renderMessageStarter(item.messageTemplate, activePerson);
                  const isCopied = copiedId === item.id;

                  return (
                    <li
                      key={item.id}
                      data-testid={`card-prompt-${item.id}`}
                      className={cn(
                        'rounded-2xl border bg-background/70 p-4 flex flex-col gap-3 transition',
                        done ? 'border-primary/35 bg-primary/[0.03]' : 'border-card-border',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs">
                            <Icon className="h-3 w-3 text-accent" aria-hidden />
                            {item.pillar}
                          </span>
                          <span className="text-xs text-muted-foreground">{item.roleHint}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePromptDone(item.id)}
                          aria-pressed={done}
                          data-testid={`button-toggle-prompt-${item.id}`}
                          className={cn(
                            'shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition',
                            done ? 'bg-primary/15 text-primary font-medium' : 'text-muted-foreground hover:bg-secondary',
                          )}
                        >
                          {done ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <Circle className="h-3.5 w-3.5" aria-hidden />}
                          {done ? 'Tried' : 'Mark tried'}
                        </button>
                      </div>

                      <div>
                        <h4 className="font-display text-base font-medium">{item.title}</h4>
                        <p className="text-xs text-foreground/80 mt-1 leading-relaxed">{item.prompt}</p>
                      </div>

                      {people.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground">For:</span>
                          {suggested.map((person) => {
                            const tint = BRANCH_TINT[person.branch];
                            const isSelected = activePerson?.id === person.id;
                            return (
                              <button
                                key={person.id}
                                type="button"
                                onClick={() => {
                                  setPromptPersonIds((prev) => ({ ...prev, [item.id]: person.id }));
                                  setPromptCustomMessages((prev) => {
                                    const next = { ...prev };
                                    delete next[item.id];
                                    return next;
                                  });
                                }}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition',
                                  isSelected ? 'font-medium ring-2 ring-primary/35' : 'opacity-80 hover:opacity-100',
                                )}
                                style={{ borderColor: tint.edge, background: tint.fill, color: tint.ink }}
                              >
                                {person.name}
                              </button>
                            );
                          })}
                          {people.length > suggested.length && (
                            <button
                              type="button"
                              onClick={() => setPickerModal({
                                heading: 'Choose someone for this prompt',
                                subtitle: item.title,
                                circles: item.circles,
                                onSelect: (person) => {
                                  setPromptPersonIds((prev) => ({ ...prev, [item.id]: person.id }));
                                  setPromptCustomMessages((prev) => {
                                    const next = { ...prev };
                                    delete next[item.id];
                                    return next;
                                  });
                                  closePicker();
                                },
                              })}
                              className="rounded-full border border-dashed border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-secondary transition"
                            >
                              + Other
                            </button>
                          )}
                        </div>
                      )}

                      <div className="rounded-xl border border-border/80 bg-card/85 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Message starter{activePerson ? ` for ${firstNameOf(activePerson)}` : ''}
                          </span>
                          <button
                            type="button"
                            data-testid={`button-copy-prompt-${item.id}`}
                            onClick={() => handleCopyMessage(item.id, messageText)}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition',
                              isCopied
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border bg-background hover:bg-secondary',
                            )}
                          >
                            {isCopied ? <Check className="h-3 w-3" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />}
                            {isCopied ? 'Copied' : 'Copy Message'}
                          </button>
                        </div>
                        <textarea
                          aria-label={`Editable message starter for ${item.title}`}
                          data-testid={`input-message-${item.id}`}
                          rows={2}
                          value={messageText}
                          onChange={(e) => setPromptCustomMessages((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          className="w-full rounded-lg border border-input/70 bg-background/70 px-2.5 py-1.5 text-xs leading-relaxed text-foreground/90 focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
                        />
                      </div>

                      <div className="mt-auto pt-2 border-t border-border/60 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={!!peopleLoadError || people.length === 0}
                          data-testid={`button-prompt-checkin-${item.id}`}
                          onClick={() => {
                            if (activePerson) {
                              handleLogCheckInForPerson(activePerson);
                            } else {
                              setPickerModal({
                                heading: 'Log a check-in',
                                subtitle: item.title,
                                circles: item.circles,
                                onSelect: (person) => {
                                  handleLogCheckInForPerson(person);
                                  closePicker();
                                },
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-xs font-medium hover:bg-primary/20 transition disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" aria-hidden />
                          {activePerson ? `Log Check-in (${firstNameOf(activePerson)})` : 'Log Check-in'}
                        </button>
                        <button
                          type="button"
                          data-testid={`button-prompt-gratitude-${item.id}`}
                          onClick={() => openAsGratitude(
                            renderReflectionStarter(item.reflectionStarter, activePerson),
                            item.pillar,
                            item.id,
                            activePerson,
                          )}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs hover:bg-secondary transition"
                        >
                          <BookHeart className="h-3 w-3 text-accent" aria-hidden />
                          Save to Gratitude Journal
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Lightweight Person Picker Modal */}
      {pickerModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pickerModal.heading}
          data-testid="dialog-prompt-checkin"
          className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={closePicker}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-card-border bg-card p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-medium">{pickerModal.heading}</h3>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{pickerModal.subtitle}</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={closePicker}
                className="rounded-full p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-input bg-background/70 px-3.5 py-2 text-sm">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
              <input
                type="text"
                autoFocus
                data-testid="input-prompt-checkin-search"
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Search by name, role, or circle…"
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </div>

            <ul className="max-h-72 overflow-y-auto divide-y divide-border/60 rounded-2xl border border-card-border">
              {pickerCandidates.length === 0 ? (
                <li className="p-4 text-center text-sm text-muted-foreground">No matching people found.</li>
              ) : (
                pickerCandidates.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      data-testid={`button-pick-checkin-${p.id}`}
                      onClick={() => pickerModal.onSelect(p)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-secondary/70 flex items-center justify-between gap-2 transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{p.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {p.roles.join(' · ') || p.branch} · {lastContactLabel(p.daysAgo)}
                        </p>
                      </div>
                      {isDue(p) && (
                        <span className="shrink-0 text-[10px] uppercase tracking-wider rounded-full bg-accent text-accent-foreground px-2 py-0.5">
                          Due
                        </span>
                      )}
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
