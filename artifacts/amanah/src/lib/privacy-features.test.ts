import assert from 'node:assert/strict';
import test from 'node:test';
import { loadPeople, NOTES_KEY, PEOPLE_KEY, savePeople, seedPeople, type Person } from './people.ts';
import { GRATITUDE_KEY, saveGratitude, seedGratitudeEntries } from './gratitude.ts';
import {
  emptyProgress,
  getJourneySteps,
  loadPromptsProgress,
  PROMPTS_PROGRESS_KEY,
  RAMADAN_JOURNEY_STEPS,
  savePromptsProgress,
  YEAR_ROUND_JOURNEY_STEPS,
} from './prompts.ts';
import {
  buildMailtoHref,
  buildSmsHref,
  collectContactLists,
  membersInOutreachGroup,
} from './outreach.ts';
import { buildAmanahExport, exportFilename } from './backup.ts';

function mockStorage() {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    get length() { return store.size; },
    clear: () => store.clear(),
    getItem: (k: string) => store.get(k) ?? null,
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    removeItem: (k: string) => { store.delete(k); },
    setItem: (k: string, v: string) => { store.set(k, v); },
  };
  return store;
}

test('optional phone and email persist cleanly and stay backward compatible', () => {
  mockStorage();
  const base = seedPeople().slice(0, 2);
  const withContact: Person[] = [
    { ...base[0], phone: '+1 555 010 2233', email: 'mariam@example.com' },
    base[1], // no phone or email
  ];
  savePeople(withContact);

  const loaded = loadPeople();
  assert.equal(loaded.status, 'ok');
  if (loaded.status !== 'ok') return;
  assert.equal(loaded.people[0].phone, '+1 555 010 2233');
  assert.equal(loaded.people[0].email, 'mariam@example.com');
  assert.equal(loaded.people[1].phone, undefined);
  assert.equal(loaded.people[1].email, undefined);
});

test('group outreach filters circles, deduplicates contacts, and builds safe draft links', () => {
  const people: Person[] = [
    { ...seedPeople()[0], branch: 'Immediate Family', phone: '+1 (555) 111-2222', email: 'a@example.com' },
    { ...seedPeople()[2], branch: 'Extended Family', phone: '+1 555 111 2222', email: 'B@example.com' },
    { ...seedPeople()[4], branch: 'Close Friends', phone: '+1 555 333 4444', email: 'friend@example.com' },
  ];

  const family = membersInOutreachGroup(people, 'family');
  assert.equal(family.length, 2);
  const friends = membersInOutreachGroup(people, 'friends');
  assert.equal(friends.length, 1);

  const { phones, emails } = collectContactLists(family);
  assert.equal(phones.length, 1); // deduplicated normalized phone
  assert.deepEqual([...emails].sort(), ['B@example.com', 'a@example.com']);

  const multiMailto = buildMailtoHref(emails, 'Warm hello!', 'Family check-in');
  assert.ok(multiMailto && multiMailto.startsWith('mailto:?'));
  assert.ok(multiMailto.includes('bcc='));

  const singleMailto = buildMailtoHref(['friend@example.com'], 'Hi there');
  assert.ok(singleMailto && singleMailto.startsWith('mailto:friend%40example.com?'));

  const sms = buildSmsHref(['+1 (555) 111-2222', '+1 555 333 4444'], 'Hello everyone');
  assert.equal(sms, 'sms:+15551112222,+15553334444?&body=Hello%20everyone');
  assert.equal(buildSmsHref([], 'Hello'), null);
});

test('single-file export generates dated filename and bundles all localStorage data', () => {
  mockStorage();
  const samplePeople = seedPeople().slice(0, 3);
  samplePeople[0] = { ...samplePeople[0], phone: '+44 20 7946 0011' };
  savePeople(samplePeople);
  saveGratitude(seedGratitudeEntries().slice(0, 2));
  savePromptsProgress({
    ...emptyProgress(),
    completedChallengeIds: ['ramadan-deen-silat', 'year-heart-amanah'],
    assignedPeople: { 'year-heart-amanah': [samplePeople[0].id] },
    stepNotes: { 'year-heart-amanah': 'Call on Sunday afternoon.' },
    journeyMode: 'year_round',
  });
  localStorage.setItem(NOTES_KEY, 'Remember to check in with neighbors.');

  const fixedDate = new Date(2026, 11, 8, 10, 30, 0); // 2026-12-08 local
  assert.equal(exportFilename(fixedDate), 'amanah-data-2026-12-08.json');

  const bundle = buildAmanahExport(fixedDate);
  assert.equal(bundle.app, 'Amanah');
  assert.equal(bundle.filename, 'amanah-data-2026-12-08.json');
  assert.equal(bundle.data.people.length, 3);
  assert.equal(bundle.data.people[0].phone, '+44 20 7946 0011');
  assert.equal(bundle.data.gratitudeEntries.length, 2);
  assert.equal(bundle.data.journeyProgress.journeyMode, 'year_round');
  assert.equal(bundle.data.journeyProgress.stepNotes['year-heart-amanah'], 'Call on Sunday afternoon.');
  assert.equal(bundle.data.kickoffNotes, 'Remember to check in with neighbors.');
  assert.ok(localStorage.getItem(PEOPLE_KEY));
  assert.ok(localStorage.getItem(GRATITUDE_KEY));
  assert.ok(localStorage.getItem(PROMPTS_PROGRESS_KEY));
});

test('year-round mode intentions are distinct, cover all pillars, and persist active mode', () => {
  mockStorage();
  const ramadanIds = new Set(RAMADAN_JOURNEY_STEPS.map((s) => s.id));
  const yearRoundIds = new Set(YEAR_ROUND_JOURNEY_STEPS.map((s) => s.id));
  assert.ok(YEAR_ROUND_JOURNEY_STEPS.length >= 10);
  for (const id of yearRoundIds) {
    assert.equal(ramadanIds.has(id), false, `Expected unique year-round ID, found collision: ${id}`);
  }

  const pillars = new Set(YEAR_ROUND_JOURNEY_STEPS.map((s) => s.pillar));
  assert.deepEqual([...pillars].sort(), ['Appreciate', 'Express', 'Reconnect', 'Remember']);
  assert.ok(YEAR_ROUND_JOURNEY_STEPS.some((s) => s.track === 'deen'));
  assert.ok(YEAR_ROUND_JOURNEY_STEPS.some((s) => s.track === 'dunya'));
  assert.equal(getJourneySteps('ramadan'), RAMADAN_JOURNEY_STEPS);
  assert.equal(getJourneySteps('year_round'), YEAR_ROUND_JOURNEY_STEPS);

  savePromptsProgress({ ...emptyProgress(), journeyMode: 'year_round' });
  const loaded = loadPromptsProgress();
  assert.equal(loaded.status, 'ok');
  if (loaded.status !== 'ok') return;
  assert.equal(loaded.progress.journeyMode, 'year_round');
});
