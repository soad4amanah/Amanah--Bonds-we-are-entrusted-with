import {
  BOND_STYLES,
  NODE_HEIGHT,
  ROW_GAP,
  TOP_PAD,
  type TreeBand,
  type TreeEdge,
  type TreeFocusState,
  type TreeLayout,
  type TreeNode,
} from './family-tree.ts';
import { type Branch } from './people.ts';

export interface ExportLayout {
  nodes: TreeNode[];
  edges: TreeEdge[];
  bands: TreeBand[];
  width: number;
  height: number;
  label?: string;
}

export const BRANCH_TINT: Record<Branch, { fill: string; ink: string; edge: string }> = {
  'Immediate Family': { fill: '#f6e3d6', ink: '#9a4a24', edge: '#d9875a' },
  'Extended Family': { fill: '#f3e6c8', ink: '#7d5d12', edge: '#c9a34a' },
  'Close Friends': { fill: '#dcecea', ink: '#1f5d61', edge: '#4f9a9c' },
  'Mentors & Elders': { fill: '#e9e0ee', ink: '#5b3e6e', edge: '#9a7cb0' },
  'Community & Neighbors': { fill: '#e2ead6', ink: '#46602c', edge: '#88a45e' },
};

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '\u2026' : s);

const PAD = 48;
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

function remapPath(path: string, shiftX: number, mapY: (y: number) => number): string {
  const tokens = path.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  const out: string[] = [];
  let i = 0;
  let command = '';
  const arity: Record<string, number> = { M: 2, L: 2, Q: 4, C: 6 };
  while (i < tokens.length) {
    if (/^[A-Za-z]$/.test(tokens[i])) {
      command = tokens[i++];
      out.push(command);
      continue;
    }
    const count = arity[command.toUpperCase()];
    if (!count) {
      out.push(tokens[i++]);
      continue;
    }
    const values = tokens.slice(i, i + count).map(Number);
    if (values.length < count) break;
    for (let j = 0; j < values.length; j += 2) {
      values[j] -= shiftX;
      values[j + 1] = mapY(values[j + 1]);
    }
    out.push(...values.map((value) => String(Math.round(value * 10) / 10)));
    i += count;
    if (command === 'M') command = 'L';
  }
  return out.join(' ');
}

/**
 * Keeps only highlighted people and bonds, crops to their bounds, and collapses
 * empty vertical tiers for focused/filter exports.
 */
export function buildFocusedExportLayout(
  source: TreeLayout,
  focus: TreeFocusState,
  label?: string,
): ExportLayout {
  const visibleIds = new Set([...focus.primaryNodeIds, ...focus.secondaryNodeIds]);
  const nodes = source.nodes.filter((node) => visibleIds.has(node.id));
  if (nodes.length === 0) {
    return { nodes: [], edges: [], bands: [], width: 1, height: 1, label };
  }

  const nodeIds = new Set(nodes.map((node) => node.id));
  const visibleEdgeIds = new Set([...focus.primaryEdgeIds, ...focus.secondaryEdgeIds]);
  const edges = source.edges.filter(
    (edge) => visibleEdgeIds.has(edge.id) && nodeIds.has(edge.source) && nodeIds.has(edge.target),
  );

  const minX = Math.min(...nodes.map((node) => node.x));
  const maxX = Math.max(...nodes.map((node) => node.x + node.width));
  const occupiedTiers = [...new Set(nodes.map((node) => node.tier))].sort((a, b) => a - b);
  const compactTier = new Map(occupiedTiers.map((tier, index) => [tier, index]));
  const anchors = occupiedTiers.map((tier, index) => ({
    oldY: TOP_PAD + tier * ROW_GAP,
    newY: index * ROW_GAP,
  }));

  const mapY = (y: number) => {
    if (anchors.length === 1) return y - anchors[0].oldY + anchors[0].newY;
    let lower = anchors[0];
    let upper = anchors[1];
    for (let i = 0; i < anchors.length - 1; i++) {
      if (y >= anchors[i].oldY && y <= anchors[i + 1].oldY) {
        lower = anchors[i];
        upper = anchors[i + 1];
        break;
      }
      if (y > anchors[i + 1].oldY) {
        lower = anchors[i];
        upper = anchors[i + 1];
      }
    }
    if (y < anchors[0].oldY) {
      lower = anchors[0];
      upper = anchors[1];
    }
    const ratio = (y - lower.oldY) / (upper.oldY - lower.oldY);
    return lower.newY + ratio * (upper.newY - lower.newY);
  };

  const compactNodes = nodes.map((node) => ({
    ...node,
    x: node.x - minX,
    y: mapY(node.y),
  }));
  const compactEdges = edges.map((edge) => ({
    ...edge,
    path: remapPath(edge.path, minX, mapY),
  }));
  const compactBands = source.bands
    .map((band, tier) => ({ band, tier }))
    .filter(({ tier }) => compactTier.has(tier))
    .map(({ band }) => ({ ...band, y: mapY(band.y) }));
  const maxY = Math.max(...compactNodes.map((node) => node.y + node.height));

  return {
    nodes: compactNodes,
    edges: compactEdges,
    bands: compactBands,
    width: Math.ceil(maxX - minX),
    height: Math.ceil(maxY),
    label,
  };
}

/** Standalone SVG: explicit fills and system fonts only. No status/check-in badges. */
export function buildExportSvg(layout: ExportLayout): { svg: string; width: number; height: number } {
  const W = Math.ceil(layout.width + PAD * 2);
  const H = Math.ceil(layout.height + PAD * 2 + 56);
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  out.push(`<rect width="${W}" height="${H}" fill="#fbf6ee"/>`);
  const title = layout.label
    ? `Amanah · Family Tree · ${layout.label}`
    : 'Amanah · Family Tree';
  out.push(`<text x="${PAD}" y="${PAD + 4}" font-family="${SERIF}" font-size="26" fill="#2b5c63">${esc(title)}</text>`);
  out.push(`<g transform="translate(${PAD} ${PAD + 56})">`);
  layout.bands.forEach((b, i) => {
    if (i % 2 === 0) out.push(`<rect x="-24" y="${b.y - 44}" width="${layout.width + 48}" height="${NODE_HEIGHT + 72}" rx="20" fill="#f3ebdd"/>`);
    out.push(`<text x="-8" y="${b.y - 20}" font-family="${SANS}" font-size="11" letter-spacing="2" fill="#8a7d6c">${esc(b.label.toUpperCase())}</text>`);
  });
  for (const e of layout.edges) {
    const st = BOND_STYLES[e.kind];
    out.push(`<path d="${esc(e.path)}" fill="none" stroke="${st.color}" stroke-width="2.1" stroke-opacity="0.72" stroke-linecap="round"${st.dash ? ` stroke-dasharray="${st.dash}"` : ''}/>`);
  }
  for (const n of layout.nodes) {
    const p = n.person;
    if (!p) {
      out.push(`<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="22" fill="#2b5c63"/>`);
      out.push(`<text x="${n.x + n.width / 2}" y="${n.y + n.height / 2 + 4}" text-anchor="middle" font-family="${SERIF}" font-size="28" fill="#fbf6ee">You</text>`);
      out.push(`<text x="${n.x + n.width / 2}" y="${n.y + n.height / 2 + 26}" text-anchor="middle" font-family="${SANS}" font-size="11" letter-spacing="1.5" fill="#cfe3e1">THE CENTER OF THIS CIRCLE</text>`);
      continue;
    }
    const t = BRANCH_TINT[p.branch];
    out.push(`<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="18" fill="#fffaf2" stroke="${t.edge}" stroke-width="1.5"/>`);
    out.push(`<rect x="${n.x}" y="${n.y + 14}" width="4" height="${n.height - 28}" rx="2" fill="${t.edge}"/>`);
    out.push(`<text x="${n.x + 18}" y="${n.y + 36}" font-family="${SERIF}" font-size="18" fill="#22343d">${esc(clip(p.name, 22))}</text>`);
    out.push(`<text x="${n.x + 18}" y="${n.y + 58}" font-family="${SANS}" font-size="12" fill="${t.ink}">${esc(clip(p.roles.join(' \u00b7 ') || 'No role yet', 30))}</text>`);
    out.push(`<text x="${n.x + 18}" y="${n.y + n.height - 20}" font-family="${SANS}" font-size="10.5" letter-spacing="1.2" fill="#8a7d6c">${esc(p.branch.toUpperCase())}</text>`);
  }
  out.push('</g></svg>');
  return { svg: out.join(''), width: W, height: H };
}

export async function exportTreePng(layout: ExportLayout, filename = 'amanah-family-tree.png'): Promise<void> {
  const { svg, width, height } = buildExportSvg(layout);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The tree image could not be drawn.'));
      img.src = url;
    });
    const scale = Math.min(2, 16000 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('This browser could not create an image canvas.');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('The image was too large for this browser to save.');
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Prints only the clean tree from a hidden iframe; the app page is untouched. */
export function printTree(layout: ExportLayout): Promise<void> {
  const { svg } = buildExportSvg(layout);
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;';
    document.body.appendChild(frame);
    const doc = frame.contentDocument;
    const win = frame.contentWindow;
    if (!doc || !win) {
      frame.remove();
      reject(new Error('The print preview could not be opened.'));
      return;
    }
    doc.open();
    doc.write(`<!doctype html><html><head><title>Amanah Family Tree</title><style>@page{size:landscape;margin:10mm}html,body{margin:0;background:#fbf6ee}svg{width:100%;height:auto;display:block}</style></head><body>${svg}</body></html>`);
    doc.close();
    setTimeout(() => {
      try {
        win.focus();
        win.print();
        resolve();
      } catch (e) {
        reject(e instanceof Error ? e : new Error(String(e)));
      } finally {
        setTimeout(() => frame.remove(), 1000);
      }
    }, 120);
  });
}
