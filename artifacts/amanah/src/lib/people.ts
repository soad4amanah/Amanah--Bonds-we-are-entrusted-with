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
  phone?: string;
  email?: string;
}

export const ROOT_ID = 'you';
export const SOON_WINDOW = 3;
export const PRIMARY_ROLES = [
  'Family', 'Mother', 'Father', 'Sister', 'Brother', 'Grandmother', 'Grandfather',
  'Aunt', 'Uncle', 'Cousin', 'Friend', 'Mentor', 'Teacher', 'Elder', 'Neighbor', 'Community',
] as const;

/** Shared by the form and future tree: never mutate people order on the board. */
export function getAnchorOptions(people: Person[], editingId?: string, search = ''): Person[] {
  const blocked = editingId ? descendantsOf(people, editingId) : new Set<string>();
  const query = search.trim().toLocaleLowerCase();
  return people
    .filter((p) => !blocked.has(p.id) && (
      !query || [p.name, p.branch, ...p.roles].some((value) => value.toLocaleLowerCase().includes(query))
    ))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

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
    s({ id: 'seed-aunt', name: 'Khadija Rahman', branch: 'Extended Family', parentId: 'seed-mother', roles: ['Aunt', 'Neighbor'], freqDays: 10, daysAgo: 8, notes: 'Brought soup when I was sick. Return her dish, and the recipe card.', context: 'Maternal aunt; two doors down on Cedar St' }),
    s({ id: 'seed-grandfather', name: 'Ibrahim Haddad', branch: 'Extended Family', parentId: 'seed-mother', roles: ['Grandfather'], freqDays: 14, daysAgo: 16, notes: 'Hard of hearing on calls — video works better. Ask about his garden.', context: 'Maternal grandfather; retired teacher' }),
    s({ id: 'seed-friend1', name: 'Priya Natarajan', branch: 'Close Friends', parentId: ROOT_ID, roles: ['Best friend'], freqDays: 7, daysAgo: 2, notes: 'Her thesis defense is on the 18th.', context: 'University roommate' }),
    s({ id: 'seed-friend2', name: 'Daniel Okafor', branch: 'Close Friends', parentId: ROOT_ID, roles: ['Friend', 'Running partner'], freqDays: 14, daysAgo: 21, notes: 'Owe him a reply about the autumn half-marathon.', context: 'Saturday run club' }),
    s({ id: 'seed-mentor', name: 'Dr. Salma Ezzat', branch: 'Mentors & Elders', parentId: ROOT_ID, roles: ['Mentor'], freqDays: 30, daysAgo: 27, notes: 'Share the update on the grant proposal she reviewed.', context: 'Former thesis advisor' }),
    s({ id: 'seed-neighbor', name: 'Walter Brennan', branch: 'Community & Neighbors', parentId: ROOT_ID, roles: ['Neighbor'], freqDays: 7, daysAgo: 3, notes: 'Lives alone since spring. Offer help with groceries.', context: 'Apartment 4B' }),
    s({ id: 'seed-community', name: 'Amina Diallo', branch: 'Community & Neighbors', parentId: ROOT_ID, roles: ['Community organizer'], freqDays: 21, daysAgo: 9, notes: 'Coordinates the food pantry volunteer rota.', context: 'Community centre' }),
    s({ id: 'seed-father', name: 'Omar Haddad', branch: 'Immediate Family', parentId: ROOT_ID, roles: ['Father'], freqDays: 3, daysAgo: 1, notes: 'Ask about the bookshelf he is building. Sunday mornings are a good time to call.', context: 'Lives in Amman with Mariam' }),
    s({ id: 'seed-sister', name: 'Layla Haddad', branch: 'Immediate Family', parentId: 'seed-mother', roles: ['Sister'], freqDays: 7, daysAgo: 8, notes: 'Settling into her new flat. Ask whether she found a reading chair.', context: 'Younger sister in Manchester' }),
    s({ id: 'seed-maternal-grandmother', name: 'Fatima Rahman', branch: 'Extended Family', parentId: 'seed-mother', roles: ['Grandmother', 'Elder'], freqDays: 7, daysAgo: 6, notes: 'Enjoys sharing family recipes. Leave time for a long conversation.', context: 'Maternal grandmother in Amman' }),
    s({ id: 'seed-paternal-grandmother', name: 'Nadia Haddad', branch: 'Extended Family', parentId: 'seed-father', roles: ['Grandmother'], freqDays: 10, daysAgo: 3, notes: 'Send a photo of the balcony plants she helped choose.', context: 'Paternal grandmother in Beirut' }),
    s({ id: 'seed-paternal-grandfather', name: 'Hassan Haddad', branch: 'Extended Family', parentId: 'seed-father', roles: ['Grandfather', 'Elder'], freqDays: 14, daysAgo: 15, notes: 'Ask about the old family photographs he is organizing.', context: 'Paternal grandfather in Beirut' }),
    s({ id: 'seed-maternal-uncle', name: 'Samir Rahman', branch: 'Extended Family', parentId: 'seed-mother', roles: ['Uncle'], freqDays: 21, daysAgo: 19, notes: 'His pottery class has started. Ask what he made first.', context: 'Maternal uncle in Leeds' }),
    s({ id: 'seed-paternal-aunt', name: 'Rania Haddad', branch: 'Extended Family', parentId: 'seed-father', roles: ['Aunt'], freqDays: 14, daysAgo: 4, notes: 'Loves book recommendations. Share the novel from the library.', context: 'Paternal aunt in Edinburgh' }),
    s({ id: 'seed-paternal-uncle', name: 'Tariq Haddad', branch: 'Extended Family', parentId: 'seed-father', roles: ['Uncle', 'Teacher'], freqDays: 30, daysAgo: 32, notes: 'Ask how the school garden project is coming along.', context: 'Paternal uncle in Bristol' }),
    s({ id: 'seed-cousin-study', name: 'Noor Rahman', branch: 'Extended Family', parentId: 'seed-aunt', roles: ['Cousin', 'Study Partner'], gender: 'female', genderManual: true, freqDays: 7, daysAgo: 5, notes: 'Planning a quiet study session together this weekend.', context: 'Khadija’s daughter; studying architecture' }),
    s({ id: 'seed-cousin-maternal', name: 'Adam Rahman', branch: 'Extended Family', parentId: 'seed-maternal-uncle', roles: ['Cousin'], gender: 'male', genderManual: true, freqDays: 14, daysAgo: 2, notes: 'Recently adopted a cat. Ask how the first week went.', context: 'Samir’s son in Leeds' }),
    s({ id: 'seed-cousin-paternal', name: 'Leena Haddad', branch: 'Extended Family', parentId: 'seed-paternal-aunt', roles: ['Cousin', 'Walking Partner'], gender: 'female', genderManual: true, freqDays: 14, daysAgo: 17, notes: 'Would enjoy a walk when she is next in town.', context: 'Rania’s daughter in Edinburgh' }),
    s({ id: 'seed-friend-community', name: 'Sofia Martinez', branch: 'Close Friends', parentId: ROOT_ID, roles: ['Friend', 'Community Volunteer'], gender: 'female', genderManual: true, freqDays: 10, daysAgo: 9, notes: 'Volunteering at the food pantry together. Ask about her new workshop.', context: 'Friend from the neighborhood community kitchen' }),
    s({ id: 'seed-friend-james', name: 'James Chen', branch: 'Close Friends', parentId: ROOT_ID, roles: ['Friend'], gender: 'male', genderManual: true, freqDays: 21, daysAgo: 6, notes: 'Enjoys exchanging playlists. Send the piano album he might like.', context: 'Former colleague in London' }),
    s({ id: 'seed-friend-hana', name: 'Hana Suzuki', branch: 'Close Friends', parentId: 'seed-friend1', roles: ['Friend', 'Book Club'], freqDays: 14, daysAgo: 14, notes: 'Ask what she thought of the book club ending.', context: 'Met through Priya at book club' }),
    s({ id: 'seed-teacher', name: 'Professor David Mensah', branch: 'Mentors & Elders', parentId: ROOT_ID, roles: ['Teacher', 'Mentor'], gender: 'male', genderManual: true, freqDays: 30, daysAgo: 28, notes: 'Thank him for recommending the community research project.', context: 'Former history teacher' }),
    s({ id: 'seed-elder', name: 'Grace Thompson', branch: 'Mentors & Elders', parentId: 'seed-neighbor', roles: ['Elder', 'Neighbor'], gender: 'female', genderManual: true, freqDays: 14, daysAgo: 5, notes: 'Enjoys talking about local history. Ask about the photo exhibition.', context: 'Met at Walter’s building gathering' }),
    s({ id: 'seed-neighbor-mei', name: 'Mei Lin', branch: 'Community & Neighbors', parentId: ROOT_ID, roles: ['Neighbor'], gender: 'female', genderManual: true, freqDays: 14, daysAgo: 12, notes: 'Offered to share seedlings. Ask when would suit her.', context: 'Community garden plot next to ours' }),
    s({ id: 'seed-community-ahmed', name: 'Ahmed Saleh', branch: 'Community & Neighbors', parentId: 'seed-community', roles: ['Community', 'Friend'], gender: 'male', genderManual: true, freqDays: 21, daysAgo: 23, notes: 'Helping organize a neighborhood meal. Ask what support would be useful.', context: 'Met through Amina at the community centre' }),
    s({ id: 'seed-neighbor-alex', name: 'Alex Morgan', branch: 'Community & Neighbors', parentId: ROOT_ID, roles: ['Neighbor', 'Cycling Partner'], freqDays: 14, daysAgo: 1, notes: 'Shared a bike repair kit. Bring it back on the next ride.', context: 'Across the hall, apartment 4A' }),
  ];
}

// ---------- storage ----------
export const PEOPLE_KEY = 'amanah.people.v1';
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
  const validPhone = p.phone === undefined || typeof p.phone === 'string';
  const validEmail = p.email === undefined || typeof p.email === 'string';
  return (
    typeof p.id === 'string' && typeof p.name === 'string' &&
    BRANCHES.includes(p.branch as Branch) && typeof p.parentId === 'string' &&
    Array.isArray(p.roles) && p.roles.every((r) => typeof r === 'string') &&
    Number.isInteger(p.freqDays) && (p.freqDays as number) > 0 &&
    Number.isInteger(p.daysAgo) && (p.daysAgo as number) >= 0 &&
    typeof p.notes === 'string' && typeof p.context === 'string' &&
    validPhone && validEmail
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
  const serialized = JSON.stringify(data);
  // Avoid rebroadcasting identical state when another preview synchronizes it.
  if (localStorage.getItem(PEOPLE_KEY) !== serialized) localStorage.setItem(PEOPLE_KEY, serialized);
}
