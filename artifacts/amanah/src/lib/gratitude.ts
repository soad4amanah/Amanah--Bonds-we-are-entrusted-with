export const PILLARS = ['Remember', 'Appreciate', 'Reconnect', 'Express'] as const;
export type Pillar = (typeof PILLARS)[number];

export interface GratitudeEntry {
  id: string;
  text: string;
  personId?: string;
  pillar?: Pillar;
  promptId?: string;
  createdAt: string; // ISO timestamp
}

export interface GratitudeDraft {
  text: string;
  pillar?: Pillar;
  personId?: string;
  promptId?: string;
}

export const GRATITUDE_KEY = 'amanah.gratitude.v1';
export const GRATITUDE_DRAFT_KEY = 'amanah.gratitudeDraft.v1';

interface StoredGratitude {
  version: 1;
  entries: GratitudeEntry[];
}

export type GratitudeLoadResult =
  | { status: 'ok'; entries: GratitudeEntry[]; fresh: boolean }
  | { status: 'corrupt'; error: string; raw: string };

export function newGratitudeId() {
  return 'g_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function seedGratitudeEntries(now = new Date()): GratitudeEntry[] {
  const daysBack = (d: number) => new Date(now.getTime() - d * 86400000).toISOString();
  return [
    {
      id: 'seed-gratitude-1',
      text: 'Grateful for Aunt Khadija bringing over warm lentil soup when I was under the weather—and never making it feel like an obligation.',
      personId: 'seed-aunt',
      pillar: 'Appreciate',
      createdAt: daysBack(2),
    },
    {
      id: 'seed-gratitude-2',
      text: 'Remembered how patient Mom is on Sunday voice notes, always asking about the small details of my week before sharing her own.',
      personId: 'seed-mother',
      pillar: 'Remember',
      createdAt: daysBack(5),
    },
    {
      id: 'seed-gratitude-3',
      text: 'Glad I paused in the hallway to chat with Walter after picking up groceries. Five quiet minutes can brighten a whole afternoon.',
      personId: 'seed-neighbor',
      pillar: 'Express',
      createdAt: daysBack(8),
    },
  ];
}

function validEntry(x: unknown): x is GratitudeEntry {
  if (!x || typeof x !== 'object') return false;
  const e = x as Record<string, unknown>;
  const validPillar = e.pillar === undefined || PILLARS.includes(e.pillar as Pillar);
  const validPerson = e.personId === undefined || typeof e.personId === 'string';
  const validPrompt = e.promptId === undefined || typeof e.promptId === 'string';
  return (
    typeof e.id === 'string' &&
    typeof e.text === 'string' &&
    typeof e.createdAt === 'string' &&
    validPillar &&
    validPerson &&
    validPrompt
  );
}

export function loadGratitude(): GratitudeLoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(GRATITUDE_KEY);
  } catch (e) {
    return { status: 'corrupt', error: 'Browser storage is unavailable: ' + String(e), raw: '' };
  }
  if (raw === null) return { status: 'ok', entries: seedGratitudeEntries(), fresh: true };
  try {
    const data = JSON.parse(raw) as StoredGratitude;
    if (!data || !Array.isArray(data.entries) || !data.entries.every(validEntry)) {
      throw new Error('Unexpected gratitude journal structure');
    }
    return { status: 'ok', entries: data.entries, fresh: false };
  } catch (e) {
    return { status: 'corrupt', error: e instanceof Error ? e.message : String(e), raw };
  }
}

export function saveGratitude(entries: GratitudeEntry[]) {
  const data: StoredGratitude = { version: 1, entries };
  const serialized = JSON.stringify(data);
  if (localStorage.getItem(GRATITUDE_KEY) !== serialized) {
    localStorage.setItem(GRATITUDE_KEY, serialized);
  }
}

export function saveGratitudeDraft(draft: GratitudeDraft) {
  try {
    localStorage.setItem(GRATITUDE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Non-critical handoff; user can still write freely in the journal.
  }
}

export function consumeGratitudeDraft(): GratitudeDraft | null {
  try {
    const raw = localStorage.getItem(GRATITUDE_DRAFT_KEY);
    if (!raw) return null;
    localStorage.removeItem(GRATITUDE_DRAFT_KEY);
    const parsed = JSON.parse(raw) as Partial<GratitudeDraft>;
    if (!parsed || typeof parsed.text !== 'string') return null;
    return {
      text: parsed.text,
      pillar: parsed.pillar && PILLARS.includes(parsed.pillar) ? parsed.pillar : undefined,
      personId: typeof parsed.personId === 'string' ? parsed.personId : undefined,
      promptId: typeof parsed.promptId === 'string' ? parsed.promptId : undefined,
    };
  } catch {
    return null;
  }
}

export interface GratitudeFilter {
  pillar?: Pillar | 'All';
  personId?: string | 'All';
  query?: string;
}

export function filterGratitude(
  entries: GratitudeEntry[],
  filter: GratitudeFilter,
  personNames?: Map<string, string>,
): GratitudeEntry[] {
  const q = (filter.query ?? '').trim().toLocaleLowerCase();
  return entries.filter((entry) => {
    if (filter.pillar && filter.pillar !== 'All' && entry.pillar !== filter.pillar) return false;
    if (filter.personId && filter.personId !== 'All' && entry.personId !== filter.personId) return false;
    if (q) {
      const personName = entry.personId ? personNames?.get(entry.personId) ?? '' : '';
      const haystack = `${entry.text} ${entry.pillar ?? ''} ${personName}`.toLocaleLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function formatReflectionDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const startOfDay = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const diffDays = Math.round((startOfDay(now) - startOfDay(date)) / 86400000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
