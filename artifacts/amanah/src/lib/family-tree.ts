import { isDue, ROOT_ID, type Person } from './people.ts';

export type TreeFilter = 'All' | 'Family' | 'Friends' | 'Community' | 'Neighbors' | 'Due';
export const TREE_FILTERS: readonly TreeFilter[] = ['All', 'Family', 'Friends', 'Community', 'Neighbors', 'Due'];
export type BondKind = 'immediate' | 'extended' | 'cousin' | 'circle';
export const BOND_STYLES: Record<BondKind, { color: string; dash: string; label: string }> = {
  immediate: { color: '#bc734b', dash: '', label: 'Immediate family' },
  extended: { color: '#a46581', dash: '8 4', label: 'Extended family' },
  cousin: { color: '#927040', dash: '3 4', label: 'Cousin via aunt / uncle' },
  circle: { color: '#4c8686', dash: '9 4 2 4', label: 'Circle connection' },
};
export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 112;
export const ROW_GAP = 288;
export const TOP_PAD = 96;
const MIN_COL_GAP = 84;
const INIT_COL_GAP = 96;
export interface TreeNode { id: string; x: number; y: number; width: number; height: number; tier: number; person?: Person }
export interface TreeEdge { id: string; source: string; target: string; kind: BondKind; path: string }
export interface TreeBand { label: string; y: number }
export interface TreeLayout { nodes: TreeNode[]; edges: TreeEdge[]; bands: TreeBand[]; width: number; height: number }
export interface TreeFocusState {
  hasFocus: boolean;
  primaryNodeIds: Set<string>;
  secondaryNodeIds: Set<string>;
  primaryEdgeIds: Set<string>;
  secondaryEdgeIds: Set<string>;
}
interface Point { x: number; y: number }

const TIER_LABELS = ['Roots & Elders', 'Parents & Aunts/Uncles', 'Extended & Siblings', 'Close Friends', 'Mentors & Neighbors'];
const rolesOf = (p: Person) => p.roles.map((r) => r.toLowerCase().trim());
const hasRole = (p: Person, roles: string[]) => rolesOf(p).some((r) => roles.includes(r));

export function matchesTreeFilter(p: Person, filter: TreeFilter): boolean {
  switch (filter) {
    case 'All': return true;
    case 'Family': return p.branch === 'Immediate Family' || p.branch === 'Extended Family';
    case 'Friends': return p.branch === 'Close Friends' || hasRole(p, ['friend', 'best friend', 'close friend']);
    case 'Community': return p.branch === 'Community & Neighbors' || rolesOf(p).some((r) => r.includes('community'));
    case 'Neighbors': return rolesOf(p).some((r) => r.includes('neighbor') || r.includes('neighbour'));
    case 'Due': return isDue(p);
  }
}

export function getPathToYou(people: Person[], id: string): string[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  const path: string[] = [];
  const seen = new Set<string>();
  let current = id;
  while (current !== ROOT_ID && byId.has(current) && !seen.has(current)) {
    path.push(current);
    seen.add(current);
    current = byId.get(current)!.parentId;
  }
  path.push(ROOT_ID);
  return path;
}

export function getDirectConnections(people: Person[], id: string): Person[] {
  const selected = people.find((p) => p.id === id);
  return people.filter((p) => p.id !== id && (p.parentId === id || p.id === selected?.parentId))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function isTreeEdgeHighlighted(edge: TreeEdge, people: Person[], filter: TreeFilter): boolean {
  if (filter === 'All') return true;
  const source = people.find((p) => p.id === edge.source);
  const target = people.find((p) => p.id === edge.target);
  return !!target && matchesTreeFilter(target, filter) &&
    (edge.source === ROOT_ID || (!!source && matchesTreeFilter(source, filter)));
}

export function getTreeFocusState(
  layout: TreeLayout,
  people: Person[],
  selectedId: string,
  filter: TreeFilter,
): TreeFocusState {
  const personFocused = selectedId !== ROOT_ID && people.some((p) => p.id === selectedId);
  const filterActive = filter !== 'All';

  if (!personFocused && !filterActive) {
    return {
      hasFocus: false,
      primaryNodeIds: new Set(layout.nodes.map((n) => n.id)),
      secondaryNodeIds: new Set(),
      primaryEdgeIds: new Set(layout.edges.map((e) => e.id)),
      secondaryEdgeIds: new Set(),
    };
  }

  const primaryNodeIds = new Set<string>();
  const secondaryNodeIds = new Set<string>();
  const primaryEdgeIds = new Set<string>();
  const secondaryEdgeIds = new Set<string>();

  if (personFocused) {
    const path = getPathToYou(people, selectedId);
    for (const id of path) primaryNodeIds.add(id);

    const pathPairs = new Set<string>();
    for (let i = 0; i < path.length - 1; i++) {
      pathPairs.add(`${path[i + 1]}->${path[i]}`);
    }

    for (const edge of layout.edges) {
      if (pathPairs.has(`${edge.source}->${edge.target}`) || edge.source === selectedId) {
        primaryEdgeIds.add(edge.id);
        primaryNodeIds.add(edge.source);
        primaryNodeIds.add(edge.target);
      }
    }

    if (filterActive) {
      for (const p of people) {
        if (matchesTreeFilter(p, filter) && !primaryNodeIds.has(p.id)) {
          secondaryNodeIds.add(p.id);
        }
      }
      for (const edge of layout.edges) {
        if (!primaryEdgeIds.has(edge.id) && isTreeEdgeHighlighted(edge, people, filter)) {
          secondaryEdgeIds.add(edge.id);
        }
      }
    }
  } else {
    primaryNodeIds.add(ROOT_ID);
    for (const p of people) {
      if (matchesTreeFilter(p, filter)) primaryNodeIds.add(p.id);
    }
    for (const edge of layout.edges) {
      if (isTreeEdgeHighlighted(edge, people, filter)) primaryEdgeIds.add(edge.id);
    }
  }

  return { hasFocus: true, primaryNodeIds, secondaryNodeIds, primaryEdgeIds, secondaryEdgeIds };
}

function tierFor(p: Person): number {
  if (hasRole(p, ['grandmother', 'grandfather', 'grandma', 'grandpa', 'elder'])) return 0;
  if (hasRole(p, ['mother', 'mom', 'mum', 'father', 'dad', 'aunt', 'uncle'])) return 1;
  if (p.branch === 'Immediate Family' || p.branch === 'Extended Family') return 2;
  if (p.branch === 'Close Friends') return 3;
  return 4;
}

function familySide(p: Person, people: Person[]): number {
  const chain = getPathToYou(people, p.id).map((id) => people.find((person) => person.id === id)).filter((person): person is Person => !!person);
  if (chain.some((person) => hasRole(person, ['mother', 'mom', 'mum']))) return -1;
  if (chain.some((person) => hasRole(person, ['father', 'dad']))) return 1;
  if (/maternal/i.test(p.context)) return -1;
  if (/paternal/i.test(p.context)) return 1;
  return 0;
}

function parentFor(p: Person, byId: Map<string, Person>): string {
  let current = p.parentId;
  const seen = new Set([p.id]);
  while (current !== ROOT_ID) {
    if (seen.has(current) || !byId.has(current)) return ROOT_ID;
    seen.add(current);
    current = byId.get(current)!.parentId;
  }
  return p.parentId;
}

function bondKind(p: Person, parent: Person | undefined): BondKind {
  if (hasRole(p, ['cousin']) && parent && hasRole(parent, ['aunt', 'uncle'])) return 'cousin';
  if (p.branch === 'Immediate Family') return 'immediate';
  if (p.branch === 'Extended Family') return 'extended';
  return 'circle';
}

const fmt = (n: number) => Math.round(n * 10) / 10;

/** Round orthogonal corners smoothly without moving a segment out of its obstacle-free corridor. */
function roundedPath(points: Point[]): string {
  if (!points.length) return '';
  const clean = points.filter((point, i) => i === 0 || point.x !== points[i - 1].x || point.y !== points[i - 1].y);
  const corners = clean.filter((point, i) => i === 0 || i === clean.length - 1 ||
    !((clean[i - 1].x === point.x && point.x === clean[i + 1].x) ||
      (clean[i - 1].y === point.y && point.y === clean[i + 1].y)));
  const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  let path = `M ${fmt(corners[0].x)} ${fmt(corners[0].y)}`;
  for (let i = 1; i < corners.length - 1; i++) {
    const prev = corners[i - 1], point = corners[i], next = corners[i + 1];
    const radius = Math.min(26, distance(prev, point) / 2, distance(point, next) / 2);
    const before = { x: point.x + (prev.x - point.x) * radius / distance(prev, point), y: point.y + (prev.y - point.y) * radius / distance(prev, point) };
    const after = { x: point.x + (next.x - point.x) * radius / distance(point, next), y: point.y + (next.y - point.y) * radius / distance(point, next) };
    path += ` L ${fmt(before.x)} ${fmt(before.y)} Q ${fmt(point.x)} ${fmt(point.y)} ${fmt(after.x)} ${fmt(after.y)}`;
  }
  const end = corners[corners.length - 1];
  return `${path} L ${fmt(end.x)} ${fmt(end.y)}`;
}

function laneOffsetFor(index: number, count: number, step: number, maxOffset: number): number {
  if (count <= 1) return 0;
  const centered = index - (count - 1) / 2;
  return Math.max(-maxOffset, Math.min(maxOffset, centered * step));
}

function portXFor(node: TreeNode, index: number, count: number): number {
  const usable = Math.min(node.width - 56, Math.max(0, (count - 1) * 18));
  if (count <= 1 || usable <= 0) return node.x + node.width / 2;
  return node.x + node.width / 2 - usable / 2 + (index / (count - 1)) * usable;
}

/** Staggered smooth cubic Bezier for adjacent tiers and same-tier arcs; staggered visibility grid for multi-tier edges. */
function routeEdge(
  source: TreeNode,
  target: TreeNode,
  nodes: TreeNode[],
  rows: TreeNode[][],
  width: number,
  height: number,
  sx: number,
  tx: number,
  corridorOffset: number,
  sameTierIndex: number,
): string {
  const tierDiff = target.tier - source.tier;

  // Adjacent-tier: open vertical corridor between rows — route as a smooth cubic Bezier S-curve.
  if (Math.abs(tierDiff) === 1) {
    const down = tierDiff > 0;
    const sy = down ? source.y + source.height : source.y;
    const ty = down ? target.y : target.y + target.height;
    const midY = (sy + ty) / 2 + corridorOffset;
    return `M ${fmt(sx)} ${fmt(sy)} C ${fmt(sx)} ${fmt(midY)} ${fmt(tx)} ${fmt(midY)} ${fmt(tx)} ${fmt(ty)}`;
  }

  // Same-tier: route as a gentle staggered cubic Bezier arch above the row in the open corridor.
  if (tierDiff === 0) {
    const sy = source.y;
    const ty = target.y;
    const archHeight = Math.min(72, 34 + sameTierIndex * 14);
    const cy = sy - archHeight;
    return `M ${fmt(sx)} ${fmt(sy)} C ${fmt(sx)} ${fmt(cy)} ${fmt(tx)} ${fmt(cy)} ${fmt(tx)} ${fmt(ty)}`;
  }

  // Multi-tier: route around intermediate cards using a staggered rectilinear visibility grid with wide rounded bends.
  const down = tierDiff > 0;
  const portA = { x: sx, y: down ? source.y + source.height : source.y };
  const portB = { x: tx, y: down ? target.y : target.y + target.height };
  const leadA = Math.max(18, Math.min(54, 30 + corridorOffset * 0.5));
  const leadB = Math.max(18, Math.min(54, 30 - corridorOffset * 0.5));
  const start = { x: portA.x, y: portA.y + (down ? leadA : -leadA) };
  const end = { x: portB.x, y: portB.y + (down ? -leadB : leadB) };
  const obstacles = nodes.map((node) => ({ left: node.x - 10, right: node.x + node.width + 10, top: node.y - 10, bottom: node.y + node.height + 10 }));

  const gapMidsX: number[] = [];
  for (const row of rows) {
    const sorted = [...row].sort((a, b) => a.x - b.x);
    for (let i = 0; i < sorted.length - 1; i++) {
      const gapLeft = sorted[i].x + sorted[i].width;
      const gapRight = sorted[i + 1].x;
      if (gapRight - gapLeft >= 32) {
        const mid = (gapLeft + gapRight) / 2;
        const clampedShift = Math.max(-(gapRight - gapLeft) / 2 + 16, Math.min((gapRight - gapLeft) / 2 - 16, corridorOffset * 0.55));
        gapMidsX.push(mid + clampedShift);
      }
    }
  }

  const corridorYs: number[] = [];
  for (let t = 0; t < TIER_LABELS.length - 1; t++) {
    const rowBottom = TOP_PAD + t * ROW_GAP + NODE_HEIGHT;
    const nextTop = TOP_PAD + (t + 1) * ROW_GAP;
    const mid = (rowBottom + nextTop) / 2;
    corridorYs.push(mid + corridorOffset);
  }

  const xs = [...new Set([
    28,
    width - 28,
    start.x,
    end.x,
    ...gapMidsX,
    ...nodes.flatMap((n) => [n.x - 18, n.x + n.width + 18]),
  ])].sort((a, b) => a - b);
  const ys = [...new Set([
    28,
    height - 28,
    start.y,
    end.y,
    ...corridorYs,
    ...nodes.flatMap((n) => [n.y - 22, n.y + n.height + 22]),
  ])].sort((a, b) => a - b);

  const key = (x: number, y: number) => x * ys.length + y;
  const point = (id: number): Point => ({ x: xs[Math.floor(id / ys.length)], y: ys[id % ys.length] });
  const startId = key(xs.indexOf(start.x), ys.indexOf(start.y));
  const endId = key(xs.indexOf(end.x), ys.indexOf(end.y));
  const blocked = (a: Point, b: Point) => obstacles.some((o) =>
    a.x === b.x
      ? a.x > o.left && a.x < o.right && Math.max(a.y, b.y) > o.top && Math.min(a.y, b.y) < o.bottom
      : a.y > o.top && a.y < o.bottom && Math.max(a.x, b.x) > o.left && Math.min(a.x, b.x) < o.right);
  const costs = new Map<number, number>([[startId, 0]]);
  const cameFrom = new Map<number, number>();
  const pending = new Set([startId]);
  const visited = new Set<number>();
  const heuristic = (p: Point) => Math.abs(p.x - end.x) + Math.abs(p.y - end.y);
  while (pending.size) {
    let current = -1, best = Infinity;
    for (const id of pending) {
      const score = costs.get(id)! + heuristic(point(id));
      if (score < best) { current = id; best = score; }
    }
    if (current === endId) {
      const route = [point(current)];
      while (cameFrom.has(current)) { current = cameFrom.get(current)!; route.unshift(point(current)); }
      return roundedPath([portA, ...route, portB]);
    }
    pending.delete(current);
    visited.add(current);
    const ix = Math.floor(current / ys.length), iy = current % ys.length;
    const prevId = cameFrom.get(current);
    const prevPt = prevId !== undefined ? point(prevId) : null;
    const curPt = point(current);
    const neighbors = [[ix - 1, iy], [ix + 1, iy], [ix, iy - 1], [ix, iy + 1]];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= xs.length || ny < 0 || ny >= ys.length) continue;
      const next = key(nx, ny);
      if (visited.has(next)) continue;
      const b = point(next);
      if (blocked(curPt, b)) continue;
      const turned = prevPt ? ((prevPt.x === curPt.x) !== (curPt.x === b.x)) : false;
      const cost = costs.get(current)! + Math.abs(curPt.x - b.x) + Math.abs(curPt.y - b.y) + (turned ? 24 : 0);
      if (cost >= (costs.get(next) ?? Infinity)) continue;
      costs.set(next, cost);
      cameFrom.set(next, current);
      pending.add(next);
    }
  }
  // All cards have open side/top corridors. Fail explicitly if a future layout breaks that invariant.
  throw new Error(`Could not route the bond from ${source.id} to ${target.id}.`);
}

export function buildTreeLayout(people: Person[]): TreeLayout {
  const unique = [...new Map(people.filter((p) => p.id !== ROOT_ID).map((p) => [p.id, p])).values()];
  const byId = new Map(unique.map((p) => [p.id, p]));
  const rows: TreeNode[][] = TIER_LABELS.map(() => []);
  for (const p of unique) rows[tierFor(p)].push({ id: p.id, person: p, tier: tierFor(p), x: 0, y: 0, width: NODE_WIDTH, height: NODE_HEIGHT });
  for (const row of rows) {
    row.sort((a, b) => familySide(a.person!, unique) - familySide(b.person!, unique) ||
      (a.person!.parentId.localeCompare(b.person!.parentId)) || a.person!.name.localeCompare(b.person!.name));
  }
  const root: TreeNode = { id: ROOT_ID, x: 0, y: 0, width: NODE_WIDTH, height: NODE_HEIGHT, tier: 2 };
  rows[2].splice(Math.ceil(rows[2].length / 2), 0, root);
  for (const [tier, row] of rows.entries()) {
    const rootIndex = row.findIndex((n) => n.id === ROOT_ID);
    const gap = row.length >= 5 ? INIT_COL_GAP + 8 : INIT_COL_GAP;
    row.forEach((node, i) => {
      node.x = ((i - (rootIndex >= 0 ? rootIndex : (row.length - 1) / 2)) * (NODE_WIDTH + gap)) - NODE_WIDTH / 2;
      node.y = TOP_PAD + tier * ROW_GAP;
    });
  }
  // Repeatedly draw related nodes closer, then enforce generous card separation.
  const nodes = rows.flat();
  for (let pass = 0; pass < 4; pass++) {
    for (const row of rows) {
      for (const node of row) {
        if (!node.person) continue;
        const parent = nodes.find((n) => n.id === parentFor(node.person!, byId));
        if (parent && parent.tier !== node.tier) node.x += (parent.x - node.x) * 0.12;
      }
      const rootIndex = row.findIndex((n) => n.id === ROOT_ID);
      if (rootIndex >= 0) {
        root.x = -NODE_WIDTH / 2;
        for (let i = rootIndex - 1; i >= 0; i--) row[i].x = Math.min(row[i].x, row[i + 1].x - NODE_WIDTH - MIN_COL_GAP);
        for (let i = rootIndex + 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + NODE_WIDTH + MIN_COL_GAP);
      } else {
        for (let i = 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + NODE_WIDTH + MIN_COL_GAP);
      }
    }
  }
  const radius = Math.max(NODE_WIDTH / 2, ...nodes.map((node) => Math.max(Math.abs(node.x), Math.abs(node.x + node.width)))) + 120;
  const width = Math.ceil(radius) * 2;
  const height = TOP_PAD * 2 + 4 * ROW_GAP + NODE_HEIGHT;
  nodes.forEach((node) => { node.x = Math.round(node.x + width / 2); });
  const positioned = new Map(nodes.map((node) => [node.id, node]));

  // Pre-compute staggered source ports and corridor lane indices so parallel edges never overlap identically.
  interface EdgeSpec {
    person: Person;
    parentId: string;
    source: TreeNode;
    target: TreeNode;
    sideKey: string;
    corridorKey: string;
  }
  const specs: EdgeSpec[] = unique.map((p) => {
    const parentId = parentFor(p, byId);
    const source = positioned.get(parentId) ?? root;
    const target = positioned.get(p.id)!;
    const side = target.tier > source.tier ? 'bottom' : 'top';
    const lo = Math.min(source.tier, target.tier);
    const hi = Math.max(source.tier, target.tier);
    return { person: p, parentId, source, target, sideKey: `${source.id}:${side}`, corridorKey: `${lo}-${hi}` };
  });

  const bySide = new Map<string, EdgeSpec[]>();
  const byCorridor = new Map<string, EdgeSpec[]>();
  for (const s of specs) {
    const sideList = bySide.get(s.sideKey) ?? [];
    sideList.push(s);
    bySide.set(s.sideKey, sideList);

    const corList = byCorridor.get(s.corridorKey) ?? [];
    corList.push(s);
    byCorridor.set(s.corridorKey, corList);
  }
  for (const list of bySide.values()) {
    list.sort((a, b) => (a.target.x - b.target.x) || a.person.id.localeCompare(b.person.id));
  }
  for (const list of byCorridor.values()) {
    list.sort((a, b) => ((a.source.x + a.target.x) - (b.source.x + b.target.x)) || a.person.id.localeCompare(b.person.id));
  }

  const edges = specs.map((s): TreeEdge => {
    const sideList = bySide.get(s.sideKey)!;
    const sideIndex = sideList.indexOf(s);
    const sx = portXFor(s.source, sideIndex, sideList.length);
    const tx = s.target.x + s.target.width / 2;

    const corList = byCorridor.get(s.corridorKey)!;
    const corIndex = corList.indexOf(s);
    const corridorOffset = laneOffsetFor(corIndex, corList.length, 11, 36);

    return {
      id: `bond-${s.person.id}`,
      source: s.source.id,
      target: s.person.id,
      kind: bondKind(s.person, byId.get(s.parentId)),
      path: routeEdge(s.source, s.target, nodes, rows, width, height, sx, tx, corridorOffset, corIndex),
    };
  });

  return { nodes, edges, bands: TIER_LABELS.map((label, i) => ({ label, y: TOP_PAD + i * ROW_GAP })), width, height };
}
