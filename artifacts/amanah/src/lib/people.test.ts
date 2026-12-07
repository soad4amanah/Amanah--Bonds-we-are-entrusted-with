import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  BRANCHES, PRIMARY_ROLES, ROOT_ID, NOTES_KEY, descendantsOf,
  getAnchorOptions, inferGender, isDue, isSoon, loadPeople,
  resolveGender, savePeople, seedPeople,
} from './people.ts';

const storage = new Map<string, string>();
let storageWrites = 0;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      storageWrites += 1;
      storage.set(key, value);
    },
  },
});
beforeEach(() => { storage.clear(); storageWrites = 0; });

test('synchronizing identical people does not rebroadcast storage updates between previews', () => {
  const people = seedPeople();
  savePeople(people);
  assert.equal(storageWrites, 1);
  savePeople(people.map((p) => ({ ...p })));
  assert.equal(storageWrites, 1);
  savePeople([...people, { ...people[0], id: 'added-person', name: 'Added Person' }]);
  assert.equal(storageWrites, 2);
  const loaded = loadPeople();
  assert.equal(loaded.status, 'ok');
  if (loaded.status === 'ok') assert.equal(loaded.people.length, 29);
});

test('a clean first load immediately returns the full default circle without needing reset', () => {
  assert.equal(storage.size, 0);
  const loaded = loadPeople();
  assert.equal(loaded.status, 'ok');
  if (loaded.status !== 'ok') throw new Error('Clean first load failed');
  assert.equal(loaded.fresh, true);
  assert.equal(loaded.people.length, 28);
  assert.deepEqual(loaded.people, seedPeople());
  assert.equal(new Set(loaded.people.map((p) => p.id)).size, 28);
  assert.deepEqual(new Set(loaded.people.map((p) => p.branch)), new Set(BRANCHES));
  const ids = new Set(loaded.people.map((p) => p.id));
  assert.ok(loaded.people.every((p) => p.parentId === ROOT_ID || ids.has(p.parentId)));
  assert.equal(loaded.people.filter(isDue).length, 9);
  assert.equal(loaded.people.filter(isSoon).length, 10);
  assert.equal(loaded.people.filter((p) => !isDue(p) && !isSoon(p)).length, 9);
});

test('the default circle persists as one store and reloads without reseeding or duplication', () => {
  const first = loadPeople();
  if (first.status !== 'ok') throw new Error('Clean first load failed');
  savePeople(first.people);
  assert.equal(storage.size, 1);
  const reloaded = loadPeople();
  assert.equal(reloaded.status, 'ok');
  if (reloaded.status !== 'ok') throw new Error('Reload failed');
  assert.equal(reloaded.fresh, false);
  assert.deepEqual(reloaded.people, first.people);
  assert.equal(reloaded.people.length, 28);
});

test('an intentionally empty saved circle is not mistaken for a clean first visit', () => {
  savePeople([]);
  const loaded = loadPeople();
  assert.equal(loaded.status, 'ok');
  if (loaded.status !== 'ok') throw new Error('Empty saved circle failed to load');
  assert.equal(loaded.fresh, false);
  assert.deepEqual(loaded.people, []);
});

test('expanded samples have unique IDs, all branches, valid anchors, and no cycles', () => {
  const people = seedPeople();
  assert.equal(people.length, 28);
  const ids = new Set(people.map((p) => p.id));
  assert.equal(ids.size, people.length);
  assert.deepEqual(new Set(people.map((p) => p.branch)), new Set(BRANCHES));
  for (const person of people) {
    assert.ok(person.parentId === ROOT_ID || ids.has(person.parentId));
    const visited = new Set([person.id]);
    let parentId = person.parentId;
    while (parentId !== ROOT_ID) {
      assert.ok(!visited.has(parentId), `Cycle for ${person.name}`);
      visited.add(parentId);
      parentId = people.find((p) => p.id === parentId)!.parentId;
    }
  }
  for (const role of ['Grandmother', 'Grandfather', 'Mother', 'Father', 'Aunt', 'Uncle', 'Sister', 'Brother', 'Cousin', 'Friend', 'Mentor', 'Teacher', 'Neighbor', 'Community']) {
    assert.ok(people.some((p) => p.roles.includes(role)), role);
    assert.ok(PRIMARY_ROLES.some((r) => r === role));
  }
});

test('samples include multi-role people and a mix of non-overlapping check-in states', () => {
  const people = seedPeople();
  assert.ok(people.some((p) => p.roles.includes('Aunt') && p.roles.includes('Neighbor')));
  assert.ok(people.some((p) => p.roles.includes('Cousin') && p.roles.includes('Study Partner')));
  assert.ok(people.some((p) => p.roles.includes('Friend') && p.roles.includes('Community Volunteer')));
  assert.ok(people.some(isDue));
  assert.ok(people.some(isSoon));
  assert.ok(people.some((p) => !isDue(p) && !isSoon(p)));
  assert.ok(people.every((p) => !(isDue(p) && isSoon(p))));
});

test('anchor options sort names without reordering people, and search names or secondary roles', () => {
  const people = seedPeople();
  const originalIds = people.map((p) => p.id);
  const names = getAnchorOptions(people).map((p) => p.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
  assert.deepEqual(people.map((p) => p.id), originalIds);
  assert.deepEqual(getAnchorOptions(people, undefined, '  KHADIJA ').map((p) => p.id), ['seed-aunt']);
  assert.ok(getAnchorOptions(people, undefined, 'neighbor').some((p) => p.id === 'seed-aunt'));
  assert.equal(getAnchorOptions(people, undefined, 'immediate family').length, people.filter((p) => p.branch === 'Immediate Family').length);
  assert.equal(getAnchorOptions(people, undefined, 'not-a-real-name').length, 0);
});

test('editing excludes self and descendants even when searching by role', () => {
  const people = seedPeople();
  const blocked = descendantsOf(people, 'seed-mother');
  assert.ok(blocked.has('seed-cousin-study'));
  for (const query of ['', 'Cousin', 'Mariam', 'Extended Family']) {
    assert.ok(getAnchorOptions(people, 'seed-mother', query).every((p) => !blocked.has(p.id)));
  }
});

test('kinship inference and explicit overrides remain supported', () => {
  for (const role of ['Mother', 'Sister', 'Grandmother', 'Aunt']) assert.equal(inferGender([role]), 'female');
  for (const role of ['Father', 'Brother', 'Grandfather', 'Uncle']) assert.equal(inferGender([role]), 'male');
  assert.equal(inferGender(['Cousin']), undefined);
  assert.equal(resolveGender({ roles: ['Aunt'], gender: 'unspecified', genderManual: true }), 'unspecified');
  assert.equal(resolveGender({ roles: ['Father'], gender: 'female', genderManual: false }), 'male');
});

test('existing local people are preserved until an explicit sample reset; notes are separate', () => {
  const original = seedPeople().slice(0, 1).map((p) => ({ ...p, name: 'My saved person' }));
  savePeople(original);
  const loaded = loadPeople();
  assert.equal(loaded.status, 'ok');
  if (loaded.status !== 'ok') throw new Error('Failed to load people');
  assert.equal(loaded.people.length, 1);
  assert.equal(loaded.people[0].name, 'My saved person');
  localStorage.setItem(NOTES_KEY, 'Keep my kickoff notes');
  savePeople(seedPeople());
  const reset = loadPeople();
  assert.equal(reset.status, 'ok');
  if (reset.status === 'ok') assert.equal(reset.people.length, 28);
  assert.equal(localStorage.getItem(NOTES_KEY), 'Keep my kickoff notes');
});
