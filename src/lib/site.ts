import type { CodeKind, CodeMode, CodeDesign } from './types';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

/** What actually gets encoded into the printed QR code. */
export function encodedUrl(slug: string, kind: CodeKind, mode: CodeMode, design: CodeDesign, alias?: string | null): string {
  if (mode === 'dynamic') return `${SITE_URL}/r/${alias || slug}`;
  if (kind === 'links') return `${SITE_URL}/p/${slug}`;
  const c = design.content;
  if (kind === 'web') return c.url;
  if (kind === 'phone') return 'tel:' + (c.phone || '').replace(/[^\d+]/g, '');
  return 'mailto:' + (c.email || '');
}

export function splashAllowed(kind: CodeKind, mode: CodeMode) {
  return kind === 'links' || mode === 'dynamic';
}

/**
 * The link a Save to Splash Wallet button keeps: the same link that's printed in the code,
 * so a card saved from the page and one scanned in the app are the same card.
 * Null when the owner hasn't switched the button on, which is every code made before it existed.
 */
export function saveLink(slug: string, kind: CodeKind, mode: CodeMode, design: CodeDesign, alias?: string | null): string | null {
  if (!design.wallet?.save || !splashAllowed(kind, mode)) return null;
  return mode === 'dynamic' ? `${SITE_URL}/r/${alias || slug}` : `${SITE_URL}/p/${slug}`;
}
