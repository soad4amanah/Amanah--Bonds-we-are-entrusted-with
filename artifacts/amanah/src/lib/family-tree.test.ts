import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seedPeople, ROOT_ID, type Person } from './people.ts';
import { buildTreeLayout, getDirectConnections, getPathToYou, getTreeFocusState, isTreeEdgeHighlighted, matchesTreeFilter, TREE_FILTERS } from './family-tree.ts';
import { getMahramAwareness } from './mahram.ts';
import { buildExportSvg, buildFocusedExportLayout } from './tree-export.ts';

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

test('SVG routes use smooth staggered curves, detour around intermediate cards, and preserve real anchors', () => {
  const startPointsBySource = new Map<string, number[]>();
  for (const edge of layout.edges) {
    const p = people.find((person) => person.id === edge.target)!;
    assert.equal(edge.source, p.parentId);
    assert.match(edge.path, /^M /);
    assert.ok(!/NaN|Infinity/.test(edge.path));
    const parts = [...edge.path.matchAll(/([MLQC])\s+([-\d.]+)\s+([-\d.]+)(?:\s+([-\d.]+)\s+([-\d.]+))?(?:\s+([-\d.]+)\s+([-\d.]+))?/g)];
    let from = { x: 0, y: 0 };
    for (const match of parts) {
      const cmd = match[1];
      if (cmd === 'M') {
        from = { x: Number(match[2]), y: Number(match[3]) };
        const arr = startPointsBySource.get(`${edge.source}:${from.y}`) ?? [];
        arr.push(from.x);
        startPointsBySource.set(`${edge.source}:${from.y}`, arr);
        continue;
      }
      const p1 = { x: Number(match[2]), y: Number(match[3]) };
      const p2 = cmd === 'Q' || cmd === 'C' ? { x: Number(match[4]), y: Number(match[5]) } : p1;
      const to = cmd === 'C' ? { x: Number(match[6]), y: Number(match[7]) } : cmd === 'Q' ? p2 : p1;
      for (let i = 0; i <= 30; i++) {
        const t = i / 30;
        const u = 1 - t;
        const sample = cmd === 'C'
          ? {
            x: u ** 3 * from.x + 3 * u ** 2 * t * p1.x + 3 * u * t ** 2 * p2.x + t ** 3 * to.x,
            y: u ** 3 * from.y + 3 * u ** 2 * t * p1.y + 3 * u * t ** 2 * p2.y + t ** 3 * to.y,
          }
          : cmd === 'Q'
            ? { x: u ** 2 * from.x + 2 * t * u * p1.x + t ** 2 * to.x, y: u ** 2 * from.y + 2 * t * u * p1.y + t ** 2 * to.y }
            : { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
        for (const node of layout.nodes) {
          if (node.id === edge.source || node.id === edge.target) continue;
          assert.ok(!(sample.x > node.x && sample.x < node.x + node.width && sample.y > node.y && sample.y < node.y + node.height),
            `${edge.id} crosses ${node.id} at (${sample.x.toFixed(1)}, ${sample.y.toFixed(1)})`);
        }
      }
      from = to;
    }
  }
  // Parallel edges leaving the same side of a node use staggered x departure ports.
  for (const [key, xs] of startPointsBySource.entries()) {
    if (xs.length > 1) assert.equal(new Set(xs).size, xs.length, `overlapping ports on ${key}`);
  }
  assert.ok(layout.edges.some((e) => e.path.includes(' C ')));
  assert.equal(layout.edges.find((e) => e.target === cousin.id)!.kind, 'cousin');
  assert.equal(layout.edges.find((e) => e.target === 'seed-father')!.kind, 'immediate');
  assert.equal(layout.edges.find((e) => e.target === 'seed-neighbor')!.kind, 'circle');
});

test('focus state isolates only relevant bonds for a selected person or active filter', () => {
  const overview = getTreeFocusState(layout, people, ROOT_ID, 'All');
  assert.equal(overview.hasFocus, false);

  const cousinFocus = getTreeFocusState(layout, people, cousin.id, 'All');
  assert.equal(cousinFocus.hasFocus, true);
  assert.ok(cousinFocus.primaryNodeIds.has(cousin.id));
  assert.ok(cousinFocus.primaryNodeIds.has(aunt.id));
  assert.ok(cousinFocus.primaryNodeIds.has('seed-mother'));
  assert.ok(cousinFocus.primaryNodeIds.has(ROOT_ID));
  assert.ok(!cousinFocus.primaryNodeIds.has('seed-father'));
  assert.ok(cousinFocus.primaryEdgeIds.has(`bond-${cousin.id}`));
  assert.ok(cousinFocus.primaryEdgeIds.has(`bond-${aunt.id}`));
  assert.ok(cousinFocus.primaryEdgeIds.has('bond-seed-mother'));
  assert.ok(!cousinFocus.primaryEdgeIds.has('bond-seed-father'));

  const friendsFocus = getTreeFocusState(layout, people, ROOT_ID, 'Friends');
  assert.equal(friendsFocus.hasFocus, true);
  assert.ok(friendsFocus.primaryNodeIds.has(ROOT_ID));
  assert.ok(!friendsFocus.primaryEdgeIds.has('bond-seed-father'));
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

test('filtered tree exports keep only highlighted nodes and connecting lines, then compact empty tiers', () => {
  const focus = getTreeFocusState(layout, people, ROOT_ID, 'Friends');
  const filtered = buildFocusedExportLayout(layout, focus, 'Friends');
  const expectedIds = new Set([...focus.primaryNodeIds, ...focus.secondaryNodeIds]);

  assert.ok(filtered.nodes.length < layout.nodes.length);
  assert.ok(filtered.nodes.every((node) => expectedIds.has(node.id)));
  assert.ok(filtered.edges.every((edge) =>
    expectedIds.has(edge.source) && expectedIds.has(edge.target) &&
    (focus.primaryEdgeIds.has(edge.id) || focus.secondaryEdgeIds.has(edge.id)),
  ));
  assert.equal(filtered.label, 'Friends');
  assert.ok(filtered.height < layout.height);
  assert.ok(filtered.width < layout.width);

  const { svg } = buildExportSvg(filtered);
  assert.ok(svg.includes('Family Tree · Friends'));
  assert.equal(svg.includes('Due for a check-in'), false);
});

test('focused tree exports include the selected path and relevant outgoing connections only', () => {
  const focus = getTreeFocusState(layout, people, cousin.id, 'All');
  const focused = buildFocusedExportLayout(layout, focus, cousin.name);
  const visibleIds = new Set([...focus.primaryNodeIds, ...focus.secondaryNodeIds]);
  const expectedEdges = new Set([...focus.primaryEdgeIds, ...focus.secondaryEdgeIds]);

  assert.ok(focused.nodes.length < layout.nodes.length);
  assert.ok(focused.nodes.every((node) => visibleIds.has(node.id)));
  assert.ok(focused.edges.every((edge) => expectedEdges.has(edge.id)));
  assert.ok(focused.edges.some((edge) => edge.target === cousin.id));
  assert.equal(buildExportSvg(focused).svg.includes(cousin.name), true);
});

test('unrestricted tree export retains the full original layout', () => {
  const focus = getTreeFocusState(layout, people, ROOT_ID, 'All');
  assert.equal(focus.hasFocus, false);
  assert.equal(buildFocusedExportLayout(layout, focus).nodes.length, layout.nodes.length);
});
