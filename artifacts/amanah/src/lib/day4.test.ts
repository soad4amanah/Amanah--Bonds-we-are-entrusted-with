import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BRANCHES, seedPeople } from './people.ts';
const SEED_PEOPLE = seedPeople();
import {
  consumeGratitudeDraft, filterGratitude, formatReflectionDate, GRATITUDE_KEY, loadGratitude, PILLARS,
  saveGratitude, saveGratitudeDraft, type GratitudeEntry,
} from './gratitude.ts';
import {
  assignPersonToStep, CONNECTION_PROMPTS, filterJourneySteps, filterPrompts, loadPromptsProgress, pickGentlePrompt,
  pickRamadanAmanah, PROMPTS_PROGRESS_KEY, RAMADAN_AMANAHS, RAMADAN_JOURNEY_STEPS, renderMessageStarter,
  removePersonFromStep, renderReflectionStarter, savePromptsProgress, setStepNote, suggestPeopleForCircles,
  toggleProgressId,
} from './prompts.ts';

function withMemoryStorage(run: (store: Map<string, string>) => void) {
  const store = new Map<string, string>();
  const mock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: mock, configurable: true });
  try {
    run(store);
  } finally {
    store.clear();
  }
}

test('gratitude store seeds warm examples on first load and respects an intentionally empty saved list', () => {
  withMemoryStorage(() => {
    const first = loadGratitude();
    assert.equal(first.status, 'ok');
    assert.equal(first.fresh, true);
    assert.ok(first.entries.length >= 3);

    saveGratitude([]);
    const empty = loadGratitude();
    assert.equal(empty.status, 'ok');
    assert.equal(empty.fresh, false);
    assert.equal(empty.entries.length, 0);
  });
});

test('gratitude store reports corrupt JSON without overwriting it', () => {
  withMemoryStorage((store) => {
    store.set(GRATITUDE_KEY, '{broken');
    const result = loadGratitude();
    assert.equal(result.status, 'corrupt');
    assert.equal(store.get(GRATITUDE_KEY), '{broken');
  });
});

test('gratitude filtering matches pillar, personId, and keyword across text and linked person name', () => {
  const entries: GratitudeEntry[] = [
    { id: '1', text: 'Warm soup on a rainy day', personId: 'seed-aunt', pillar: 'Appreciate', createdAt: new Date().toISOString() },
    { id: '2', text: 'Quiet morning walk', pillar: 'Remember', createdAt: new Date().toISOString() },
  ];
  const names = new Map([['seed-aunt', 'Khadija Rahman']]);
  assert.equal(filterGratitude(entries, { pillar: 'Appreciate' }, names).length, 1);
  assert.equal(filterGratitude(entries, { personId: 'seed-aunt' }, names).length, 1);
  assert.equal(filterGratitude(entries, { query: 'khadija' }, names).length, 1);
  assert.equal(filterGratitude(entries, { query: 'walk' }, names).length, 1);
});

test('gratitude draft handoff saves and consumes once', () => {
  withMemoryStorage(() => {
    saveGratitudeDraft({ text: 'Grateful for ', pillar: 'Express', promptId: 'prompt-express-care-words' });
    const draft = consumeGratitudeDraft();
    assert.ok(draft);
    assert.equal(draft.pillar, 'Express');
    assert.equal(consumeGratitudeDraft(), null);
  });
});

test('formatReflectionDate labels today, yesterday, and recent days cleanly', () => {
  const now = new Date('2026-12-08T15:00:00Z');
  assert.equal(formatReflectionDate('2026-12-08T09:00:00Z', now), 'Today');
  assert.equal(formatReflectionDate('2026-12-07T09:00:00Z', now), 'Yesterday');
  assert.equal(formatReflectionDate('2026-12-05T09:00:00Z', now), '3 days ago');
});

test('connection prompts cover all four pillars, all five relationship circles, and include message starters', () => {
  for (const pillar of PILLARS) {
    assert.ok(CONNECTION_PROMPTS.some((p) => p.pillar === pillar), `missing pillar ${pillar}`);
  }
  for (const branch of BRANCHES) {
    assert.ok(CONNECTION_PROMPTS.some((p) => p.circles.includes(branch)), `missing branch ${branch}`);
  }
  for (const prompt of CONNECTION_PROMPTS) {
    assert.ok(prompt.messageTemplate.trim().length > 20, `missing messageTemplate for ${prompt.id}`);
  }
  assert.ok(filterPrompts(CONNECTION_PROMPTS, { pillar: 'Reconnect', circle: 'Extended Family' }).length >= 1);
});

test('Today’s Ramadan Amanah pairs a real person from the circle and rotates cleanly', () => {
  assert.ok(RAMADAN_AMANAHS.length >= 4);
  const first = pickRamadanAmanah(SEED_PEOPLE, undefined, () => 0);
  assert.ok(first.person, 'should pair with a real person when circle is non-empty');
  const second = pickRamadanAmanah(SEED_PEOPLE, first.pairKey, () => 0);
  assert.notEqual(second.pairKey, first.pairKey);

  const emptyPick = pickRamadanAmanah([], undefined, () => 0);
  assert.equal(emptyPick.person, null);

  const suggested = suggestPeopleForCircles(SEED_PEOPLE, ['Community & Neighbors'], 2);
  assert.ok(suggested.length >= 1);
  assert.equal(suggested[0].branch, 'Community & Neighbors');
});

test('message and reflection starters personalize cleanly with or without a paired person', () => {
  const mom = SEED_PEOPLE[0];
  const withPerson = renderMessageStarter('Ramadan Mubarak{{greetingName}}—thinking of you.', mom);
  assert.ok(withPerson.includes(mom.name.split(' ')[0]));
  assert.equal(renderMessageStarter('Ramadan Mubarak{{greetingName}}—thinking of you.', null), 'Ramadan Mubarak—thinking of you.');
  assert.equal(
    renderMessageStarter('Warm Ramadan greetings{{greetingName}}.', { name: 'Professor David Mensah' }),
    'Warm Ramadan greetings Professor Mensah.',
  );
  assert.equal(
    renderMessageStarter('Warm Ramadan greetings{{greetingName}}.', { name: 'Dr. Salma Ezzat' }),
    'Warm Ramadan greetings Dr. Ezzat.',
  );

  assert.equal(renderReflectionStarter('Grateful for {{person}} today.', mom), `Grateful for ${mom.name} today.`);
  assert.equal(renderReflectionStarter('Grateful for {{person}} today.', null), 'Grateful for someone in my circle today.');
});

test('pickGentlePrompt rotates away from the currently shown prompt when alternatives exist', () => {
  const subset = CONNECTION_PROMPTS.slice(0, 4);
  const picked = pickGentlePrompt(subset, subset[0].id, () => 0);
  assert.ok(picked);
  assert.notEqual(picked.id, subset[0].id);
  assert.equal(pickGentlePrompt([], undefined), null);
});

test('Ramadan Bonds Journey covers expanded tracks and persists multiple people, fulfillment, and private notes', () => {
  assert.ok(RAMADAN_JOURNEY_STEPS.filter((s) => s.track === 'deen').length >= 7);
  assert.ok(RAMADAN_JOURNEY_STEPS.filter((s) => s.track === 'dunya').length >= 7);
  for (const pillar of PILLARS) {
    assert.ok(RAMADAN_JOURNEY_STEPS.some((s) => s.pillar === pillar), `missing journey pillar ${pillar}`);
  }
  withMemoryStorage((store) => {
    const first = loadPromptsProgress();
    assert.equal(first.status, 'ok');
    assert.equal(first.progress.completedChallengeIds.length, 0);
    assert.deepEqual(first.progress.assignedPeople, {});
    assert.deepEqual(first.progress.stepNotes, {});

    const stepId = RAMADAN_JOURNEY_STEPS[0].id;
    const nextIds = toggleProgressId([], stepId);
    const assigned = assignPersonToStep({}, stepId, SEED_PEOPLE[0].id);
    const assignedTwo = assignPersonToStep(assigned, stepId, SEED_PEOPLE[1].id);
    const assignedSamePersonElsewhere = assignPersonToStep(assignedTwo, RAMADAN_JOURNEY_STEPS[1].id, SEED_PEOPLE[0].id);
    const notes = setStepNote({}, stepId, 'Called before Maghrib and shared a warm laugh.');
    savePromptsProgress({
      completedPromptIds: [CONNECTION_PROMPTS[0].id],
      completedChallengeIds: nextIds,
      assignedPeople: assignedSamePersonElsewhere,
      stepNotes: notes,
    });

    assert.equal(filterJourneySteps(RAMADAN_JOURNEY_STEPS, { status: 'fulfilled' }, nextIds).length, 1);
    assert.equal(
      filterJourneySteps(RAMADAN_JOURNEY_STEPS, { status: 'in_progress' }, nextIds).length,
      RAMADAN_JOURNEY_STEPS.length - 1,
    );
    assert.equal(
      filterJourneySteps(RAMADAN_JOURNEY_STEPS, { track: 'dunya', status: 'fulfilled' }, nextIds).length,
      0,
    );

    const reloaded = loadPromptsProgress();
    assert.equal(reloaded.status, 'ok');
    assert.deepEqual(reloaded.progress.completedChallengeIds, [stepId]);
    assert.deepEqual(reloaded.progress.assignedPeople[stepId], [SEED_PEOPLE[0].id, SEED_PEOPLE[1].id]);
    assert.deepEqual(reloaded.progress.assignedPeople[RAMADAN_JOURNEY_STEPS[1].id], [SEED_PEOPLE[0].id]);
    assert.equal(reloaded.progress.stepNotes[stepId], 'Called before Maghrib and shared a warm laugh.');

    const afterRemove = removePersonFromStep(reloaded.progress.assignedPeople, stepId, SEED_PEOPLE[1].id);
    assert.deepEqual(afterRemove[stepId], [SEED_PEOPLE[0].id]);

    // Backward-compatible with legacy saved payloads containing a single assigned person ID.
    store.set(PROMPTS_PROGRESS_KEY, JSON.stringify({
      version: 1,
      completedPromptIds: [],
      completedChallengeIds: [stepId],
      assignedPeople: { [stepId]: SEED_PEOPLE[0].id },
    }));
    const legacyAssigned = loadPromptsProgress();
    assert.equal(legacyAssigned.status, 'ok');
    assert.deepEqual(legacyAssigned.progress.assignedPeople[stepId], [SEED_PEOPLE[0].id]);

    // Legacy payloads lacking assignments and notes also remain valid.
    store.set(PROMPTS_PROGRESS_KEY, JSON.stringify({ version: 1, completedPromptIds: [], completedChallengeIds: [stepId] }));
    const legacy = loadPromptsProgress();
    assert.equal(legacy.status, 'ok');
    assert.deepEqual(legacy.progress.assignedPeople, {});
    assert.deepEqual(legacy.progress.stepNotes, {});

    store.set(PROMPTS_PROGRESS_KEY, 'not-json');
    assert.equal(loadPromptsProgress().status, 'corrupt');
  });
});
