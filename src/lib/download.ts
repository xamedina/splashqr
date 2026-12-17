// Print-ready downloads shared by the builder and the dashboard.
import type { CodeRow, QrSettings } from '@/lib/types';
import type { Entitlements } from '@/lib/plans';
import { monogram } from '@/lib/defaults';
import { qrSvg } from '@/lib/qr';
import { encodedUrl } from '@/lib/site';

/** A tidy file name from a code's name, without the extension. */
export function fileBase(name: string | null | undefined) {
  return (name || 'splashqr-code').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'splashqr-code';
}

/** The code's design with only what the plan includes: no logo in the code below Pro, no art style on Free.
 *  A code that never used art style comes back without the setting, so it draws exactly as before. */
export function qrForPlan(q: QrSettings, ent: Pick<Entitlements, 'logoInCode' | 'artStyle'>): QrSettings {
  const { art, ...rest } = q;
  return { ...rest, logo: q.logo && ent.logoInCode, ...(art && ent.artStyle ? { art } : {}) };
}

/** Reads an image into a data: URL so the SVG file stands on its own. Null if it can't be read. */
export async function logoDataUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = no; r.readAsDataURL(blob); });
  } catch { return null; } // falls back to the monogram
}

/** The same SVG as "Download SVG (for print)" in the builder, for a saved code. */
export async function codeSvg(c: Pick<CodeRow, 'slug' | 'kind' | 'mode' | 'design' | 'alias'>, ent: Pick<Entitlements, 'logoInCode' | 'artStyle'>): Promise<string> {
  const q = qrForPlan(c.design.qr, ent);
  const [logo, art] = await Promise.all([
    q.logo ? logoDataUrl(c.design.content.logoUrl) : null,
    q.art ? logoDataUrl(q.art.url) : null,
  ]);
  return qrSvg(encodedUrl(c.slug, c.kind, c.mode, c.design, c.alias), q, 1024, logo, monogram(c.design.content.title), art);
}

/** Starts a browser download of a blob. */
export function saveBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = href; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 10000);
}

// ---- A small zip writer (files stored without compression; SVGs are small) ----

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();

function crc32(b: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(d: Date) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2),
    date: ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  };
}

/** Builds a .zip from text files. Names must already be unique. */
export function makeZip(files: { name: string; text: string }[]): Blob {
  const enc = new TextEncoder();
  const { time, date } = dosTime(new Date());
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const local = new Uint8Array(30 + name.length), lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
    lv.setUint16(10, time, true); lv.setUint16(12, date, true); lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
    local.set(name, 30);
    const cd = new Uint8Array(46 + name.length), cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true); cv.setUint16(14, date, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true); cd.set(name, 46);
    chunks.push(local, data); central.push(cd);
    offset += local.length + data.length;
  }
  const cdSize = central.reduce((a, b) => a + b.length, 0);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, end] as unknown as BlobPart[], { type: 'application/zip' });
}

/** Gives each file a name that isn't used yet in this batch: bold.svg, bold-2.svg, ... */
export function uniqueNames(bases: string[], ext: string) {
  const used = new Set<string>();
  return bases.map(b => { let n = `${b}.${ext}`, i = 2; while (used.has(n)) n = `${b}-${i++}.${ext}`; used.add(n); return n; });
}
