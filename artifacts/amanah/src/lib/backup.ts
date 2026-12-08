import {
  GRATITUDE_DRAFT_KEY,
  loadGratitude,
  newGratitudeId,
  PILLARS,
  saveGratitude,
  type GratitudeEntry,
  type Pillar,
} from './gratitude.ts';
import {
  BRANCHES,
  loadPeople,
  newId,
  NOTES_KEY,
  ROOT_ID,
  savePeople,
  todayKey,
  type Branch,
  type Gender,
  type Person,
} from './people.ts';
import {
  emptyProgress,
  loadPromptsProgress,
  savePromptsProgress,
  type JourneyMode,
  type PromptsProgress,
} from './prompts.ts';

const TREE_SETTINGS_KEY = 'amanah.treeSettings.v1';
export const AMANAH_DATA_IMPORTED_EVENT = 'amanah:data-imported';

export interface AmanahExportBundle {
  app: 'Amanah';
  schemaVersion: 1;
  exportedAt: string;
  filename: string;
  data: {
    people: Person[];
    gratitudeEntries: GratitudeEntry[];
    journeyProgress: PromptsProgress;
    kickoffNotes: string;
    treeSettings?: { userGender?: 'male' | 'female' };
  };
}

export interface ParsedAmanahImport {
  exportedAt?: string;
  people: Person[];
  gratitudeEntries: GratitudeEntry[];
  journeyProgress: PromptsProgress;
  kickoffNotes: string;
  treeSettings?: { userGender?: 'male' | 'female' };
  summary: {
    peopleCount: number;
    gratitudeCount: number;
    fulfilledIntentions: number;
    reflectionsCount: number;
    hasKickoffNotes: boolean;
  };
}

export type ImportParseResult =
  | { ok: true; data: ParsedAmanahImport }
  | { ok: false; message: string };

export function exportFilename(date = new Date()): string {
  return `amanah-data-${todayKey(date)}.json`;
}

function readKickoffNotes(): string {
  try {
    return localStorage.getItem(NOTES_KEY) ?? '';
  } catch {
    return '';
  }
}

function readTreeSettings(): { userGender?: 'male' | 'female' } | undefined {
  try {
    const raw = localStorage.getItem(TREE_SETTINGS_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { userGender?: unknown };
    if (parsed?.userGender === 'male' || parsed?.userGender === 'female') {
      return { userGender: parsed.userGender };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function buildAmanahExport(date = new Date()): AmanahExportBundle {
  const peopleRes = loadPeople();
  const gratitudeRes = loadGratitude();
  const progressRes = loadPromptsProgress();
  const treeSettings = readTreeSettings();

  return {
    app: 'Amanah',
    schemaVersion: 1,
    exportedAt: date.toISOString(),
    filename: exportFilename(date),
    data: {
      people: peopleRes.status === 'ok' ? peopleRes.people : [],
      gratitudeEntries: gratitudeRes.status === 'ok' ? gratitudeRes.entries : [],
      journeyProgress: progressRes.status === 'ok' ? progressRes.progress : emptyProgress(),
      kickoffNotes: readKickoffNotes(),
      ...(treeSettings ? { treeSettings } : {}),
    },
  };
}

export function downloadAmanahExport(date = new Date()): {
  filename: string;
  peopleCount: number;
  gratitudeCount: number;
  intentionsFulfilled: number;
} {
  const bundle = buildAmanahExport(date);
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = bundle.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return {
    filename: bundle.filename,
    peopleCount: bundle.data.people.length,
    gratitudeCount: bundle.data.gratitudeEntries.length,
    intentionsFulfilled: bundle.data.journeyProgress.completedChallengeIds.length,
  };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizePeople(rawPeople: unknown): Person[] | null {
  if (rawPeople === undefined) return [];
  if (!Array.isArray(rawPeople)) return null;

  const seenIds = new Set<string>();
  const normalized: Person[] = [];

  for (const item of rawPeople) {
    if (!isPlainObject(item)) return null;
    if (typeof item.name !== 'string' || !item.name.trim()) return null;

    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : newId();
    while (seenIds.has(id) || id === ROOT_ID) id = newId();
    seenIds.add(id);

    const branch: Branch = BRANCHES.includes(item.branch as Branch)
      ? (item.branch as Branch)
      : 'Close Friends';
    const parentId = typeof item.parentId === 'string' && item.parentId.trim() ? item.parentId.trim() : ROOT_ID;
    const roles = Array.isArray(item.roles)
      ? item.roles.filter((r): r is string => typeof r === 'string' && r.trim().length > 0).map((r) => r.trim())
      : [];
    const rawFreq = typeof item.freqDays === 'number' ? Math.round(item.freqDays) : 14;
    const freqDays = Number.isFinite(rawFreq) && rawFreq >= 1 ? rawFreq : 14;
    const rawAgo = typeof item.daysAgo === 'number' ? Math.round(item.daysAgo) : 0;
    const daysAgo = Number.isFinite(rawAgo) && rawAgo >= 0 ? rawAgo : 0;
    const notes = typeof item.notes === 'string' ? item.notes : '';
    const context = typeof item.context === 'string' ? item.context : '';
    const phone = typeof item.phone === 'string' && item.phone.trim() ? item.phone.trim() : undefined;
    const email = typeof item.email === 'string' && item.email.trim() ? item.email.trim() : undefined;
    const gender: Gender | undefined =
      item.gender === 'female' || item.gender === 'male' || item.gender === 'unspecified'
        ? item.gender
        : undefined;
    const genderManual = typeof item.genderManual === 'boolean' ? item.genderManual : undefined;

    normalized.push({
      id,
      name: item.name.trim(),
      branch,
      parentId,
      roles,
      ...(gender ? { gender } : {}),
      ...(genderManual !== undefined ? { genderManual } : {}),
      freqDays,
      daysAgo,
      notes,
      context,
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
    });
  }

  // Repair any parentId pointing to itself or a missing record so Family Tree stays valid.
  return normalized.map((p) => ({
    ...p,
    parentId: p.parentId === p.id || (p.parentId !== ROOT_ID && !seenIds.has(p.parentId)) ? ROOT_ID : p.parentId,
  }));
}

function normalizeGratitude(rawEntries: unknown): GratitudeEntry[] | null {
  if (rawEntries === undefined) return [];
  if (!Array.isArray(rawEntries)) return null;

  const seenIds = new Set<string>();
  const normalized: GratitudeEntry[] = [];

  for (const item of rawEntries) {
    if (!isPlainObject(item)) return null;
    if (typeof item.text !== 'string' || !item.text.trim()) continue;

    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : newGratitudeId();
    while (seenIds.has(id)) id = newGratitudeId();
    seenIds.add(id);

    const createdAt =
      typeof item.createdAt === 'string' && !Number.isNaN(new Date(item.createdAt).getTime())
        ? item.createdAt
        : new Date().toISOString();
    const pillar: Pillar | undefined = PILLARS.includes(item.pillar as Pillar)
      ? (item.pillar as Pillar)
      : undefined;
    const personId = typeof item.personId === 'string' && item.personId.trim() ? item.personId.trim() : undefined;
    const promptId = typeof item.promptId === 'string' && item.promptId.trim() ? item.promptId.trim() : undefined;

    normalized.push({
      id,
      text: item.text,
      createdAt,
      ...(pillar ? { pillar } : {}),
      ...(personId ? { personId } : {}),
      ...(promptId ? { promptId } : {}),
    });
  }

  return normalized;
}

function normalizeProgress(rawProgress: unknown): PromptsProgress | null {
  if (rawProgress === undefined) return emptyProgress();
  if (!isPlainObject(rawProgress)) return null;

  const completedPromptIds = Array.isArray(rawProgress.completedPromptIds)
    ? [...new Set(rawProgress.completedPromptIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))]
    : [];
  const completedChallengeIds = Array.isArray(rawProgress.completedChallengeIds)
    ? [...new Set(rawProgress.completedChallengeIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))]
    : [];

  const assignedPeople: Record<string, string[]> = {};
  if (rawProgress.assignedPeople !== undefined) {
    if (!isPlainObject(rawProgress.assignedPeople)) return null;
    for (const [stepId, value] of Object.entries(rawProgress.assignedPeople)) {
      if (typeof value === 'string' && value.trim()) {
        assignedPeople[stepId] = [value.trim()];
      } else if (Array.isArray(value)) {
        const list = [...new Set(value.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((x) => x.trim()))];
        if (list.length > 0) assignedPeople[stepId] = list;
      }
    }
  }

  const stepNotes: Record<string, string> = {};
  if (rawProgress.stepNotes !== undefined) {
    if (!isPlainObject(rawProgress.stepNotes)) return null;
    for (const [stepId, value] of Object.entries(rawProgress.stepNotes)) {
      if (typeof value === 'string' && value.length > 0) {
        stepNotes[stepId] = value;
      }
    }
  }

  const journeyMode: JourneyMode = rawProgress.journeyMode === 'year_round' ? 'year_round' : 'ramadan';

  return {
    completedPromptIds,
    completedChallengeIds,
    assignedPeople,
    stepNotes,
    journeyMode,
  };
}

export function parseAmanahImport(rawText: string): ImportParseResult {
  if (!rawText || !rawText.trim()) {
    return { ok: false, message: 'This file is empty. Please choose a backup file exported from Amanah.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      message: 'This file could not be read as a valid backup. Please choose a .json file exported from Amanah.',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      message: 'This file does not look like an Amanah backup. Please choose a file created with Export Data.',
    };
  }

  if (parsed.app !== undefined && parsed.app !== 'Amanah') {
    return {
      ok: false,
      message: 'This backup belongs to a different app. Please choose a file exported from Amanah.',
    };
  }

  const payload = isPlainObject(parsed.data) ? parsed.data : null;
  if (!payload) {
    return {
      ok: false,
      message: 'This file is missing Amanah backup data. Please choose a file created with Export Data.',
    };
  }

  const hasAnyKnownSection =
    'people' in payload ||
    'gratitudeEntries' in payload ||
    'journeyProgress' in payload ||
    'kickoffNotes' in payload;
  if (!hasAnyKnownSection) {
    return {
      ok: false,
      message: 'No Amanah records were found in this file. Please choose a valid Amanah backup.',
    };
  }

  const people = normalizePeople(payload.people);
  if (people === null) {
    return {
      ok: false,
      message: 'The people list in this backup looks damaged or incomplete, so nothing was changed.',
    };
  }

  const gratitudeEntries = normalizeGratitude(payload.gratitudeEntries);
  if (gratitudeEntries === null) {
    return {
      ok: false,
      message: 'The gratitude journal section in this backup looks damaged, so nothing was changed.',
    };
  }

  const journeyProgress = normalizeProgress(payload.journeyProgress);
  if (journeyProgress === null) {
    return {
      ok: false,
      message: 'The journey progress section in this backup looks damaged, so nothing was changed.',
    };
  }

  if (payload.kickoffNotes !== undefined && typeof payload.kickoffNotes !== 'string') {
    return {
      ok: false,
      message: 'The kickoff notes in this backup look damaged, so nothing was changed.',
    };
  }
  const kickoffNotes = typeof payload.kickoffNotes === 'string' ? payload.kickoffNotes : '';

  let treeSettings: { userGender?: 'male' | 'female' } | undefined;
  if (isPlainObject(payload.treeSettings)) {
    const g = payload.treeSettings.userGender;
    if (g === 'male' || g === 'female') treeSettings = { userGender: g };
  }

  return {
    ok: true,
    data: {
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
      people,
      gratitudeEntries,
      journeyProgress,
      kickoffNotes,
      ...(treeSettings ? { treeSettings } : {}),
      summary: {
        peopleCount: people.length,
        gratitudeCount: gratitudeEntries.length,
        fulfilledIntentions: journeyProgress.completedChallengeIds.length,
        reflectionsCount: Object.keys(journeyProgress.stepNotes).length,
        hasKickoffNotes: kickoffNotes.trim().length > 0,
      },
    },
  };
}

export function applyAmanahImport(imported: ParsedAmanahImport): void {
  savePeople(imported.people);
  saveGratitude(imported.gratitudeEntries);
  savePromptsProgress(imported.journeyProgress);
  localStorage.setItem(NOTES_KEY, imported.kickoffNotes);

  if (imported.treeSettings?.userGender) {
    localStorage.setItem(TREE_SETTINGS_KEY, JSON.stringify({ userGender: imported.treeSettings.userGender }));
  } else {
    localStorage.removeItem(TREE_SETTINGS_KEY);
  }

  try {
    localStorage.removeItem(GRATITUDE_DRAFT_KEY);
  } catch {
    // Non-critical cleanup
  }

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(AMANAH_DATA_IMPORTED_EVENT));
  }
}
