import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedPeople, ROOT_ID, type Person } from './people.ts';
import { buildTreeLayout, getDirectConnections, getPathToYou, isTreeEdgeHighlighted, matchesTreeFilter, TREE_FILTERS } from './family-tree.ts';
import { getMahramAwareness } from './mahram.ts';
import { buildExportSvg } from './tree-export.ts';

const people = seedPeople();
const layout = buildTreeLayout(people);
const cousin = people.find((p) => p.id === 'seed-cousin-study')!;
const aunt = people.find((p) => p.id === 'seed-aunt')!;

test('all 28 people appear exactly once, and You is at the center of the five bands', () => {
  assert.equal(layout.nodes.length, 29);
  assert.equal(new Set(layout.nodes.map((n) => n.id)).size, 29);
  assert.equal(layout.edges.length, 28);
  assert.equal(layout.bands.length, 5);
  const root = layout.nodes.find((n) => n.id === ROOT_ID)!;
  assert.equal(root.x + root.width / 2, layout.width / 2);
  assert.equal(root.y + root.height / 2, layout.height / 2);
});

test('separation passes keep all cards inside bounds and non-overlapping', () => {
  for (const a of layout.nodes) {
    assert.ok(a.x >= 0 && a.y >= 0);
    assert.ok(a.x + a.width <= layout.width && a.y + a.height <= layout.height);
    for (const b of layout.nodes) {
      if (a.id === b.id) continue;
      assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
        `${a.id} overlaps ${b.id}`);
    }
  }
});

test('SVG routes detour around intermediate cards and preserve real anchors', () => {
  for (const edge of layout.edges) {
    const p = people.find((person) => person.id === edge.target)!;
    assert.equal(edge.source, p.parentId);
    assert.match(edge.path, /^M /);
    assert.ok(!/NaN|Infinity/.test(edge.path));
    const parts = [...edge.path.matchAll(/([MLQ])\s+([-\d.]+)\s+([-\d.]+)(?:\s+([-\d.]+)\s+([-\d.]+))?/g)];
    let from = { x: 0, y: 0 };
    for (const match of parts) {
      const control = { x: Number(match[2]), y: Number(match[3]) };
      const to = match[1] === 'Q' ? { x: Number(match[4]), y: Number(match[5]) } : control;
      if (match[1] !== 'M') {
        for (let i = 0; i <= 30; i++) {
          const t = i / 30;
          const sample = match[1] === 'Q'
            ? { x: (1 - t) ** 2 * from.x + 2 * t * (1 - t) * control.x + t ** 2 * to.x, y: (1 - t) ** 2 * from.y + 2 * t * (1 - t) * control.y + t ** 2 * to.y }
            : { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
          for (const node of layout.nodes) {
            if (node.id === edge.source || node.id === edge.target) continue;
            assert.ok(!(sample.x > node.x && sample.x < node.x + node.width && sample.y > node.y && sample.y < node.y + node.height),
              `${edge.id} crosses ${node.id}`);
          }
        }
      }
      from = to;
    }
  }
  assert.equal(layout.edges.find((e) => e.target === cousin.id)!.kind, 'cousin');
  assert.equal(layout.edges.find((e) => e.target === 'seed-father')!.kind, 'immediate');
  assert.equal(layout.edges.find((e) => e.target === 'seed-neighbor')!.kind, 'circle');
});

test('filters honor multi-role records and never highlight unrelated root cross-lines', () => {
  assert.ok(matchesTreeFilter(aunt, 'Family'));
  assert.ok(matchesTreeFilter(aunt, 'Neighbors'));
  assert.ok(matchesTreeFilter(people.find((p) => p.id === 'seed-friend-community')!, 'Community'));
  for (const filter of TREE_FILTERS.filter((f) => f !== 'All')) {
    assert.ok(people.some((p) => matchesTreeFilter(p, filter)), filter);
    for (const edge of layout.edges.filter((e) => e.source === ROOT_ID)) {
      const target = people.find((p) => p.id === edge.target)!;
      if (!matchesTreeFilter(target, filter)) assert.equal(isTreeEdgeHighlighted(edge, people, filter), false);
    }
  }
});

test('path and direct connections retain cousin to aunt to mother to You', () => {
  assert.deepEqual(getPathToYou(people, cousin.id), [cousin.id, aunt.id, 'seed-mother', ROOT_ID]);
  const direct = getDirectConnections(people, aunt.id).map((p) => p.id);
  assert.ok(direct.includes('seed-mother'));
  assert.ok(direct.includes(cousin.id));
  assert.ok(!direct.includes(aunt.id));
});

test('empty, missing-anchor, and cyclic records produce finite safe layouts', () => {
  assert.equal(buildTreeLayout([]).nodes.length, 1);
  const malformed: Person[] = [
    { ...aunt, id: 'a', parentId: 'b' },
    { ...cousin, id: 'b', parentId: 'a' },
    { ...aunt, id: 'c', parentId: 'missing' },
  ];
  assert.ok(buildTreeLayout(malformed).edges.every((edge) => edge.source === ROOT_ID));
  assert.deepEqual(getPathToYou(malformed, 'a'), ['a', 'b', ROOT_ID]);
});

test('larger same-tier circles remain collision-free without mutating saved people', () => {
  const many = Array.from({ length: 45 }, (_, i) => ({ ...cousin, id: `c-${i}`, name: `Cousin ${i}`, parentId: ROOT_ID }));
  const copy = JSON.stringify(many);
  const expanded = buildTreeLayout(many);
  assert.equal(expanded.nodes.length, 46);
  assert.equal(JSON.stringify(many), copy);
  const row = expanded.nodes.filter((n) => n.tier === 2).sort((a, b) => a.x - b.x);
  for (let i = 1; i < row.length; i++) assert.ok(row[i].x >= row[i - 1].x + row[i - 1].width + 40);
});

test('Mahram aid distinguishes lineal, collateral, cousins, same gender, and missing context', () => {
  const mother = people.find((p) => p.id === 'seed-mother')!;
  assert.equal(getMahramAwareness(mother, 'male').kind, 'blood');
  assert.match(getMahramAwareness(mother, 'male').label, /Lineal/);
  assert.equal(getMahramAwareness(aunt, 'male').kind, 'blood');
  assert.equal(getMahramAwareness(cousin, 'male').kind, 'non-mahram');
  assert.equal(getMahramAwareness(cousin, 'female').kind, 'same-gender');
  assert.equal(getMahramAwareness({ ...cousin, gender: undefined, genderManual: false }, 'male').kind, 'unknown');
  assert.equal(getMahramAwareness({ ...aunt, context: 'Aunt by marriage' }, 'male').kind, 'unknown');
  assert.equal(getMahramAwareness({ ...mother, gender: 'male', genderManual: true }, 'female').kind, 'unknown');
  assert.equal(getMahramAwareness({ ...aunt, roles: ['Neighbor'], gender: 'female', genderManual: true }, 'male').kind, 'non-mahram');
});

test('clean export contains the tree but excludes check-in badges and private care notes', () => {
  const { svg, width, height } = buildExportSvg(layout);
  assert.ok(width > layout.width && height > layout.height);
  assert.match(svg, /Amanah/);
  assert.match(svg, />You<\/text>/);
  for (const person of people) {
    assert.ok(!svg.includes(person.notes));
    assert.ok(!svg.includes(person.context));
  }
  assert.ok(!/foreignObject|<script|href=|Due for a check-in|Today|Coming up in|blood mahram/i.test(svg));
  assert.equal((svg.match(/<path /g) ?? []).length, 28);
  const unsafe = buildExportSvg(buildTreeLayout([{ ...aunt, name: '<img onerror="bad">', id: 'unsafe', parentId: ROOT_ID }])).svg;
  assert.ok(!unsafe.includes('<img'));
  assert.match(unsafe, /&lt;img/);
});
