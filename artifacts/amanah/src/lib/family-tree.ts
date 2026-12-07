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
export interface TreeNode { id: string; x: number; y: number; width: number; height: number; tier: number; person?: Person }
export interface TreeEdge { id: string; source: string; target: string; kind: BondKind; path: string }
export interface TreeBand { label: string; y: number }
export interface TreeLayout { nodes: TreeNode[]; edges: TreeEdge[]; bands: TreeBand[]; width: number; height: number }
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

/** Round orthogonal corners without moving a segment out of its obstacle-free corridor. */
function roundedPath(points: Point[]): string {
  if (!points.length) return '';
  const clean = points.filter((point, i) => i === 0 || point.x !== points[i - 1].x || point.y !== points[i - 1].y);
  const corners = clean.filter((point, i) => i === 0 || i === clean.length - 1 ||
    !((clean[i - 1].x === point.x && point.x === clean[i + 1].x) ||
      (clean[i - 1].y === point.y && point.y === clean[i + 1].y)));
  const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  let path = `M ${corners[0].x} ${corners[0].y}`;
  for (let i = 1; i < corners.length - 1; i++) {
    const prev = corners[i - 1], point = corners[i], next = corners[i + 1];
    const radius = Math.min(10, distance(prev, point) / 2, distance(point, next) / 2);
    const before = { x: point.x + (prev.x - point.x) * radius / distance(prev, point), y: point.y + (prev.y - point.y) * radius / distance(prev, point) };
    const after = { x: point.x + (next.x - point.x) * radius / distance(point, next), y: point.y + (next.y - point.y) * radius / distance(point, next) };
    path += ` L ${before.x} ${before.y} Q ${point.x} ${point.y} ${after.x} ${after.y}`;
  }
  const end = corners[corners.length - 1];
  return `${path} L ${end.x} ${end.y}`;
}

/** A small rectilinear visibility grid routes around every unrelated card, not through it. */
function routeEdge(source: TreeNode, target: TreeNode, nodes: TreeNode[], width: number, height: number): string {
  const down = target.y > source.y;
  const sameRow = target.y === source.y;
  const portA = { x: source.x + source.width / 2, y: down ? source.y + source.height : source.y };
  const portB = { x: target.x + target.width / 2, y: down || sameRow ? target.y : target.y + target.height };
  const start = { x: portA.x, y: portA.y + (down ? 20 : -20) };
  const end = { x: portB.x, y: portB.y + (down || sameRow ? -20 : 20) };
  const obstacles = nodes.map((node) => ({ left: node.x - 12, right: node.x + node.width + 12, top: node.y - 12, bottom: node.y + node.height + 12 }));
  const xs = [...new Set([24, width - 24, start.x, end.x, ...nodes.flatMap((n) => [n.x - 20, n.x + n.width + 20])])].sort((a, b) => a - b);
  const ys = [...new Set([24, height - 24, start.y, end.y, ...nodes.flatMap((n) => [n.y - 20, n.y + n.height + 20])])].sort((a, b) => a - b);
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
    const neighbors = [[ix - 1, iy], [ix + 1, iy], [ix, iy - 1], [ix, iy + 1]];
    for (const [nx, ny] of neighbors) {
      if (nx < 0 || nx >= xs.length || ny < 0 || ny >= ys.length) continue;
      const next = key(nx, ny);
      if (visited.has(next)) continue;
      const a = point(current), b = point(next);
      if (blocked(a, b)) continue;
      const cost = costs.get(current)! + Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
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
    row.forEach((node, i) => {
      node.x = ((i - (rootIndex >= 0 ? rootIndex : (row.length - 1) / 2)) * (NODE_WIDTH + 68)) - NODE_WIDTH / 2;
      node.y = 80 + tier * 240;
    });
  }
  // Repeatedly draw related nodes closer, then enforce minimum card separation.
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
        for (let i = rootIndex - 1; i >= 0; i--) row[i].x = Math.min(row[i].x, row[i + 1].x - NODE_WIDTH - 52);
        for (let i = rootIndex + 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + NODE_WIDTH + 52);
      } else {
        for (let i = 1; i < row.length; i++) row[i].x = Math.max(row[i].x, row[i - 1].x + NODE_WIDTH + 52);
      }
    }
  }
  const radius = Math.max(NODE_WIDTH / 2, ...nodes.map((node) => Math.max(Math.abs(node.x), Math.abs(node.x + node.width)))) + 100;
  const width = Math.ceil(radius * 2);
  const height = 80 * 2 + 4 * 240 + NODE_HEIGHT;
  nodes.forEach((node) => { node.x = Math.round(node.x + width / 2); });
  const positioned = new Map(nodes.map((node) => [node.id, node]));
  const edges = unique.map((p): TreeEdge => {
    const parentId = parentFor(p, byId);
    const source = positioned.get(parentId) ?? root;
    const target = positioned.get(p.id)!;
    return { id: `bond-${p.id}`, source: source.id, target: p.id, kind: bondKind(p, byId.get(parentId)), path: routeEdge(source, target, nodes, width, height) };
  });
  return { nodes, edges, bands: TIER_LABELS.map((label, i) => ({ label, y: 80 + i * 240 })), width, height };
}
