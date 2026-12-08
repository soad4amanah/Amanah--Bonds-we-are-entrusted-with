import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import {
  AlertTriangle, BookHeart, Brain, Check, CheckCircle2, Circle, Heart, MessageCircleHeart, MoonStar,
  RefreshCw, Search, Shuffle, Sparkles, Sun, UserCheck, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePeople } from '@/hooks/use-people';
import { useToast } from '@/hooks/use-toast';
import { BRANCHES, isDue, lastContactLabel, type Branch, type Person } from '@/lib/people';
import { PILLARS, saveGratitudeDraft, type Pillar } from '@/lib/gratitude';
import {
  CONNECTION_PROMPTS, emptyProgress, filterPrompts, loadPromptsProgress, pickGentlePrompt,
  PRE_RAMADAN_STEPS, PROMPTS_PROGRESS_KEY, savePromptsProgress, toggleProgressId,
  type ChallengeTrack, type ConnectionPrompt, type PreRamadanStep, type PromptsProgress,
} from '@/lib/prompts';

const PILLAR_ICON: Record<Pillar, typeof Heart> = {
  Remember: Brain,
  Appreciate: Heart,
  Reconnect: RefreshCw,
  Express: MessageCircleHeart,
};

interface CheckInTarget {
  title: string;
  circles: Branch[];
  onDone?: () => void;
}

export default function PromptsPage() {
  const { people, loadError: peopleLoadError, logCheckIn } = usePeople();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  // Progress state
  const [initial] = useState(loadPromptsProgress);
  const [progress, setProgress] = useState<PromptsProgress>(initial.status === 'ok' ? initial.progress : emptyProgress());
  const [loadError, setLoadError] = useState<string | null>(initial.status === 'corrupt' ? initial.error : null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Prompt filters + spotlight
  const [pillarFilter, setPillarFilter] = useState<Pillar | 'All'>('All');
  const [circleFilter, setCircleFilter] = useState<Branch | 'All'>('All');
  const [featuredId, setFeaturedId] = useState<string>(CONNECTION_PROMPTS[0].id);

  // Pre-Ramadan track filter
  const [trackFilter, setTrackFilter] = useState<ChallengeTrack | 'all'>('all');

  // Lightweight person picker modal for "Log check-in for..."
  const [checkInTarget, setCheckInTarget] = useState<CheckInTarget | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');

  useEffect(() => {
    const prevTitle = document.title;
    const desc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const prevDesc = desc?.content;
    document.title = 'Connection Prompts & Pre-Ramadan · Amanah';
    if (desc) desc.content = 'Gentle connection prompts across Remember, Appreciate, Reconnect, and Express, plus a self-paced Pre-Ramadan preparation guide for deen and dunya.';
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

  const filteredPrompts = useMemo(
    () => filterPrompts(CONNECTION_PROMPTS, { pillar: pillarFilter, circle: circleFilter }),
    [pillarFilter, circleFilter],
  );

  const featuredPrompt: ConnectionPrompt | null = useMemo(() => {
    if (filteredPrompts.length === 0) return null;
    return filteredPrompts.find((p) => p.id === featuredId) ?? filteredPrompts[0];
  }, [filteredPrompts, featuredId]);

  const shufflePrompt = () => {
    const next = pickGentlePrompt(filteredPrompts, featuredPrompt?.id);
    if (next) setFeaturedId(next.id);
  };

  const visibleSteps = useMemo(
    () => (trackFilter === 'all' ? PRE_RAMADAN_STEPS : PRE_RAMADAN_STEPS.filter((s) => s.track === trackFilter)),
    [trackFilter],
  );

  const deenDone = PRE_RAMADAN_STEPS.filter((s) => s.track === 'deen' && progress.completedChallengeIds.includes(s.id)).length;
  const deenTotal = PRE_RAMADAN_STEPS.filter((s) => s.track === 'deen').length;
  const dunyaDone = PRE_RAMADAN_STEPS.filter((s) => s.track === 'dunya' && progress.completedChallengeIds.includes(s.id)).length;
  const dunyaTotal = PRE_RAMADAN_STEPS.filter((s) => s.track === 'dunya').length;

  const togglePromptDone = (id: string) => {
    if (loadError) return;
    setProgress((prev) => ({ ...prev, completedPromptIds: toggleProgressId(prev.completedPromptIds, id) }));
  };

  const toggleChallengeDone = (id: string) => {
    if (loadError) return;
    setProgress((prev) => ({ ...prev, completedChallengeIds: toggleProgressId(prev.completedChallengeIds, id) }));
  };

  const openAsGratitude = (starter: string, pillar: Pillar, promptId: string) => {
    saveGratitudeDraft({ text: starter, pillar, promptId });
    navigate('/gratitude');
  };

  const pickerCandidates = useMemo(() => {
    const q = pickerQuery.trim().toLocaleLowerCase();
    const circles = checkInTarget?.circles ?? [];
    return [...people]
      .filter((p) => !q || [p.name, p.branch, ...p.roles].some((v) => v.toLocaleLowerCase().includes(q)))
      .sort((a, b) => {
        const aMatch = circles.includes(a.branch) ? 0 : 1;
        const bMatch = circles.includes(b.branch) ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        const aDue = isDue(a) ? 0 : 1;
        const bDue = isDue(b) ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
        return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
      });
  }, [people, pickerQuery, checkInTarget]);

  const handleConfirmCheckIn = (person: Person) => {
    logCheckIn(person.id);
    checkInTarget?.onDone?.();
    setCheckInTarget(null);
    setPickerQuery('');
    toast({ title: `Checked in with ${person.name}`, description: 'Logged for today.' });
  };

  return (
    <div className="mt-6 space-y-10">
      {/* Header */}
      <div className="rise flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight flex items-center gap-2.5">
            <Sparkles className="h-7 w-7 text-accent shrink-0" aria-hidden />
            Connection Prompts & Pre-Ramadan
          </h2>
          <p className="text-muted-foreground mt-1 max-w-2xl">
            Gentle ideas for what to say when you don't know where to begin, alongside an optional, self-paced Pre-Ramadan preparation guide.
          </p>
        </div>
        <button
          type="button"
          onClick={shufflePrompt}
          disabled={filteredPrompts.length <= 1}
          data-testid="button-pick-gentle-prompt"
          className="self-start md:self-auto inline-flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-5 py-2.5 text-sm font-medium hover:bg-primary/90 active:scale-[0.98] transition disabled:opacity-50"
        >
          <Shuffle className="h-4 w-4" aria-hidden />
          Pick a Gentle Prompt
        </button>
      </div>

      {loadError && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3 text-sm">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          <p className="flex-1">Saved prompt checkmarks could not be read ({loadError}).</p>
          <button type="button" onClick={() => { setLoadError(null); setProgress(emptyProgress()); }} className="rounded-full border border-border px-3 py-1.5 hover:bg-secondary">Start fresh</button>
        </div>
      )}
      {saveError && (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive shrink-0" aria-hidden />
          Couldn't save progress to this browser ({saveError}).
        </div>
      )}

      {/* Spotlight card: Pick a Gentle Prompt */}
      {featuredPrompt && (
        <section
          aria-label="Featured gentle prompt"
          data-testid="card-featured-prompt"
          className="rise rounded-3xl border border-card-border bg-[linear-gradient(135deg,hsl(40_75%_98%),hsl(36_55%_94%))] p-6 sm:p-7 shadow-[0_14px_34px_-22px_hsl(200_30%_17%/.45)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase tracking-[0.18em] text-accent font-medium">Gentle prompt</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-card border border-card-border px-2.5 py-0.5 text-xs">
                {(() => { const Icon = PILLAR_ICON[featuredPrompt.pillar]; return <Icon className="h-3 w-3 text-accent" aria-hidden />; })()}
                {featuredPrompt.pillar}
              </span>
              <span className="text-xs text-muted-foreground">{featuredPrompt.roleHint}</span>
            </div>
            <button
              type="button"
              onClick={shufflePrompt}
              disabled={filteredPrompts.length <= 1}
              data-testid="button-shuffle-spotlight"
              className="inline-flex items-center gap-1.5 rounded-full border border-card-border bg-card/80 px-3 py-1 text-xs hover:bg-secondary transition disabled:opacity-50"
            >
              <Shuffle className="h-3 w-3" aria-hidden />
              Another idea
            </button>
          </div>

          <h3 className="font-display text-2xl sm:text-3xl font-medium mt-3 leading-snug" data-testid="text-featured-prompt-title">
            {featuredPrompt.title}
          </h3>
          <p className="text-base sm:text-lg text-foreground/90 mt-2 max-w-3xl leading-relaxed">
            {featuredPrompt.prompt}
          </p>
          <p className="text-xs text-muted-foreground mt-2">{featuredPrompt.tip}</p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="button-featured-use-gratitude"
              onClick={() => openAsGratitude(featuredPrompt.reflectionStarter, featuredPrompt.pillar, featuredPrompt.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:bg-primary/90 transition"
            >
              <BookHeart className="h-4 w-4" aria-hidden />
              Use as Gratitude Note
            </button>
            <button
              type="button"
              disabled={!!peopleLoadError || people.length === 0}
              data-testid="button-featured-log-checkin"
              onClick={() => setCheckInTarget({ title: featuredPrompt.title, circles: featuredPrompt.circles })}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm hover:bg-secondary transition disabled:opacity-50"
            >
              <UserCheck className="h-4 w-4" aria-hidden />
              Log Check-in for someone
            </button>
            <button
              type="button"
              onClick={() => togglePromptDone(featuredPrompt.id)}
              data-testid="button-featured-toggle-done"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition',
                progress.completedPromptIds.includes(featuredPrompt.id)
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-card-border bg-card/70 text-muted-foreground hover:text-foreground',
              )}
            >
              {progress.completedPromptIds.includes(featuredPrompt.id) ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}
              {progress.completedPromptIds.includes(featuredPrompt.id) ? 'Tried' : 'Mark tried'}
            </button>
          </div>
        </section>
      )}

      {/* Connection Prompts Browser */}
      <section aria-label="Browse connection prompts" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-medium">Connection Prompts</h3>
            <p className="text-sm text-muted-foreground">Filter by pillar or circle—pick whatever feels natural today.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter prompts by relationship circle"
              data-testid="select-prompt-circle"
              value={circleFilter}
              onChange={(e) => setCircleFilter(e.target.value as Branch | 'All')}
              className="rounded-full border border-card-border bg-card/85 px-3.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="All">All circles</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>
        </div>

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
                  pillarFilter === p ? 'bg-primary border-primary text-primary-foreground' : 'bg-card/70 border-card-border hover:bg-secondary',
                )}
              >
                {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
                {p}
              </button>
            );
          })}
        </div>

        {filteredPrompts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-card-border bg-card/50 p-8 text-center">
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
            {filteredPrompts.map((item) => {
              const Icon = PILLAR_ICON[item.pillar];
              const done = progress.completedPromptIds.includes(item.id);
              return (
                <li
                  key={item.id}
                  data-testid={`card-prompt-${item.id}`}
                  className={cn(
                    'rounded-3xl border bg-card p-5 flex flex-col gap-3 transition',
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
                    <h4 className="font-display text-lg font-medium">{item.title}</h4>
                    <p className="text-sm text-foreground/85 mt-1 leading-relaxed">{item.prompt}</p>
                  </div>

                  <div className="mt-auto pt-3 border-t border-border/70 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid={`button-prompt-gratitude-${item.id}`}
                      onClick={() => openAsGratitude(item.reflectionStarter, item.pillar, item.id)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs hover:bg-secondary transition"
                    >
                      <BookHeart className="h-3.5 w-3.5 text-accent" aria-hidden />
                      Use as Gratitude Note
                    </button>
                    <button
                      type="button"
                      disabled={!!peopleLoadError || people.length === 0}
                      data-testid={`button-prompt-checkin-${item.id}`}
                      onClick={() => setCheckInTarget({ title: item.title, circles: item.circles })}
                      className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1.5 text-xs font-medium hover:bg-primary/20 transition disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      Log Check-in
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Pre-Ramadan Challenge */}
      <section
        aria-label="Pre-Ramadan Challenge"
        data-testid="section-pre-ramadan"
        className="rounded-3xl border border-card-border bg-card/90 p-6 sm:p-8 space-y-5 shadow-[0_12px_32px_-20px_hsl(200_30%_17%/.35)]"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-accent font-medium">
              <MoonStar className="h-3.5 w-3.5" aria-hidden />
              Optional & self-paced
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-medium mt-1">
              Pre-Ramadan Challenge: Deen & Dunya
            </h3>
            <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
              A gentle preparation guide to arrive at Ramadan—or any reflective season—with a calmer heart and tended relationships. Inclusive for Muslims and non-Muslims, never a religious ruling or obligation, with zero missed-day penalties.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <div className="rounded-2xl bg-secondary/70 px-3.5 py-2">
              <span className="text-muted-foreground">Deen · Heart & Kinship</span>
              <p className="font-medium text-foreground mt-0.5 tabular-nums" data-testid="text-deen-progress">{deenDone} of {deenTotal} explored</p>
            </div>
            <div className="rounded-2xl bg-secondary/70 px-3.5 py-2">
              <span className="text-muted-foreground">Dunya · Everyday Care</span>
              <p className="font-medium text-foreground mt-0.5 tabular-nums" data-testid="text-dunya-progress">{dunyaDone} of {dunyaTotal} explored</p>
            </div>
          </div>
        </div>

        <div role="group" aria-label="Filter Pre-Ramadan steps by track" className="flex flex-wrap gap-2">
          {([
            { id: 'all', label: 'All steps', icon: Sparkles },
            { id: 'deen', label: 'Deen · Heart & Kinship', icon: MoonStar },
            { id: 'dunya', label: 'Dunya · Everyday Care', icon: Sun },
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

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3.5" data-testid="list-pre-ramadan">
          {visibleSteps.map((step: PreRamadanStep) => {
            const done = progress.completedChallengeIds.includes(step.id);
            const TrackIcon = step.track === 'deen' ? MoonStar : Sun;
            return (
              <li
                key={step.id}
                data-testid={`card-challenge-${step.id}`}
                className={cn(
                  'rounded-2xl border p-4 flex flex-col gap-3 transition',
                  done ? 'border-primary/40 bg-primary/[0.04]' : 'border-card-border bg-background/60',
                )}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={done}
                    aria-label={`Mark "${step.title}" as completed`}
                    data-testid={`checkbox-challenge-${step.id}`}
                    onClick={() => toggleChallengeDone(step.id)}
                    className={cn(
                      'mt-0.5 h-5 w-5 rounded-full border grid place-items-center shrink-0 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      done ? 'bg-primary border-primary text-primary-foreground' : 'border-muted-foreground/50 bg-card hover:border-primary',
                    )}
                  >
                    {done && <Check className="h-3 w-3" aria-hidden />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-1">
                      <span className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium',
                        step.track === 'deen' ? 'bg-[hsl(186_30%_88%)] text-primary' : 'bg-[hsl(44_65%_88%)] text-[hsl(36_55%_26%)]',
                      )}>
                        <TrackIcon className="h-3 w-3" aria-hidden />
                        {step.track === 'deen' ? 'Deen' : 'Dunya'}
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">{step.pillar}</span>
                    </div>
                    <h4 className={cn('font-display text-base font-medium leading-snug', done && 'line-through opacity-75')}>
                      {step.title}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                  </div>
                </div>

                <div className="mt-auto pl-8 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid={`button-challenge-gratitude-${step.id}`}
                    onClick={() => openAsGratitude(step.reflectionStarter, step.pillar, step.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-xs hover:bg-secondary transition"
                  >
                    <BookHeart className="h-3 w-3 text-accent" aria-hidden />
                    Write reflection
                  </button>
                  <button
                    type="button"
                    disabled={!!peopleLoadError || people.length === 0}
                    data-testid={`button-challenge-checkin-${step.id}`}
                    onClick={() => setCheckInTarget({
                      title: step.title,
                      circles: step.circles,
                      onDone: () => {
                        if (!progress.completedChallengeIds.includes(step.id)) toggleChallengeDone(step.id);
                      },
                    })}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2.5 py-1 text-xs font-medium hover:bg-primary/20 transition disabled:opacity-50"
                  >
                    <Check className="h-3 w-3" aria-hidden />
                    Log Check-in
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Lightweight Person Picker Modal for one-click check-in */}
      {checkInTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose a person to check in with"
          data-testid="dialog-prompt-checkin"
          className="fixed inset-0 z-50 bg-foreground/30 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => { setCheckInTarget(null); setPickerQuery(''); }}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-card-border bg-card p-5 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-medium">Log a check-in</h3>
                <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{checkInTarget.title}</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => { setCheckInTarget(null); setPickerQuery(''); }}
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
                      onClick={() => handleConfirmCheckIn(p)}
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
