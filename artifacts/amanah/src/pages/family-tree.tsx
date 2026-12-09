import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertTriangle, CalendarClock, Check, ChevronRight, Download, Hand, Info, Mail, Maximize2, Minus, Pencil, Phone, Plus, Printer, RotateCcw, ShieldQuestion, Sparkles, UserRound, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { usePeople } from '@/hooks/use-people';
import { useToast } from '@/hooks/use-toast';
import { isDue, isSoon, daysUntil, lastContactLabel, rhythmLabel, ROOT_ID, type Person } from '@/lib/people';
import {
  BOND_STYLES, NODE_HEIGHT, TREE_FILTERS, buildTreeLayout, getDirectConnections, getPathToYou, getTreeFocusState, matchesTreeFilter,
  type BondKind, type TreeFilter,
} from '@/lib/family-tree';
import { getMahramAwareness, type AwarenessResult, type UserGender } from '@/lib/mahram';
import { BRANCH_TINT, buildFocusedExportLayout, exportTreePng, printTree } from '@/lib/tree-export';
import { AMANAH_DATA_IMPORTED_EVENT } from '@/lib/backup';
import { PersonDialog } from '@/components/amanah/person-dialog';
import { ConfirmDialog } from '@/components/amanah/confirm-dialog';

const SETTINGS_KEY = 'amanah.treeSettings.v1';
const MIN_K = 0.03;
const MAX_K = 2.2;

function loadGender(): UserGender | null {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return null;
    const g = (JSON.parse(raw) as { userGender?: unknown }).userGender;
    return g === 'male' || g === 'female' ? g : null;
  } catch {
    return null;
  }
}

const AWARE_STYLE: Record<AwarenessResult['kind'], string> = {
  blood: 'bg-[hsl(186_38%_30%)] text-[hsl(40_50%_97%)]',
  'non-mahram': 'bg-[hsl(22_62%_58%)] text-[hsl(40_50%_98%)]',
  'same-gender': 'bg-[hsl(92_22%_86%)] text-[hsl(92_30%_24%)]',
  unknown: 'bg-[hsl(44_60%_88%)] text-[hsl(36_50%_28%)]',
};

function statusOf(p: Person) {
  if (isDue(p)) return { label: 'Due for a check-in', short: 'Due', cls: 'bg-accent text-accent-foreground' };
  if (isSoon(p)) return { label: `Coming up in ${daysUntil(p)} day${daysUntil(p) === 1 ? '' : 's'}`, short: 'Soon', cls: 'bg-[hsl(44_60%_86%)] text-[hsl(36_50%_26%)]' };
  return { label: 'In rhythm', short: 'Steady', cls: 'bg-[hsl(186_30%_88%)] text-primary' };
}

type View = { x: number; y: number; k: number };

export default function FamilyTreePage() {
  const { people, loadError, saveError, update, logCheckIn, resetSample, retrySave } = usePeople();
  const { toast } = useToast();
  const locked = !!loadError;

  const [filter, setFilter] = useState<TreeFilter>('All');
  const [selectedId, setSelectedId] = useState<string>(ROOT_ID);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [userGender, setUserGender] = useState<UserGender | null>(loadGender);
  const [mahramOn, setMahramOn] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'png' | 'print' | null>(null);

  useEffect(() => {
    const title = document.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = description?.content;
    document.title = 'Family Tree · Amanah';
    if (description) description.content = 'Explore your private circle of family, friends, mentors, and neighbors. Inspect bonds, log check-ins, and export your tree.';
    return () => {
      document.title = title;
      if (description && previousDescription !== undefined) description.content = previousDescription;
    };
  }, []);

  const layout = useMemo(() => buildTreeLayout(people), [people]);
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const matches = useCallback((p: Person) => filter === 'All' || matchesTreeFilter(p, filter), [filter]);

  // Keep selection valid: move to a matching person when the filter or membership changes.
  useEffect(() => {
    setSelectedId((cur) => {
      if (cur === ROOT_ID && filter === 'All') return cur;
      const p = byId.get(cur);
      if (p && matches(p)) return cur;
      if (filter === 'All') return p ? cur : ROOT_ID;
      const first = layout.nodes.find((n) => n.person && matches(n.person));
      return first?.person?.id ?? ROOT_ID;
    });
  }, [filter, byId, matches, layout]);

  useEffect(() => {
    const onImported = () => {
      const nextGender = loadGender();
      setUserGender(nextGender);
      if (!nextGender) setMahramOn(false);
      setSettingsError(null);
      setSelectedId(ROOT_ID);
    };
    window.addEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
    return () => window.removeEventListener(AMANAH_DATA_IMPORTED_EVENT, onImported);
  }, []);

  const selected = selectedId === ROOT_ID ? null : byId.get(selectedId) ?? null;
  const editing = editingId ? byId.get(editingId) ?? null : null;
  const focus = useMemo(() => getTreeFocusState(layout, people, selectedId, filter), [layout, people, selectedId, filter]);
  const orderedEdges = useMemo(() => {
    if (!focus.hasFocus) return layout.edges;
    const rank = (id: string) => (focus.primaryEdgeIds.has(id) ? 2 : focus.secondaryEdgeIds.has(id) ? 1 : 0);
    return [...layout.edges].sort((a, b) => rank(a.id) - rank(b.id));
  }, [layout.edges, focus]);

  const saveGender = (g: UserGender) => {
    setUserGender(g);
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ userGender: g }));
      setSettingsError(null);
    } catch (e) {
      setSettingsError(e instanceof Error ? e.message : String(e));
    }
  };

  const awareness = useCallback(
    (p: Person): AwarenessResult | null => (mahramOn && userGender ? getMahramAwareness(p, userGender) : null),
    [mahramOn, userGender],
  );

  /* ---------- viewport ---------- */
  const stageRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ moved: boolean; startX: number; startY: number; pinchDist: number }>({ moved: false, startX: 0, startY: 0, pinchDist: 0 });
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);

  const fit = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const k = Math.min(MAX_K, Math.max(MIN_K, Math.min((r.width - 32) / layout.width, (r.height - 32) / layout.height, 1)));
    setView({ k, x: (r.width - layout.width * k) / 2, y: (r.height - layout.height * k) / 2 });
  }, [layout.width, layout.height]);

  useEffect(() => {
    fit();
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [fit]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const el = stageRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = cx ?? r.width / 2;
    const py = cy ?? r.height / 2;
    setView((v) => {
      const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
      const s = k / v.k;
      return { k, x: px - (px - v.x) * s, y: py - (py - v.y) * s };
    });
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    drag.current.moved = false;
    drag.current.startX = e.clientX;
    drag.current.startY = e.clientY;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      drag.current.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const el = stageRef.current;
    if (!el) return;
    if (!drag.current.moved && Math.hypot(e.clientX - drag.current.startX, e.clientY - drag.current.startY) > 5) {
      drag.current.moved = true;
      setDragging(true);
      try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    }
    if (pointers.current.size === 2) {
      const [oldA, oldB] = [...pointers.current.values()];
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = el.getBoundingClientRect();
      if (drag.current.pinchDist > 0) {
        const factor = d / drag.current.pinchDist;
        const oldMid = { x: (oldA.x + oldB.x) / 2 - r.left, y: (oldA.y + oldB.y) / 2 - r.top };
        const newMid = { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
        setView((v) => {
          const k = Math.min(MAX_K, Math.max(MIN_K, v.k * factor));
          return { k, x: newMid.x - (oldMid.x - v.x) * k / v.k, y: newMid.y - (oldMid.y - v.y) * k / v.k };
        });
      }
      drag.current.pinchDist = d;
      drag.current.moved = true;
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.current.moved) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    }
  };
  const endPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) drag.current.pinchDist = 0;
    if (pointers.current.size === 0) {
      if (drag.current.moved) suppressClick.current = true;
      setDragging(false);
      setTimeout(() => { suppressClick.current = false; }, 0);
    }
  };

  const select = (id: string) => {
    if (suppressClick.current) return;
    setSelectedId(id);
  };

  const onStageKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const step = 60;
    if (e.key === 'ArrowLeft') setView((v) => ({ ...v, x: v.x + step }));
    else if (e.key === 'ArrowRight') setView((v) => ({ ...v, x: v.x - step }));
    else if (e.key === 'ArrowUp') setView((v) => ({ ...v, y: v.y + step }));
    else if (e.key === 'ArrowDown') setView((v) => ({ ...v, y: v.y - step }));
    else if (e.key === '+' || e.key === '=') zoomAt(1.2);
    else if (e.key === '-') zoomAt(1 / 1.2);
    else return;
    e.preventDefault();
  };

  /* ---------- export ---------- */
  const runExport = async (kind: 'png' | 'print') => {
    setBusy(kind);
    setExportError(null);
    try {
      const exportLabel = filter !== 'All' ? filter : selected?.name;
      const exportLayout = focus.hasFocus
        ? buildFocusedExportLayout(layout, focus, exportLabel)
        : layout;
      if (kind === 'png') await exportTreePng(exportLayout);
      else await printTree(exportLayout);
      if (kind === 'png') {
        toast({
          title: 'Tree image saved',
          description: focus.hasFocus
            ? `Saved the highlighted ${exportLabel ? `${exportLabel} view` : 'view'} without check-in badges.`
            : 'Saved the full circle without check-in badges.',
        });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setExportError(`${kind === 'png' ? 'Saving the image' : 'Printing'} did not work: ${msg}`);
    } finally {
      setBusy(null);
    }
  };

  const counts = useMemo(
    () => Object.fromEntries(TREE_FILTERS.map((f) => [f, f === 'All' ? people.length : people.filter((p) => matchesTreeFilter(p, f)).length])) as Record<TreeFilter, number>,
    [people],
  );

  const ctrlBtn = 'h-9 w-9 grid place-items-center rounded-full bg-card/95 border border-card-border text-foreground hover:bg-secondary transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

  return (
    <div className="mt-6 space-y-4">
      {/* heading + controls */}
      <div className="rise flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl sm:text-4xl font-medium tracking-tight">Your circle, drawn as roots and branches</h2>
          <p className="text-muted-foreground mt-1 max-w-2xl">Everyone from My People, placed around you. Tap anyone to see how they connect and what matters to them now.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Your gender, used only for the awareness view" className="flex rounded-full border border-card-border bg-card/80 p-1">
            {(['male', 'female'] as const).map((g) => (
              <button key={g} type="button" onClick={() => saveGender(g)} aria-pressed={userGender === g} data-testid={`button-user-gender-${g}`}
                className={cn('rounded-full px-3 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', userGender === g ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
                User: {g === 'male' ? 'Male' : 'Female'}
              </button>
            ))}
          </div>
          <button type="button" role="switch" aria-checked={mahramOn} disabled={!userGender} onClick={() => setMahramOn((m) => !m)} data-testid="toggle-mahram"
            title={userGender ? undefined : 'Choose your gender first'}
            className="flex items-center gap-2 rounded-full border border-card-border bg-card/80 pl-2 pr-3.5 py-1.5 text-sm disabled:opacity-55 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className={cn('relative h-5 w-9 rounded-full transition-colors', mahramOn ? 'bg-primary' : 'bg-muted-foreground/30')}>
              <span className={cn('absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-card transition-transform motion-reduce:transition-none', mahramOn && 'translate-x-4')} />
            </span>
            Mahram view
          </button>
        </div>
      </div>

      {!userGender && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5" data-testid="text-choose-gender"><Info className="h-3.5 w-3.5" aria-hidden />Choose gender to enable the optional Mahram view. Nothing is assumed until you do.</p>
      )}
      {mahramOn && (
        <div className="rise rounded-2xl border border-[hsl(44_50%_78%)] bg-[hsl(44_70%_94%)] p-4 flex gap-3 text-sm" data-testid="text-mahram-disclosure">
          <ShieldQuestion className="h-5 w-5 text-[hsl(36_60%_36%)] shrink-0" aria-hidden />
          <p><span className="font-medium">An optional awareness aid, not a religious ruling or fatwa.</span> It reads only the roles you recorded. Marriage ties, milk kinship, or missing role context can change the answer, so please seek qualified guidance for anything that matters.</p>
        </div>
      )}

      {loadError && (
        <div role="alert" data-testid="status-load-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          <p className="text-sm flex-1">Your saved people could not be read ({loadError}). Nothing has been overwritten, and editing is paused to protect it.</p>
          <button type="button" onClick={() => setConfirmReset(true)} data-testid="button-reset-sample" className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary flex items-center gap-1.5"><RotateCcw className="h-3.5 w-3.5" aria-hidden />Reset Sample Data</button>
        </div>
      )}
      {saveError && (
        <div role="alert" data-testid="status-save-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 flex flex-wrap items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" aria-hidden />
          <p className="text-sm flex-1">Couldn't save to this browser: {saveError}. Your changes are visible here but may not survive a refresh.</p>
          <button type="button" onClick={retrySave} data-testid="button-retry-save" className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-secondary">Try again</button>
        </div>
      )}
      {settingsError && (
        <div role="alert" data-testid="status-settings-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden />Your gender choice applies now but could not be saved for next time: {settingsError}
        </div>
      )}
      {exportError && (
        <div role="alert" data-testid="status-export-error" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm flex flex-wrap items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden /><span className="flex-1">{exportError}</span>
          <button type="button" onClick={() => setExportError(null)} className="rounded-full border border-border px-3 py-1 hover:bg-secondary" data-testid="button-dismiss-export-error">Dismiss</button>
        </div>
      )}

      {/* filters */}
      <div role="group" aria-label="Filter the tree" className="flex flex-wrap gap-2">
        {TREE_FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} data-testid={`button-tree-filter-${f.toLowerCase()}`}
            className={cn('flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              filter === f ? (f === 'Due' ? 'bg-accent border-accent text-accent-foreground' : 'bg-primary border-primary text-primary-foreground') : 'bg-card/70 border-card-border hover:bg-secondary')}>
            {f}
            <span className={cn('text-xs tabular-nums rounded-full px-1.5', filter === f ? 'bg-white/20' : 'bg-secondary text-muted-foreground')}>{counts[f]}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_22rem] gap-5">
        {/* stage */}
        <div className="relative rounded-3xl border border-card-border bg-[hsl(40_55%_97%)] overflow-hidden h-[62dvh] min-h-[420px] lg:h-[72dvh]">
          <div className="absolute inset-0 pointer-events-none opacity-60 [background-image:radial-gradient(hsl(34_22%_80%)_1px,transparent_1px)] [background-size:22px_22px]" aria-hidden />
          <div
            ref={stageRef}
            tabIndex={0}
            role="application"
            aria-label="Family tree canvas. Drag to pan, pinch or use plus and minus to zoom, arrow keys to move."
            onKeyDown={onStageKey}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
            data-testid="canvas-tree"
            className={cn('absolute inset-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset', dragging ? 'cursor-grabbing' : 'cursor-grab')}
            style={{ touchAction: 'none' }}
          >
            <div className="absolute left-0 top-0 origin-top-left" style={{ width: layout.width, height: layout.height, transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
              {layout.bands.map((b, i) => (
                <div key={b.label} className={cn('absolute -left-6 rounded-[20px]', i % 2 === 0 ? 'bg-[hsl(36_40%_92%/.75)]' : '')} style={{ top: b.y - 44, height: NODE_HEIGHT + 72, width: layout.width + 48 }}>
                  <span className="absolute left-4 top-2.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{b.label}</span>
                </div>
              ))}
              <svg className="absolute inset-0 overflow-visible pointer-events-none" width={layout.width} height={layout.height} aria-hidden>
                {orderedEdges.map((e) => {
                  const st = BOND_STYLES[e.kind];
                  const isPrimary = focus.primaryEdgeIds.has(e.id);
                  const isSecondary = focus.secondaryEdgeIds.has(e.id);
                  const hi = !focus.hasFocus || isPrimary || isSecondary;
                  const strokeWidth = !focus.hasFocus ? 2.0 : isPrimary ? (selected ? 3.2 : 2.6) : isSecondary ? 2.0 : 1.5;
                  const opacity = !focus.hasFocus ? 0.58 : isPrimary ? 1 : isSecondary ? 0.34 : 0.06;
                  return (
                    <path key={e.id} d={e.path} fill="none" stroke={st.color} strokeDasharray={st.dash || undefined} strokeLinecap="round"
                      data-tree-edge={e.id} data-highlighted={hi}
                      strokeWidth={strokeWidth}
                      className="transition-opacity duration-300 motion-reduce:transition-none"
                      style={{ opacity }} />
                  );
                })}
              </svg>
              {layout.nodes.map((n) => {
                const p = n.person;
                const isSel = selectedId === n.id;
                if (!p) {
                  return (
                    <button key={n.id} type="button" onClick={() => select(ROOT_ID)} aria-pressed={isSel} data-testid="node-you"
                      className={cn('absolute rounded-[22px] bg-[linear-gradient(135deg,hsl(186_38%_30%),hsl(196_34%_24%))] text-primary-foreground flex flex-col items-center justify-center shadow-[0_10px_30px_-12px_hsl(186_40%_20%/.6)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-accent/60 motion-reduce:transition-none',
                        isSel && 'ring-4 ring-accent/70')}
                      style={{ left: n.x, top: n.y, width: n.width, height: n.height }}>
                      <span className="absolute inset-2 rounded-[16px] border border-white/15" aria-hidden />
                      <span className="font-display text-3xl">You</span>
                      <span className="text-[10px] uppercase tracking-[0.2em] opacity-75 mt-1">the center of this circle</span>
                    </button>
                  );
                }
                const t = BRANCH_TINT[p.branch];
                const isPrimary = focus.primaryNodeIds.has(p.id);
                const isSecondary = focus.secondaryNodeIds.has(p.id);
                const nodeOpacity = !focus.hasFocus ? 1 : isPrimary ? 1 : isSecondary ? 0.78 : 0.2;
                const st = statusOf(p);
                const aw = awareness(p);
                return (
                  <button key={n.id} type="button" onClick={() => select(p.id)} aria-pressed={isSel} data-testid={`node-person-${p.id}`}
                    aria-label={`${p.name}, ${p.roles.join(', ') || p.branch}. ${st.label}.${aw ? ` ${aw.label}.` : ''}`}
                    className={cn('absolute text-left rounded-[18px] border bg-[hsl(40_70%_98%)] pl-5 pr-3 py-3 flex flex-col transition-[transform,opacity] duration-300 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 motion-reduce:transition-none',
                      isSel ? 'shadow-[0_14px_30px_-14px_hsl(200_30%_17%/.55)] ring-2 ring-offset-2 ring-offset-[hsl(40_55%_97%)]' : 'shadow-[0_6px_16px_-12px_hsl(200_30%_17%/.5)]')}
                    style={{ left: n.x, top: n.y, width: n.width, height: n.height, borderColor: t.edge, opacity: nodeOpacity, ['--tw-ring-color' as string]: t.edge }}>
                    <span className="absolute left-0 top-3.5 bottom-3.5 w-1 rounded-r-full" style={{ background: t.edge }} aria-hidden />
                    <span className="flex items-start gap-2">
                      <span className="font-display text-[17px] leading-tight truncate flex-1">{p.name}</span>
                      <span className={cn('shrink-0 text-[10px] uppercase tracking-wider rounded-full px-1.5 py-0.5', st.cls)}>{st.short}</span>
                    </span>
                    <span className="text-xs mt-1 truncate" style={{ color: t.ink }}>{p.roles.join(' · ') || 'No role yet'}</span>
                    <span className="mt-auto flex items-center gap-1.5 min-w-0">
                      {aw ? (
                        <span className={cn('text-[10px] rounded-full px-2 py-0.5 truncate', AWARE_STYLE[aw.kind])} title={aw.reason} data-testid={`badge-mahram-${p.id}`}>{aw.label}</span>
                      ) : (
                        <span className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground truncate">{p.branch}</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {people.length === 0 && !loadError && (
            <div className="absolute inset-x-0 bottom-6 mx-auto w-fit max-w-[90%] rounded-2xl bg-card/95 border border-card-border px-5 py-3 text-sm text-center pointer-events-none">
              Only you here so far. Add people in My People and they will grow out from the center.
            </div>
          )}

          {(selected || filter !== 'All') && (
            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-card/95 border border-card-border pl-3 pr-1.5 py-1 text-xs shadow-sm">
              <span className="text-muted-foreground">
                {selected ? <>Focused on <span className="font-medium text-foreground">{selected.name}</span></> : <>Showing <span className="font-medium text-foreground">{filter}</span></>}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (selected) setSelectedId(ROOT_ID);
                  else setFilter('All');
                }}
                data-testid="button-clear-focus"
                className="flex items-center gap-1 rounded-full bg-secondary/80 hover:bg-secondary px-2 py-0.5 text-foreground transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="h-3 w-3" aria-hidden />
                {selected ? 'Clear focus' : 'Show all'}
              </button>
            </div>
          )}

          <div className="absolute right-3 top-3 flex flex-col gap-2">
            <button type="button" className={cn(ctrlBtn, selectedId === ROOT_ID && 'bg-primary text-primary-foreground border-primary hover:bg-primary/90')} onClick={() => setSelectedId(ROOT_ID)} aria-label="Select You" title="Select You (Center)" data-testid="button-focus-you"><UserRound className="h-4 w-4" /></button>
            <button type="button" className={ctrlBtn} onClick={() => zoomAt(1.2)} aria-label="Zoom in" data-testid="button-zoom-in"><Plus className="h-4 w-4" /></button>
            <button type="button" className={ctrlBtn} onClick={() => zoomAt(1 / 1.2)} aria-label="Zoom out" data-testid="button-zoom-out"><Minus className="h-4 w-4" /></button>
            <button type="button" className={ctrlBtn} onClick={fit} aria-label="Fit to screen" data-testid="button-fit"><Maximize2 className="h-4 w-4" /></button>
          </div>
          <div className="absolute left-3 bottom-3 right-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => runExport('print')} disabled={busy !== null} data-testid="button-print-tree"
              className="flex items-center gap-1.5 rounded-full bg-card/95 border border-card-border px-3.5 py-2 text-sm hover:bg-secondary disabled:opacity-60"><Printer className="h-4 w-4" aria-hidden />{busy === 'print' ? 'Preparing...' : 'Print Tree'}</button>
            <button type="button" onClick={() => runExport('png')} disabled={busy !== null} data-testid="button-save-image"
              className="flex items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-3.5 py-2 text-sm hover:bg-primary/90 disabled:opacity-60"><Download className="h-4 w-4" aria-hidden />{busy === 'png' ? 'Saving...' : 'Save Image'}</button>
            <span className="ml-auto hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground bg-card/80 rounded-full px-2.5 py-1"><Hand className="h-3.5 w-3.5" aria-hidden />Drag to pan · pinch or scroll to zoom</span>
          </div>
        </div>

        {/* inspector */}
        <aside aria-label="Selected person" aria-live="polite" className="rounded-3xl border border-card-border bg-card p-5 self-start lg:sticky lg:top-6" data-testid="panel-inspector">
          {selected ? (
            <Inspector key={selected.id} person={selected} people={people} locked={locked} aware={awareness(selected)}
              onSelect={setSelectedId} onLog={() => { logCheckIn(selected.id); toast({ title: `Checked in with ${selected.name}`, description: 'Logged for today.' }); }}
              onEdit={() => setEditingId(selected.id)} />
          ) : (
            <YouPanel people={people} onSelect={setSelectedId} filter={filter} matchingCount={counts[filter]} />
          )}
          <Legend />
        </aside>
      </div>

      <PersonDialog open={!!editing} onOpenChange={(o) => { if (!o) setEditingId(null); }} editing={editing} people={people} onSave={(p) => update(p)} />
      <ConfirmDialog open={confirmReset} onOpenChange={setConfirmReset} title="Replace your people with sample data?"
        description="This replaces everyone currently in My People with the sample circle. Your Kickoff Notes are not affected. This cannot be undone."
        confirmLabel="Replace people" onConfirm={() => { resetSample(); setConfirmReset(false); setFilter('All'); setSelectedId(ROOT_ID); }} />
    </div>
  );
}

function Chip({ person, onSelect, testid }: { person: Person; onSelect: (id: string) => void; testid: string }) {
  const t = BRANCH_TINT[person.branch];
  return (
    <button type="button" onClick={() => onSelect(person.id)} data-testid={testid}
      className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs hover:-translate-y-px transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
      style={{ borderColor: t.edge, background: t.fill, color: t.ink }}>
      {person.name}
    </button>
  );
}

function Inspector({ person, people, locked, aware, onSelect, onLog, onEdit }: {
  person: Person; people: Person[]; locked: boolean; aware: AwarenessResult | null;
  onSelect: (id: string) => void; onLog: () => void; onEdit: () => void;
}) {
  const st = statusOf(person);
  const t = BRANCH_TINT[person.branch];
  const byId = new Map(people.map((p) => [p.id, p]));
  const path = getPathToYou(people, person.id);
  const direct = getDirectConnections(people, person.id);
  const anchorPerson = path.length > 2 ? byId.get(path[1]) : null;
  const connectionSummary = anchorPerson
    ? `Connected through ${anchorPerson.name} · ${path.length - 1} steps from You`
    : 'Connected directly to You';
  return (
    <div className="rise">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: t.ink }}>{person.branch}</p>
          <h3 className="font-display text-2xl leading-tight mt-0.5" data-testid="text-inspector-name">{person.name}</h3>
          <p className="text-xs text-muted-foreground mt-1">{connectionSummary}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span className={cn('rounded-full px-2.5 py-1 text-xs', st.cls)} data-testid="status-inspector">{st.label}</span>
          <button type="button" onClick={() => onSelect(ROOT_ID)} data-testid="button-inspector-you"
            className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
            Back to You
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 mt-4 text-sm">
        <div className="rounded-xl bg-secondary/60 p-3"><dt className="text-xs text-muted-foreground flex items-center gap-1"><CalendarClock className="h-3 w-3" aria-hidden />Rhythm</dt><dd className="mt-0.5 font-medium">{rhythmLabel(person.freqDays)}</dd></div>
        <div className="rounded-xl bg-secondary/60 p-3"><dt className="text-xs text-muted-foreground">Last contact</dt><dd className="mt-0.5 font-medium" data-testid="text-inspector-last">{lastContactLabel(person.daysAgo)}</dd></div>
      </dl>

      {person.roles.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {person.roles.map((r) => <span key={r} className="rounded-full bg-muted px-2.5 py-0.5 text-xs">{r}</span>)}
        </div>
      )}

      {aware && (
        <div className="mt-4 rounded-xl border border-[hsl(44_50%_80%)] bg-[hsl(44_70%_95%)] p-3 text-sm" data-testid="text-inspector-mahram">
          <span className={cn('inline-block rounded-full px-2 py-0.5 text-xs', AWARE_STYLE[aware.kind])}>{aware.label}</span>
          <p className="mt-1.5 text-foreground/85">{aware.reason}</p>
          <p className="mt-1 text-xs text-muted-foreground">Awareness aid only, not a ruling. Seek qualified guidance where marriage, milk kinship, or context is unclear.</p>
        </div>
      )}

      <section className="mt-4">
        <h4 className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-2">Path to You</h4>
        <ol className="flex flex-wrap items-center gap-1" data-testid="list-path">
          {path.map((id, i) => {
            const p = byId.get(id);
            return (
              <li key={id + i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground" aria-hidden />}
                {id === ROOT_ID || !p ? (
                  <button type="button" onClick={() => onSelect(ROOT_ID)} className="rounded-full bg-primary text-primary-foreground px-2.5 py-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="chip-path-you">You</button>
                ) : id === person.id ? (
                  <span className="rounded-full border border-border px-2.5 py-1 text-xs font-medium">{p.name}</span>
                ) : (
                  <Chip person={p} onSelect={onSelect} testid={`chip-path-${id}`} />
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mt-4">
        <h4 className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1.5">Care notes</h4>
        <p className="text-sm leading-relaxed">{person.notes || <span className="text-muted-foreground italic">Nothing noted yet.</span>}</p>
        {person.context && <p className="text-xs text-muted-foreground mt-1.5">{person.context}</p>}
      </section>

      {(person.phone || person.email) && (
        <section className="mt-4" data-testid="section-inspector-contact">
          <h4 className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1.5">Contact details</h4>
          <dl className="space-y-1 text-sm text-foreground/90">
            {person.phone && (
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden />
                <dt className="sr-only">Phone</dt>
                <dd className="truncate" data-testid="text-inspector-phone">{person.phone}</dd>
              </div>
            )}
            {person.email && (
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-muted-foreground shrink-0" aria-hidden />
                <dt className="sr-only">Email</dt>
                <dd className="truncate" data-testid="text-inspector-email">{person.email}</dd>
              </div>
            )}
          </dl>
        </section>
      )}

      <section className="mt-4">
        <h4 className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-2">Direct connections</h4>
        {direct.length ? (
          <div className="flex flex-wrap gap-1.5">{direct.map((d) => <Chip key={d.id} person={d} onSelect={onSelect} testid={`chip-connection-${d.id}`} />)}</div>
        ) : (
          <button type="button" onClick={() => onSelect(ROOT_ID)} className="text-xs text-muted-foreground underline underline-offset-2">Connected straight to you</button>
        )}
      </section>

      <div className="flex gap-2 mt-5">
        <button type="button" onClick={onLog} disabled={locked} data-testid="button-inspector-log"
          className="flex-1 flex items-center justify-center gap-1.5 rounded-full bg-primary text-primary-foreground py-2.5 text-sm font-medium hover:bg-primary/90 active:scale-[0.97] transition disabled:opacity-50 disabled:cursor-not-allowed"><Check className="h-4 w-4" aria-hidden />Log Check-in</button>
        <button type="button" onClick={onEdit} disabled={locked} data-testid="button-inspector-edit"
          className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2.5 text-sm hover:bg-secondary transition disabled:opacity-50 disabled:cursor-not-allowed"><Pencil className="h-4 w-4" aria-hidden />Edit</button>
      </div>
      {locked && <p className="text-xs text-muted-foreground mt-2">Editing is paused until your saved data can be read.</p>}
    </div>
  );
}

function YouPanel({ people, onSelect, filter, matchingCount }: { people: Person[]; onSelect: (id: string) => void; filter: TreeFilter; matchingCount: number }) {
  const direct = people.filter((p) => p.parentId === ROOT_ID);
  const due = people.filter(isDue).length;
  return (
    <div className="rise" data-testid="panel-you">
      <div className="flex items-center gap-3">
        <span className="h-11 w-11 rounded-2xl bg-primary text-primary-foreground grid place-items-center"><UserRound className="h-5 w-5" aria-hidden /></span>
        <div>
          <h3 className="font-display text-2xl leading-tight">You</h3>
          <p className="text-xs text-muted-foreground">The center everything grows from</p>
        </div>
      </div>
      <p className="text-sm mt-4 leading-relaxed">
        {people.length} {people.length === 1 ? 'person' : 'people'} in your circle, {direct.length} tied straight to you.{' '}
        {due ? <span className="text-accent font-medium">{due} would love to hear from you.</span> : 'Everyone is in rhythm.'}
      </p>
      {filter !== 'All' && (
        <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-accent" aria-hidden />
          {matchingCount === 0 ? `No one matches ${filter} right now.` : `Highlighting ${matchingCount} ${matchingCount === 1 ? 'person' : 'people'} in ${filter}.`}
        </p>
      )}
      {direct.length > 0 && (
        <section className="mt-4">
          <h4 className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-2">Direct connections</h4>
          <div className="flex flex-wrap gap-1.5">{direct.map((d) => <Chip key={d.id} person={d} onSelect={onSelect} testid={`chip-you-${d.id}`} />)}</div>
        </section>
      )}
    </div>
  );
}

function Legend() {
  return (
    <section className="mt-6 pt-4 border-t border-border" aria-label="Line legend">
      <h4 className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-2">Lines</h4>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        {(Object.keys(BOND_STYLES) as BondKind[]).map((k) => (
          <li key={k} className="flex items-center gap-2">
            <svg width="28" height="8" aria-hidden><line x1="1" y1="4" x2="27" y2="4" stroke={BOND_STYLES[k].color} strokeWidth="2.4" strokeLinecap="round" strokeDasharray={BOND_STYLES[k].dash || undefined} /></svg>
            {BOND_STYLES[k].label}
          </li>
        ))}
      </ul>
    </section>
  );
}
