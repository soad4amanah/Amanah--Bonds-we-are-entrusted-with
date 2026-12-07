import { BOND_STYLES, type TreeBand, type TreeEdge, type TreeNode } from './family-tree.ts';
import { type Branch } from './people.ts';

export interface ExportLayout {
  nodes: TreeNode[];
  edges: TreeEdge[];
  bands: TreeBand[];
  width: number;
  height: number;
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

/** Standalone SVG: explicit fills and system fonts only. No status/check-in badges. */
export function buildExportSvg(layout: ExportLayout): { svg: string; width: number; height: number } {
  const W = Math.ceil(layout.width + PAD * 2);
  const H = Math.ceil(layout.height + PAD * 2 + 56);
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`);
  out.push(`<rect width="${W}" height="${H}" fill="#fbf6ee"/>`);
  out.push(`<text x="${PAD}" y="${PAD + 4}" font-family="${SERIF}" font-size="26" fill="#2b5c63">Amanah \u00b7 Family Tree</text>`);
  out.push(`<g transform="translate(${PAD} ${PAD + 56})">`);
  layout.bands.forEach((b, i) => {
    const next = layout.bands[i + 1]?.y ?? layout.height;
    if (i % 2 === 0) out.push(`<rect x="-24" y="${b.y - 44}" width="${layout.width + 48}" height="${Math.max(0, next - b.y)}" rx="18" fill="#f3ebdd"/>`);
    out.push(`<text x="-8" y="${b.y - 20}" font-family="${SANS}" font-size="11" letter-spacing="2" fill="#8a7d6c">${esc(b.label.toUpperCase())}</text>`);
  });
  for (const e of layout.edges) {
    const st = BOND_STYLES[e.kind];
    out.push(`<path d="${esc(e.path)}" fill="none" stroke="${st.color}" stroke-width="2.2" stroke-linecap="round"${st.dash ? ` stroke-dasharray="${st.dash}"` : ''}/>`);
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
