import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import {
  AlertTriangle, BookHeart, Brain, Check, Compass, Heart, MessageCircleHeart, MoonStar,
  NotebookPen, RefreshCw, Search, Sparkles, Sun, UserPlus, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePeople } from '@/hooks/use-people';
import { useToast } from '@/hooks/use-toast';
import { isDue, lastContactLabel, type Person } from '@/lib/people';
import { BRANCH_TINT } from '@/lib/tree-export';
import { saveGratitudeDraft, type Pillar } from '@/lib/gratitude';
import { AMANAH_DATA_IMPORTED_EVENT } from '@/lib/backup';
import {
  assignPersonToStep, emptyProgress, filterJourneySteps, getJourneySteps, loadPromptsProgress, PROMPTS_PROGRESS_KEY,
  removePersonFromStep, renderReflectionStarter, savePromptsProgress, setStepNote,
  toggleProgressId, type ChallengeTrack, type JourneyMode, type JourneyStatusFilter, type PromptsProgress, type RamadanJourneyStep,
} from '@/lib/prompts';

const PILLAR_ICON: Record<Pillar, typeof Heart> = {
  Remember: Brain,
  Appreciate: Heart,
  Reconnect: RefreshCw,
  Express: MessageCircleHeart,
};

interface AssignmentDialogState {
  step: RamadanJourneyStep;
  selectedIds: string[];
}

export default function PromptsPage() {
  const { people, loadError: peopleLoadError, logCheckIn } = usePeople();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [initial] = useState(loadPromptsProgress);
  const [progress, setProgress] = useState<PromptsProgress>(initial.status === 'ok' ? initial.progress : emptyProgress());
  const [loadError, setLoadError] = useState<string | null>(initial.status === 'corrupt' ? initial.error : null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [trackFilter, setTrackFilter] = useState<ChallengeTrack | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<JourneyStatusFilter>('all');
  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});
  const [assignmentDialog, setAssignmentDialog] = useState<AssignmentDialogState | null>(null);
  const [peopleSearch, setPeopleSearch] = useState('');

  const mode: JourneyMode = progress.journeyMode === 'year_round' ? 'year_round' : 'ramadan';
  const isYearRound = mode === 'year_round';
  const activeSteps = useMemo(() => getJourneySteps(mode), [mode]);

  const setJourneyMode = (nextMode: JourneyMode) => {
    if (loadError || nextMode === mode) return;
    setProgress((prev) => ({ ...prev, journeyMode: nextMode }));
    setTrackFilter('all');
    setStatusFilter('all');
  };

  useEffect(() => {
    const prevTitle = document.title;
    const desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = desc?.content;
    document.title = isYearRound ? 'Year-Round Bonds Journey · Amanah' : 'Ramadan Bonds Journey · Amanah';
    if (desc) {
      desc.content = isYearRound
        ? 'Unhurried year-round intentions grounded in trust (amanah), gratitude, gentleness, and caring for family and neighbors—open to everyone, saved privately in this browser.'
        : 'Live Ramadan intentionally through the Ramadan Bonds Journey across Deen and Dunya, with multiple people paired to each intention and private reflections saved in this browser.';
    }
    return () => {
      document.title = prevTitle;
      if (desc && prevDesc !== undefined) desc.content = prevDesc;
    };
  }, [isYearRound]);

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
    const onImported = () => {
      const loaded = loadPromptsProgress();
      if (loaded.status === 'corrupt') {
        setLoadError(loaded.error);
        return;
      }
      setLoadError(null);
      setSaveError(null);
      setProgress(loaded.progress);
      setTrackFilter('all');
      setStatusFilter('all');
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
    };
  }, [saveError]);

  const peopleById = useMemo(() => new Map(people.map((person) => [person.id, person])), [people]);
  const visibleSteps = useMemo(
    () => filterJourneySteps(activeSteps, { track: trackFilter, status: statusFilter }, progress.completedChallengeIds),
    [activeSteps, trackFilter, statusFilter, progress.completedChallengeIds],
  );
  const peopleMatches = useMemo(() => {
    const q = peopleSearch.trim().toLocaleLowerCase();
    const preferred = assignmentDialog?.step.circles ?? [];
    return [...people]
      .filter((person) => !q || [person.name, person.branch, ...person.roles].some((value) => value.toLocaleLowerCase().includes(q)))
      .sort((a, b) => {
        const aMatch = preferred.includes(a.branch) ? 0 : 1;
        const bMatch = preferred.includes(b.branch) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        const aDue = isDue(a) ? 0 : 1;
        const bDue = isDue(b) ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
        return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      });
  }, [people, peopleSearch, assignmentDialog]);

  const deenTotal = activeSteps.filter((step) => step.track === 'deen').length;
  const deenDone = activeSteps.filter((step) => step.track === 'deen' && progress.completedChallengeIds.includes(step.id)).length;
  const dunyaTotal = activeSteps.filter((step) => step.track === 'dunya').length;
  const dunyaDone = activeSteps.filter((step) => step.track === 'dunya' && progress.completedChallengeIds.includes(step.id)).length;
  const totalDone = deenDone + dunyaDone;
  const totalInProgress = activeSteps.length - totalDone;

  const trackLabels = isYearRound
    ? { deen: 'Heart & Principles', deenShort: 'Principles', dunya: 'Everyday Care', dunyaShort: 'Everyday Care' }
    : { deen: 'Deen: Heart & Kinship', deenShort: 'Deen', dunya: 'Dunya: Everyday Care', dunyaShort: 'Dunya' };

  const toggleJourneyStep = (step: RamadanJourneyStep) => {
    if (loadError) return;
    const willFulfill = !progress.completedChallengeIds.includes(step.id);
    setProgress((prev) => ({
      ...prev,
      completedChallengeIds: toggleProgressId(prev.completedChallengeIds, step.id),
    }));
    if (willFulfill) {
      toast({
        title: isYearRound ? 'Intention fulfilled' : 'Ramadan intention fulfilled',
        description: step.fulfilledMessage,
      });
    }
  };

  const saveAssignments = () => {
    if (!assignmentDialog || loadError) return;
    setProgress((prev) => {
      let assignedPeople = prev.assignedPeople;
      const desired = new Set(assignmentDialog.selectedIds);
      const current = prev.assignedPeople[assignmentDialog.step.id] ?? [];
      for (const personId of current) {
        if (!desired.has(personId)) assignedPeople = removePersonFromStep(assignedPeople, assignmentDialog.step.id, personId);
      }
      for (const personId of desired) {
        if (!current.includes(personId)) assignedPeople = assignPersonToStep(assignedPeople, assignmentDialog.step.id, personId);
      }
      return { ...prev, assignedPeople };
    });
    toast({
      title: assignmentDialog.selectedIds.length
        ? `${assignmentDialog.selectedIds.length} ${assignmentDialog.selectedIds.length === 1 ? 'person' : 'people'} paired`
        : 'People removed from this intention',
      description: 'You can pair the same person with other intentions too.',
    });
    setAssignmentDialog(null);
    setPeopleSearch('');
  };

  const updateNote = (stepId: string, note: string) => {
    if (loadError) return;
    setProgress((prev) => ({ ...prev, stepNotes: setStepNote(prev.stepNotes, stepId, note) }));
  };

  const logCheckInFor = (person: Person) => {
    if (peopleLoadError) return;
    logCheckIn(person.id);
    toast({ title: `Checked in with ${person.name}`, description: 'Logged for today in My People.' });
  };

  const saveReflection = (step: RamadanJourneyStep, person?: Person | null) => {
    const note = progress.stepNotes[step.id]?.trim();
    saveGratitudeDraft({
      text: note || renderReflectionStarter(step.reflectionStarter, person),
      pillar: step.pillar,
      personId: person?.id,
      promptId: step.id,
    });
    navigate('/gratitude');
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="rise flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Journey mode"
          className="inline-flex self-start rounded-full border border-card-border bg-card/90 p-1 shadow-[0_2px_10px_-6px_hsl(200_30%_17%/.25)]"
        >
          <button
            type="button"
            aria-pressed={!isYearRound}
            data-testid="button-mode-ramadan"
            onClick={() => setJourneyMode('ramadan')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              !isYearRound ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <MoonStar className="h-3.5 w-3.5" aria-hidden />
            Ramadan Mode
          </button>
          <button
            type="button"
            aria-pressed={isYearRound}
            data-testid="button-mode-year-round"
            onClick={() => setJourneyMode('year_round')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isYearRound ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden />
            Year-Round Mode
          </button>
        </div>
        <p className="text-xs text-muted-foreground">
          {isYearRound
            ? 'Core principles of amanah for every season—switch back to Ramadan Mode anytime.'
            : 'Focused on Ramadan—switch to Year-Round Mode for the rest of the year.'}
        </p>
      </div>

      <header className="rise flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-accent font-medium">
            {isYearRound ? <Compass className="h-3.5 w-3.5" aria-hidden /> : <MoonStar className="h-3.5 w-3.5" aria-hidden />}
            Unhurried & self-paced
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight mt-1" data-testid="heading-journey-mode">
            {isYearRound ? 'Year-Round Bonds Journey: Living Amanah' : 'Ramadan Bonds Journey: Deen & Dunya'}
          </h2>
          <p className="text-muted-foreground mt-1 max-w-3xl leading-relaxed">
            {isYearRound
              ? 'Twelve calm intentions grounded in core Islamic values—honoring trust (amanah), sincere gratitude, keeping one’s word, gentleness, and caring for family and neighbors. Open and welcoming for Muslims and non-Muslims alike, with zero streaks or rulings.'
              : 'Fourteen calm intentions across Remember, Appreciate, Reconnect, and Express. Pair one intention with several people, jot a private reflection, and move at your own pace. Welcoming for Muslims and non-Muslims; these are personal ideas, not religious rulings or obligations.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs shrink-0">
          <div className="rounded-2xl border border-card-border bg-card/80 px-3.5 py-2">
            <span className="text-muted-foreground">{trackLabels.deen}</span>
            <p className="font-medium text-foreground mt-0.5 tabular-nums" data-testid="text-deen-progress">{deenDone} of {deenTotal} fulfilled</p>
          </div>
          <div className="rounded-2xl border border-card-border bg-card/80 px-3.5 py-2">
            <span className="text-muted-foreground">{trackLabels.dunya}</span>
            <p className="font-medium text-foreground mt-0.5 tabular-nums" data-testid="text-dunya-progress">{dunyaDone} of {dunyaTotal} fulfilled</p>
          </div>
        </div>
      </header>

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

      <section
        aria-label="Ramadan Bonds Journey intentions"
        data-testid="section-ramadan-journey"
        className="rise rounded-3xl border border-card-border bg-card/95 p-5 sm:p-7 space-y-5 shadow-[0_14px_36px_-22px_hsl(200_30%_17%/.38)]"
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div role="group" aria-label="Filter intentions by track" className="flex flex-wrap gap-2">
            {([
              { id: 'all', label: `All intentions (${activeSteps.length})`, icon: Sparkles },
              { id: 'deen', label: `${trackLabels.deen} (${deenTotal})`, icon: isYearRound ? Compass : MoonStar },
              { id: 'dunya', label: `${trackLabels.dunya} (${dunyaTotal})`, icon: Sun },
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
          <div role="group" aria-label="Filter intentions by status" className="flex flex-wrap gap-1.5">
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
              const TrackIcon = step.track === 'deen' ? (isYearRound ? Compass : MoonStar) : Sun;
              const PillarIcon = PILLAR_ICON[step.pillar];
              const assignedIds = progress.assignedPeople[step.id] ?? [];
              const assigned = assignedIds.map((id) => peopleById.get(id)).filter((p): p is Person => !!p);
              const assignedSet = new Set(assignedIds);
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
                      onClick={() => toggleJourneyStep(step)}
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
                          {step.track === 'deen' ? trackLabels.deenShort : trackLabels.dunyaShort}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-muted-foreground">
                          <PillarIcon className="h-3 w-3 text-accent" aria-hidden />
                          {step.pillar}
                        </span>
                        {done && <span className="text-primary font-medium">· Fulfilled</span>}
                      </div>
                      <h3 className="font-display text-lg font-medium leading-snug">{step.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                    </div>
                  </div>

                  <div className="pl-8 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">
                      {assigned.length ? `Paired with ${assigned.length} ${assigned.length === 1 ? 'person' : 'people'}` : 'No one paired yet'}
                    </span>
                    <button
                      type="button"
                      disabled={!!peopleLoadError || people.length === 0}
                      data-testid={`button-assign-person-${step.id}`}
                      onClick={() => {
                        setAssignmentDialog({ step, selectedIds: [...assignedIds] });
                        setPeopleSearch('');
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-card/80 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition disabled:opacity-50"
                    >
                      <UserPlus className="h-3 w-3" aria-hidden />
                      {assigned.length ? 'Manage people' : 'Assign people'}
                    </button>
                  </div>

                  {assigned.length > 0 && (
                    <ul className="pl-8 space-y-2" aria-label={`People assigned to ${step.title}`}>
                      {assigned.map((person) => {
                        const tint = BRANCH_TINT[person.branch];
                        return (
                          <li key={person.id} data-testid={`assigned-person-${step.id}-${person.id}`} className="flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-card/75 px-2.5 py-2">
                            <span
                              className="inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium"
                              style={{ borderColor: tint.edge, background: tint.fill, color: tint.ink }}
                            >
                              {person.name}
                              {isDue(person) && <span className="ml-1 text-[9px] uppercase tracking-wider opacity-80">· Due</span>}
                            </span>
                            <span className="text-[10px] text-muted-foreground hidden sm:inline">
                              {person.roles[0] || person.branch} · {lastContactLabel(person.daysAgo)}
                            </span>
                            <div className="flex items-center gap-1 ml-auto">
                              <button
                                type="button"
                                disabled={!!peopleLoadError}
                                data-testid={`button-checkin-${step.id}-${person.id}`}
                                onClick={() => logCheckInFor(person)}
                                className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-[11px] font-medium hover:bg-primary/20 disabled:opacity-50"
                              >
                                <Check className="h-3 w-3" aria-hidden />
                                Log Check-in
                              </button>
                              <button
                                type="button"
                                data-testid={`button-gratitude-${step.id}-${person.id}`}
                                onClick={() => saveReflection(step, person)}
                                className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] hover:bg-secondary"
                              >
                                <BookHeart className="h-3 w-3 text-accent" aria-hidden />
                                Gratitude note
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {!noteOpen && (
                    <div className="pl-8">
                      <button
                        type="button"
                        data-testid={`button-add-note-${step.id}`}
                        onClick={() => setOpenNoteIds((prev) => ({ ...prev, [step.id]: true }))}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-border bg-card/80 px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground hover:bg-secondary transition"
                      >
                        <NotebookPen className="h-3 w-3" aria-hidden />
                        Add private note
                      </button>
                    </div>
                  )}

                  {noteOpen && (
                    <div className="pl-8 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor={`note-${step.id}`} className="text-[11px] font-medium text-muted-foreground flex items-center gap-1">
                          <NotebookPen className="h-3 w-3 text-accent" aria-hidden />
                          Private reflection · saved only in this browser
                        </label>
                        {!noteValue && (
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
                        onChange={(e) => updateNote(step.id, e.target.value)}
                        placeholder="Jot a quiet thought, du‘a, or small detail you want to remember…"
                        className="w-full rounded-xl border border-input/80 bg-card/90 px-3 py-2 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring/40 resize-y"
                      />
                    </div>
                  )}

                  <div className="mt-auto pt-2 pl-8 border-t border-border/60 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!!peopleLoadError || assigned.length === 0}
                      data-testid={`button-challenge-checkin-${step.id}`}
                      onClick={() => assigned.forEach(logCheckInFor)}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-medium hover:bg-primary/20 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      {assigned.length > 1 ? `Log Check-in for all (${assigned.length})` : 'Log Check-in'}
                    </button>
                    {assigned.length <= 1 && (
                      <button
                        type="button"
                        data-testid={`button-challenge-gratitude-${step.id}`}
                        onClick={() => saveReflection(step, assigned[0] ?? null)}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5 text-xs hover:bg-secondary"
                      >
                        <BookHeart className="h-3.5 w-3.5 text-accent" aria-hidden />
                        Save to Gratitude Journal
                      </button>
                    )}
                  </div>
                  {assigned.length > 1 && (
                    <p className="pl-8 -mt-2 text-[10px] text-muted-foreground">
                      Use each person’s Gratitude note button above to save a reflection linked to that person.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {assignmentDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Assign people to ${assignmentDialog.step.title}`}
          data-testid="dialog-assign-people"
          className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setAssignmentDialog(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-card-border bg-card p-5 shadow-xl space-y-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-medium">Pair people with this intention</h3>
                <p className="text-sm text-muted-foreground mt-0.5">{assignmentDialog.step.title}</p>
                <p className="text-xs text-muted-foreground mt-1">Select as many people as you like. The same person can be paired with other intentions.</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setAssignmentDialog(null)} className="rounded-full p-1 text-muted-foreground hover:bg-secondary">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-input bg-background/70 px-3.5 py-2 text-sm">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" aria-hidden />
              <input
                type="search"
                autoFocus
                data-testid="input-assignment-search"
                value={peopleSearch}
                onChange={(event) => setPeopleSearch(event.target.value)}
                placeholder="Search by name, role, or circle…"
                className="w-full bg-transparent outline-none placeholder:text-muted-foreground"
              />
            </div>

            <ul className="max-h-80 overflow-y-auto divide-y divide-border/60 rounded-2xl border border-card-border">
              {peopleMatches.length === 0 ? (
                <li className="p-4 text-center text-sm text-muted-foreground">No matching people found.</li>
              ) : peopleMatches.map((person) => {
                const selected = assignmentDialog.selectedIds.includes(person.id);
                const tint = BRANCH_TINT[person.branch];
                return (
                  <li key={person.id}>
                    <label className="flex items-center gap-3 px-3.5 py-3 hover:bg-secondary/60 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid={`checkbox-assign-person-${person.id}`}
                        checked={selected}
                        onChange={() => setAssignmentDialog((current) => {
                          if (!current) return current;
                          const next = current.selectedIds.includes(person.id)
                            ? current.selectedIds.filter((id) => id !== person.id)
                            : [...current.selectedIds, person.id];
                          return { ...current, selectedIds: next };
                        })}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium truncate">{person.name}</span>
                        <span className="block text-xs text-muted-foreground truncate">
                          {person.roles.join(' · ') || person.branch} · {lastContactLabel(person.daysAgo)}
                        </span>
                      </span>
                      {isDue(person) && <span className="text-[10px] uppercase tracking-wider rounded-full bg-accent text-accent-foreground px-2 py-0.5">Due</span>}
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: tint.edge }} aria-hidden />
                    </label>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">{assignmentDialog.selectedIds.length} selected</span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setAssignmentDialog(null)} className="rounded-full border border-border px-4 py-2 text-sm hover:bg-secondary">
                  Cancel
                </button>
                <button type="button" data-testid="button-save-assignments" onClick={saveAssignments} className="rounded-full bg-primary text-primary-foreground px-5 py-2 text-sm font-medium hover:bg-primary/90">
                  Save people
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
