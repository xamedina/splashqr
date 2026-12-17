import qrcode from 'qrcode-generator';
import type { QrArt, QrSettings } from './types';

interface Matrix { n: number; dark: (r: number, c: number) => boolean }

function matrix(text: string, high: boolean): Matrix {
  const q = qrcode(0, high ? 'H' : 'M');
  q.addData(text || ' ');
  q.make();
  return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) };
}

interface Layout {
  W: number; H: number; pad: number; labelH: number; area: number; cell: number; ox: number; oy: number;
  n: number; dark: Matrix['dark']; isEye: (r: number, c: number) => boolean; inLogo: (r: number, c: number) => boolean;
  lc: number; ls: number; frame: boolean; label: boolean; bare: boolean;
}

// Centers of the small alignment squares for QR versions 1 to 40, from the QR code standard (ISO/IEC 18004, annex E).
const ALIGN: number[][] = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
  [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
  [6, 28, 50, 72, 94], [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106], [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130], [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142], [6, 34, 62, 90, 118, 146],
  [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154], [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166], [6, 30, 58, 86, 114, 142, 170],
];

/** Modules a phone needs to find and read the code, kept whole in art style: the three corner squares
 *  with their white edge, the timing lines, the alignment squares, and the format and version strips. */
export function functionModules(n: number): (r: number, c: number) => boolean {
  const v = (n - 17) / 4;
  const centers = ALIGN[v] ?? [];
  const finder = (r: number, c: number) => (r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8);
  const align = centers.flatMap(r => centers.map(c => [r, c] as const))
    .filter(([r, c]) => !finder(r, c));
  return (r, c) =>
    finder(r, c) || r === 6 || c === 6
    || (r === 8 && (c < 9 || c >= n - 8)) || (c === 8 && (r < 9 || r >= n - 8))
    || (v >= 7 && ((r < 6 && c >= n - 11 && c < n - 8) || (c < 6 && r >= n - 11 && r < n - 8)))
    || align.some(([ar, ac]) => Math.abs(r - ar) <= 2 && Math.abs(c - ac) <= 2);
}

/** Art settings kept within the ranges the builder offers. */
export function artLimits(a: QrArt): QrArt {
  const clamp = (x: number, lo: number, hi: number, d: number) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
  return { url: a.url, dot: clamp(a.dot, 0.3, 0.6, 0.45), fade: clamp(a.fade, 0, 0.6, 0.15) };
}

function layout(text: string, q: QrSettings, size: number, bare: boolean): Layout {
  // Art codes use the highest error correction, like logo codes, so the picture can't hide the data.
  const { n, dark } = matrix(text, q.logo || !!q.art);
  // 'label' is a border with a text panel along the bottom; 'border' is the same even border on all four sides, no text.
  const frame = (q.frame === 'label' || q.frame === 'border') && !bare;
  const label = frame && q.frame === 'label';
  const pad = frame ? Math.round(size * 0.045) : 0;
  const labelH = label ? Math.round(size * 0.19) : 0;
  const area = size - pad * 2;
  const quiet = bare ? 1.5 : 2.5;
  const cell = area / (n + quiet * 2);
  const lc = q.logo ? (Math.ceil(n * 0.24) | 1) : 0;
  const ls = Math.floor((n - lc) / 2);
  return {
    W: size, H: size + labelH, pad, labelH, area, cell, ox: pad + quiet * cell, oy: pad + quiet * cell, n, dark, lc, ls, frame, label, bare,
    isEye: (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7),
    inLogo: (r, c) => q.logo && r >= ls && r < ls + lc && c >= ls && c < ls + lc,
  };
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export interface DrawOpts { bare?: boolean; logoImg?: HTMLImageElement | null; artImg?: HTMLImageElement | null; monogram?: string; scale?: number }

/** Draw a styled QR code onto a canvas. */
export function drawQR(canvas: HTMLCanvasElement, text: string, q: QrSettings, size: number, opts: DrawOpts = {}) {
  const L = layout(text, q, size, !!opts.bare);
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const dpr = opts.scale ?? Math.max(1, Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
  canvas.width = L.W * dpr; canvas.height = L.H * dpr;
  canvas.style.width = L.W + 'px'; canvas.style.aspectRatio = `${L.W} / ${L.H}`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, L.W, L.H);
  if (L.frame) { ctx.fillStyle = q.frameColor; rr(ctx, 0, 0, L.W, L.H, size * 0.08); ctx.fill(); }
  ctx.fillStyle = q.bg; rr(ctx, L.pad, L.pad, L.area, L.area, L.frame ? size * 0.05 : (L.bare ? 0 : size * 0.04)); ctx.fill();
  const { cell, ox, oy, n } = L;
  if (q.art) drawArt(ctx, L, q, artLimits(q.art), opts.artImg);
  else {
    ctx.fillStyle = q.fg;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!L.dark(r, c) || L.isEye(r, c) || L.inLogo(r, c)) continue;
      const x = ox + c * cell, y = oy + r * cell;
      if (q.dots === 'dots') { ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.44, 0, Math.PI * 2); ctx.fill(); }
      else if (q.dots === 'rounded') { rr(ctx, x + cell * 0.04, y + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.32); ctx.fill(); }
      else ctx.fillRect(x, y, cell + 0.4, cell + 0.4);
    }
  }
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = ox + c * cell, y = oy + r * cell;
    const shape = (px: number, py: number, s: number, rad: number, col: string) => {
      ctx.fillStyle = col;
      if (q.eyes === 'circle') { ctx.beginPath(); ctx.arc(px + s / 2, py + s / 2, s / 2, 0, Math.PI * 2); ctx.fill(); }
      else if (q.eyes === 'rounded') { rr(ctx, px, py, s, s, rad); ctx.fill(); }
      else ctx.fillRect(px, py, s, s);
    };
    shape(x, y, 7 * cell, cell * 2.3, q.eye); shape(x + cell, y + cell, 5 * cell, cell * 1.6, q.bg); shape(x + 2 * cell, y + 2 * cell, 3 * cell, cell, q.eye);
  }
  if (q.logo) {
    const s = L.lc * cell, x = ox + L.ls * cell, y = oy + L.ls * cell, ins = s * 0.12;
    ctx.fillStyle = q.bg; rr(ctx, x, y, s, s, s * 0.28); ctx.fill();
    if (opts.logoImg && opts.logoImg.complete && opts.logoImg.naturalWidth) {
      ctx.drawImage(opts.logoImg, x + ins, y + ins, s - ins * 2, s - ins * 2);
    } else {
      ctx.fillStyle = q.eye; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, (s - ins * 2) / 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${s * 0.34}px "Bricolage Grotesque", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(opts.monogram || '', x + s / 2, y + s / 2 + s * 0.02);
    }
  }
  if (L.label) {
    ctx.fillStyle = '#fff'; ctx.font = `800 ${L.labelH * 0.36}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((q.frameText || '').toUpperCase(), L.W / 2, size + L.labelH * 0.42 - L.pad * 0.2);
  }
}

/** Art style: the picture fills the code (the quiet edge stays plain), the modules a phone looks for first are
 *  drawn whole, and every other module becomes a small dark or light dot in its middle. */
function drawArt(ctx: CanvasRenderingContext2D, L: Layout, q: QrSettings, a: QrArt, img: HTMLImageElement | null | undefined) {
  const { cell, ox, oy, n } = L, span = n * cell;
  if (img && img.complete && img.naturalWidth) {
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, ox, oy, span, span);
    if (a.fade > 0) { ctx.globalAlpha = a.fade; ctx.fillStyle = q.bg; ctx.fillRect(ox, oy, span, span); ctx.globalAlpha = 1; }
  }
  const func = functionModules(n);
  // Plain background behind the three corner squares and their white edge; the corners are drawn on top later.
  ctx.fillStyle = q.bg;
  for (const [r, c] of [[0, 0], [0, n - 8], [n - 8, 0]]) ctx.fillRect(ox + c * cell, oy + r * cell, 8 * cell, 8 * cell);
  const ds = cell * a.dot, off = (cell - ds) / 2;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (L.isEye(r, c) || L.inLogo(r, c)) continue;
    if ((r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8)) continue;
    const x = ox + c * cell, y = oy + r * cell;
    ctx.fillStyle = L.dark(r, c) ? q.fg : q.bg;
    if (func(r, c)) { ctx.fillRect(x, y, cell + 0.4, cell + 0.4); continue; }
    if (q.dots === 'dots') { ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, ds / 2, 0, Math.PI * 2); ctx.fill(); }
    else if (q.dots === 'rounded') { rr(ctx, x + off, y + off, ds, ds, ds * 0.32); ctx.fill(); }
    else ctx.fillRect(x + off, y + off, ds, ds);
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

function rrPath(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  const f = (v: number) => +v.toFixed(2);
  return `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
}

function artSvg(L: Layout, q: QrSettings, a: QrArt, href: string | null | undefined): string {
  const { cell, ox, oy, n } = L, span = n * cell, f = (v: number) => v.toFixed(2);
  const out: string[] = [];
  if (href) {
    out.push(`<image href="${esc(href)}" x="${f(ox)}" y="${f(oy)}" width="${f(span)}" height="${f(span)}" preserveAspectRatio="xMidYMid slice"/>`);
    if (a.fade > 0) out.push(`<rect x="${f(ox)}" y="${f(oy)}" width="${f(span)}" height="${f(span)}" fill="${q.bg}" opacity="${a.fade}"/>`);
  }
  for (const [r, c] of [[0, 0], [0, n - 8], [n - 8, 0]]) out.push(`<rect x="${f(ox + c * cell)}" y="${f(oy + r * cell)}" width="${f(8 * cell)}" height="${f(8 * cell)}" fill="${q.bg}"/>`);
  const func = functionModules(n), ds = cell * a.dot, off = (cell - ds) / 2, rad = ds / 2;
  let dark = '', light = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (L.isEye(r, c) || L.inLogo(r, c)) continue;
    if ((r < 8 && c < 8) || (r < 8 && c >= n - 8) || (r >= n - 8 && c < 8)) continue;
    const x = ox + c * cell, y = oy + r * cell;
    let p: string;
    if (func(r, c)) p = `M${f(x)} ${f(y)}h${f(cell + 0.2)}v${f(cell + 0.2)}h${f(-cell - 0.2)}Z`;
    else if (q.dots === 'dots') p = `M${f(x + off)} ${f(y + cell / 2)}a${f(rad)} ${f(rad)} 0 1 0 ${f(ds)} 0a${f(rad)} ${f(rad)} 0 1 0 ${f(-ds)} 0Z`;
    else if (q.dots === 'rounded') p = rrPath(x + off, y + off, ds, ds, ds * 0.32);
    else p = `M${f(x + off)} ${f(y + off)}h${f(ds)}v${f(ds)}h${f(-ds)}Z`;
    if (L.dark(r, c)) dark += p; else light += p;
  }
  out.push(`<path d="${light}" fill="${q.bg}"/>`, `<path d="${dark}" fill="${q.fg}"/>`);
  return out.join('');
}

/** The same design as an SVG file, for print. logoHref should be a data: URL so the file stands alone. */
export function qrSvg(text: string, q: QrSettings, size = 1024, logoHref?: string | null, mono = '', artHref?: string | null): string {
  const L = layout(text, q, size, false);
  const { cell, ox, oy, n } = L;
  const parts: string[] = [];
  if (L.frame) parts.push(`<path d="${rrPath(0, 0, L.W, L.H, size * 0.08)}" fill="${q.frameColor}"/>`);
  parts.push(`<path d="${rrPath(L.pad, L.pad, L.area, L.area, L.frame ? size * 0.05 : size * 0.04)}" fill="${q.bg}"/>`);
  if (q.art) parts.push(artSvg(L, q, artLimits(q.art), artHref));
  let d = '';
  if (!q.art) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!L.dark(r, c) || L.isEye(r, c) || L.inLogo(r, c)) continue;
    const x = ox + c * cell, y = oy + r * cell;
    if (q.dots === 'dots') { const cx = x + cell / 2, cy = y + cell / 2, rad = cell * 0.44; d += `M${(cx - rad).toFixed(2)} ${cy.toFixed(2)}a${rad.toFixed(2)} ${rad.toFixed(2)} 0 1 0 ${(rad * 2).toFixed(2)} 0a${rad.toFixed(2)} ${rad.toFixed(2)} 0 1 0 ${(-rad * 2).toFixed(2)} 0Z`; }
    else if (q.dots === 'rounded') d += rrPath(x + cell * 0.04, y + cell * 0.04, cell * 0.92, cell * 0.92, cell * 0.32);
    else d += `M${x.toFixed(2)} ${y.toFixed(2)}h${(cell + 0.2).toFixed(2)}v${(cell + 0.2).toFixed(2)}h${(-cell - 0.2).toFixed(2)}Z`;
  }
  if (!q.art) parts.push(`<path d="${d}" fill="${q.fg}"/>`);
  const shape = (px: number, py: number, s: number, rad: number, col: string) =>
    q.eyes === 'circle' ? `<circle cx="${px + s / 2}" cy="${py + s / 2}" r="${s / 2}" fill="${col}"/>`
      : `<path d="${rrPath(px, py, s, s, q.eyes === 'rounded' ? rad : 0)}" fill="${col}"/>`;
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = ox + c * cell, y = oy + r * cell;
    parts.push(shape(x, y, 7 * cell, cell * 2.3, q.eye), shape(x + cell, y + cell, 5 * cell, cell * 1.6, q.bg), shape(x + 2 * cell, y + 2 * cell, 3 * cell, cell, q.eye));
  }
  if (q.logo) {
    const s = L.lc * cell, x = ox + L.ls * cell, y = oy + L.ls * cell, ins = s * 0.12;
    parts.push(`<path d="${rrPath(x, y, s, s, s * 0.28)}" fill="${q.bg}"/>`);
    if (logoHref) parts.push(`<image href="${esc(logoHref)}" x="${x + ins}" y="${y + ins}" width="${s - ins * 2}" height="${s - ins * 2}" preserveAspectRatio="xMidYMid meet"/>`);
    else parts.push(`<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${(s - ins * 2) / 2}" fill="${q.eye}"/><text x="${x + s / 2}" y="${y + s / 2}" dy="0.35em" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="${s * 0.34}" fill="#fff">${esc(mono)}</text>`);
  }
  if (L.label) parts.push(`<text x="${L.W / 2}" y="${size + L.labelH * 0.42 - L.pad * 0.2}" dy="0.35em" text-anchor="middle" font-family="Arial, sans-serif" font-weight="800" font-size="${L.labelH * 0.36}" fill="#fff">${esc((q.frameText || '').toUpperCase())}</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.W} ${L.H}" width="${L.W}" height="${L.H}">${parts.join('')}</svg>`;
}
