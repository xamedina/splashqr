/** Splash Wallet: what a scanned QR code holds, worked out from its text. No network calls. */

export type WalletKind = 'splash' | 'url' | 'contact' | 'wifi' | 'phone' | 'email' | 'sms' | 'text';

export interface WalletItem {
  id: string;
  raw: string;
  kind: WalletKind;
  title: string;
  subtitle: string;
  note: string;
  tags: string[];
  source: 'scan' | 'photo' | 'save';
  scanned_at: string;
}

export interface ParsedScan {
  kind: WalletKind;
  title: string;
  subtitle: string;
  /** A safe link to open the code's content, or null when there's nothing to open (Wi-Fi, text). */
  open: string | null;
  /** For a Splash QR code: its short-link key, used to fetch the code's public title. */
  splashKey?: string;
}

export const KIND_LABEL: Record<WalletKind, string> = {
  splash: 'Splash QR', url: 'Website', contact: 'Contact', wifi: 'Wi‑Fi',
  phone: 'Phone', email: 'Email', sms: 'Text message', text: 'Note',
};

/** Hosts whose /r/ and /p/ links are Splash QR codes. */
const SPLASH_HOSTS = ['app.splashqr.com', 'splashqr.com', 'www.splashqr.com'];

const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

function field(text: string, key: string): string {
  // vCard lines look like "FN:Ada Lovelace" or "TEL;TYPE=cell:+1 555…"
  const re = new RegExp(`^${key}(?:;[^:\\n]*)?:(.*)$`, 'im');
  const m = text.match(re);
  return m ? m[1].replace(/\\([,;:\\])/g, '$1').trim() : '';
}

function mecard(text: string, key: string): string {
  const m = text.match(new RegExp(`(?:^|;|:)${key}:((?:\\\\.|[^;])*)`, 'i'));
  return m ? m[1].replace(/\\(.)/g, '$1').trim() : '';
}

export function parseScan(rawIn: string, siteUrl?: string): ParsedScan {
  const raw = rawIn.trim();
  const lower = raw.toLowerCase();

  if (lower.startsWith('begin:vcard')) {
    let name = field(raw, 'FN');
    if (!name) name = field(raw, 'N').split(';').filter(Boolean).reverse().join(' ');
    const org = field(raw, 'ORG').replace(/;/g, ' ').trim();
    const extra = [org, field(raw, 'TITLE'), field(raw, 'TEL'), field(raw, 'EMAIL')].filter(Boolean);
    return { kind: 'contact', title: cut(name || org || 'Contact card', 80), subtitle: cut(extra.slice(0, 2).join(' · '), 120), open: null };
  }
  if (lower.startsWith('mecard:')) {
    const n = mecard(raw, 'N').split(',').filter(Boolean).reverse().join(' ');
    const extra = [mecard(raw, 'ORG'), mecard(raw, 'TEL'), mecard(raw, 'EMAIL')].filter(Boolean);
    return { kind: 'contact', title: cut(n || 'Contact card', 80), subtitle: cut(extra.slice(0, 2).join(' · '), 120), open: null };
  }
  if (lower.startsWith('wifi:')) {
    const ssid = mecard(raw, 'S');
    const t = mecard(raw, 'T').toUpperCase();
    return { kind: 'wifi', title: cut(ssid || 'Wi‑Fi network', 80), subtitle: t && t !== 'NOPASS' ? `${t} network` : 'Open network', open: null };
  }
  if (lower.startsWith('tel:')) {
    const n = raw.slice(4).trim();
    return { kind: 'phone', title: n || 'Phone number', subtitle: 'Phone number', open: 'tel:' + n.replace(/[^\d+*#]/g, '') };
  }
  if (lower.startsWith('mailto:') || lower.startsWith('matmsg:')) {
    const to = lower.startsWith('mailto:') ? raw.slice(7).split('?')[0] : mecard(raw, 'TO');
    let addr = to;
    try { addr = decodeURIComponent(to); } catch { /* keep as written */ }
    return { kind: 'email', title: cut(addr || 'Email', 80), subtitle: 'Email address', open: addr ? 'mailto:' + addr : null };
  }
  if (lower.startsWith('smsto:') || lower.startsWith('sms:')) {
    const n = raw.slice(raw.indexOf(':') + 1).split(/[:?]/)[0].trim();
    return { kind: 'sms', title: n || 'Text message', subtitle: 'Text message', open: n ? 'sms:' + n.replace(/[^\d+]/g, '') : null };
  }

  let url: URL | null = null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(raw) ? 'https://' + raw : '');
    if (u.protocol === 'http:' || u.protocol === 'https:') url = u;
  } catch { /* not a link */ }

  if (url) {
    const host = url.hostname.replace(/^www\./, '');
    let siteHost = '';
    try { siteHost = siteUrl ? new URL(siteUrl).hostname : ''; } catch { /* ignore */ }
    const m = url.pathname.match(/^\/([rp])\/([A-Za-z0-9-]{2,40})\/?$/);
    if (m && (SPLASH_HOSTS.includes(url.hostname) || (siteHost && url.hostname === siteHost))) {
      return { kind: 'splash', title: 'Splash QR code', subtitle: `${host}${url.pathname}`, open: url.toString(), splashKey: m[2] };
    }
    const path = decodeURIComponent(url.pathname + url.search).replace(/\/$/, '');
    return { kind: 'url', title: cut(host, 60), subtitle: cut(path || url.toString(), 120), open: url.toString() };
  }

  const firstLine = raw.split(/\r?\n/).find(l => l.trim()) || raw;
  return { kind: 'text', title: cut(firstLine.trim(), 60), subtitle: cut(raw.replace(/\s+/g, ' '), 120), open: null };
}

/** Lowercase words of a card, for search. */
export function searchText(i: WalletItem): string {
  return [i.title, i.subtitle, i.note, i.tags.join(' '), i.raw, KIND_LABEL[i.kind]].join(' ').toLowerCase();
}

export function matches(i: WalletItem, q: string): boolean {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const t = searchText(i);
  return words.every(w => t.includes(w));
}

/** Tags typed as "coffee, Main St" become ["coffee", "main st"]. */
export function cleanTags(s: string): string[] {
  const seen = new Set<string>();
  for (const t of s.split(',')) {
    const v = t.trim().toLowerCase().slice(0, 40);
    if (v) seen.add(v);
  }
  return Array.from(seen).slice(0, 20);
}

/** One of a few card colors, picked from the title so a card keeps its color. */
export const CARD_COLORS = ['#1f3a5f', '#7a2e2e', '#2f5d50', '#5b3f7a', '#8a5a1f', '#2d2d2d', '#1f5f7a', '#6b2f52'];
export function cardColor(i: Pick<WalletItem, 'title' | 'raw' | 'kind'>): string {
  if (i.kind === 'splash') return '#e0282c';
  let h = 0;
  for (const ch of i.raw) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return CARD_COLORS[h % CARD_COLORS.length];
}
