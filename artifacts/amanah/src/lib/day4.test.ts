import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BRANCHES } from './people.ts';
import {
  consumeGratitudeDraft, filterGratitude, formatReflectionDate, GRATITUDE_KEY, loadGratitude, PILLARS,
  saveGratitude, saveGratitudeDraft, type GratitudeEntry,
} from './gratitude.ts';
import {
  CONNECTION_PROMPTS, filterPrompts, loadPromptsProgress, pickGentlePrompt, PRE_RAMADAN_STEPS,
  PROMPTS_PROGRESS_KEY, savePromptsProgress, toggleProgressId,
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
    // leave clean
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

test('connection prompts cover all four pillars and all five relationship circles', () => {
  for (const pillar of PILLARS) {
    assert.ok(CONNECTION_PROMPTS.some((p) => p.pillar === pillar), `missing pillar ${pillar}`);
  }
  for (const branch of BRANCHES) {
    assert.ok(CONNECTION_PROMPTS.some((p) => p.circles.includes(branch)), `missing branch ${branch}`);
  }
  assert.ok(filterPrompts(CONNECTION_PROMPTS, { pillar: 'Reconnect', circle: 'Extended Family' }).length >= 1);
});

test('pickGentlePrompt rotates away from the currently shown prompt when alternatives exist', () => {
  const subset = CONNECTION_PROMPTS.slice(0, 4);
  const picked = pickGentlePrompt(subset, subset[0].id, () => 0);
  assert.ok(picked);
  assert.notEqual(picked.id, subset[0].id);
  assert.equal(pickGentlePrompt([], undefined), null);
});

test('Pre-Ramadan Challenge covers both deen and dunya tracks and persists self-paced progress cleanly', () => {
  assert.ok(PRE_RAMADAN_STEPS.filter((s) => s.track === 'deen').length >= 4);
  assert.ok(PRE_RAMADAN_STEPS.filter((s) => s.track === 'dunya').length >= 4);
  withMemoryStorage((store) => {
    const first = loadPromptsProgress();
    assert.equal(first.status, 'ok');
    assert.equal(first.progress.completedChallengeIds.length, 0);

    const nextIds = toggleProgressId([], PRE_RAMADAN_STEPS[0].id);
    savePromptsProgress({ completedPromptIds: [CONNECTION_PROMPTS[0].id], completedChallengeIds: nextIds });

    const reloaded = loadPromptsProgress();
    assert.equal(reloaded.status, 'ok');
    assert.deepEqual(reloaded.progress.completedChallengeIds, [PRE_RAMADAN_STEPS[0].id]);
    assert.deepEqual(reloaded.progress.completedPromptIds, [CONNECTION_PROMPTS[0].id]);

    store.set(PROMPTS_PROGRESS_KEY, 'not-json');
    assert.equal(loadPromptsProgress().status, 'corrupt');
  });
});
