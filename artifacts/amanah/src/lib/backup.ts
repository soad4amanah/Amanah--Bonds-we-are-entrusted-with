import { loadGratitude, type GratitudeEntry } from './gratitude.ts';
import { loadPeople, NOTES_KEY, todayKey, type Person } from './people.ts';
import { emptyProgress, loadPromptsProgress, type PromptsProgress } from './prompts.ts';

const TREE_SETTINGS_KEY = 'amanah.treeSettings.v1';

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
