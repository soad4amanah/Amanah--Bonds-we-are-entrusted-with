export const BRANCHES = [
  'Immediate Family',
  'Extended Family',
  'Close Friends',
  'Mentors & Elders',
  'Community & Neighbors',
] as const;
export type Branch = (typeof BRANCHES)[number];
export type Gender = 'female' | 'male' | 'unspecified';

export interface Person {
  id: string;
  name: string;
  branch: Branch;
  parentId: string; // 'you' or another person's id
  roles: string[];
  gender?: Gender;
  genderManual?: boolean; // true when chosen by hand; overrides inference
  freqDays: number;
  daysAgo: number;
  notes: string;
  context: string;
}

export const ROOT_ID = 'you';
export const SOON_WINDOW = 3;

const FEMALE = ['mother', 'mom', 'mum', 'sister', 'aunt', 'grandmother', 'grandma', 'daughter', 'wife', 'niece'];
const MALE = ['father', 'dad', 'brother', 'uncle', 'grandfather', 'grandpa', 'son', 'husband', 'nephew'];

export function inferGender(roles: string[]): Gender | undefined {
  for (const r of roles) {
    const w = r.trim().toLowerCase();
    if (FEMALE.includes(w)) return 'female';
    if (MALE.includes(w)) return 'male';
  }
  return undefined;
}

export function resolveGender(p: Pick<Person, 'roles' | 'gender' | 'genderManual'>): Gender | undefined {
  if (p.genderManual) return p.gender;
  return inferGender(p.roles);
}

export const isDue = (p: Person) => p.daysAgo >= p.freqDays;
export const isSoon = (p: Person) => !isDue(p) && p.freqDays - p.daysAgo <= SOON_WINDOW;
export const daysUntil = (p: Person) => p.freqDays - p.daysAgo;

export function newId() {
  return 'p_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

/** ids of p and all its descendants — invalid choices as p's anchor */
export function descendantsOf(people: Person[], id: string): Set<string> {
  const out = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const p of people) {
      if (!out.has(p.id) && out.has(p.parentId)) {
        out.add(p.id);
        grew = true;
      }
    }
  }
  return out;
}

export function rhythmLabel(d: number) {
  if (d === 1) return 'Daily';
  if (d === 7) return 'Weekly';
  if (d === 14) return 'Every two weeks';
  if (d === 30) return 'Monthly';
  if (d % 7 === 0) return `Every ${d / 7} weeks`;
  return `Every ${d} days`;
}

export function lastContactLabel(d: number) {
  if (d === 0) return 'Today';
  if (d === 1) return 'Yesterday';
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  return `${Math.round(d / 30)} months ago`;
}

export function seedPeople(): Person[] {
  const s = (p: Omit<Person, 'gender' | 'genderManual'> & Partial<Person>): Person => ({ ...p });
  return [
    s({ id: 'seed-mother', name: 'Mariam Haddad', branch: 'Immediate Family', parentId: ROOT_ID, roles: ['Mother'], freqDays: 3, daysAgo: 4, notes: 'Ask how her knee is after physio. She loves voice notes more than texts.', context: 'Lives in Amman' }),
    s({ id: 'seed-brother', name: 'Yusuf Haddad', branch: 'Immediate Family', parentId: 'seed-mother', roles: ['Brother'], freqDays: 7, daysAgo: 5, notes: 'Starting his new job at the clinic next month.', context: 'Toronto, 7 hours behind' }),
    s({ id: 'seed-aunt', name: 'Khadija Rahman', branch: 'Extended Family', parentId: 'seed-mother', roles: ['Aunt', 'Neighbor'], freqDays: 10, daysAgo: 8, notes: 'Brought soup when I was sick. Return her dish, and the recipe card.', context: 'Two doors down on Cedar St' }),
    s({ id: 'seed-grandfather', name: 'Ibrahim Haddad', branch: 'Extended Family', parentId: 'seed-mother', roles: ['Grandfather'], freqDays: 14, daysAgo: 16, notes: 'Hard of hearing on calls — video works better. Ask about his garden.', context: 'Retired teacher' }),
    s({ id: 'seed-friend1', name: 'Priya Natarajan', branch: 'Close Friends', parentId: ROOT_ID, roles: ['Best friend'], freqDays: 7, daysAgo: 2, notes: 'Her thesis defense is on the 18th.', context: 'University roommate' }),
    s({ id: 'seed-friend2', name: 'Daniel Okafor', branch: 'Close Friends', parentId: ROOT_ID, roles: ['Friend', 'Running partner'], freqDays: 14, daysAgo: 21, notes: 'Owe him a reply about the autumn half-marathon.', context: 'Saturday run club' }),
    s({ id: 'seed-mentor', name: 'Dr. Salma Ezzat', branch: 'Mentors & Elders', parentId: ROOT_ID, roles: ['Mentor'], freqDays: 30, daysAgo: 27, notes: 'Share the update on the grant proposal she reviewed.', context: 'Former thesis advisor' }),
    s({ id: 'seed-neighbor', name: 'Walter Brennan', branch: 'Community & Neighbors', parentId: ROOT_ID, roles: ['Neighbor'], freqDays: 7, daysAgo: 3, notes: 'Lives alone since spring. Offer help with groceries.', context: 'Apartment 4B' }),
    s({ id: 'seed-community', name: 'Amina Diallo', branch: 'Community & Neighbors', parentId: ROOT_ID, roles: ['Community organizer'], freqDays: 21, daysAgo: 9, notes: 'Coordinates the food pantry volunteer rota.', context: 'Community centre' }),
  ];
}

// ---------- storage ----------
const PEOPLE_KEY = 'amanah.people.v1';
export const NOTES_KEY = 'amanah.kickoffNotes.v1';

interface Stored {
  version: 1;
  anchorDate: string; // YYYY-MM-DD local; daysAgo values are relative to this
  people: Person[];
}

export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function dayDiff(fromKey: string, toKey: string) {
  const [a, b] = [fromKey, toKey].map((k) => {
    const [y, m, d] = k.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.max(0, Math.round((b - a) / 86400000));
}

function validPerson(x: unknown): x is Person {
  if (!x || typeof x !== 'object') return false;
  const p = x as Record<string, unknown>;
  return (
    typeof p.id === 'string' && typeof p.name === 'string' &&
    BRANCHES.includes(p.branch as Branch) && typeof p.parentId === 'string' &&
    Array.isArray(p.roles) && p.roles.every((r) => typeof r === 'string') &&
    Number.isInteger(p.freqDays) && (p.freqDays as number) > 0 &&
    Number.isInteger(p.daysAgo) && (p.daysAgo as number) >= 0 &&
    typeof p.notes === 'string' && typeof p.context === 'string'
  );
}

export type LoadResult =
  | { status: 'ok'; people: Person[]; fresh: boolean }
  | { status: 'corrupt'; error: string; raw: string };

export function loadPeople(): LoadResult {
  let raw: string | null;
  try {
    raw = localStorage.getItem(PEOPLE_KEY);
  } catch (e) {
    return { status: 'corrupt', error: 'Browser storage is unavailable: ' + String(e), raw: '' };
  }
  if (raw === null) return { status: 'ok', people: seedPeople(), fresh: true };
  try {
    const data = JSON.parse(raw) as Stored;
    if (!data || !Array.isArray(data.people) || typeof data.anchorDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.anchorDate))
      throw new Error('Unexpected structure');
    if (!data.people.every(validPerson)) throw new Error('One or more saved people have invalid fields');
    const elapsed = dayDiff(data.anchorDate, todayKey());
    const ids = new Set(data.people.map((p) => p.id));
    const people = data.people.map((p) => ({
      ...p,
      daysAgo: p.daysAgo + elapsed,
      parentId: p.parentId === p.id || (p.parentId !== ROOT_ID && !ids.has(p.parentId)) ? ROOT_ID : p.parentId,
    }));
    return { status: 'ok', people, fresh: false };
  } catch (e) {
    return { status: 'corrupt', error: e instanceof Error ? e.message : String(e), raw };
  }
}

export function savePeople(people: Person[]) {
  const data: Stored = { version: 1, anchorDate: todayKey(), people };
  localStorage.setItem(PEOPLE_KEY, JSON.stringify(data));
}
