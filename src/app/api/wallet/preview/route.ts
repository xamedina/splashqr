import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { findCode } from '@/lib/findCode';
import { linkHref } from '@/lib/defaults';

export const dynamic = 'force-dynamic';

/**
 * Splash Wallet card title for a scanned Splash QR code. Read only: it never records a scan
 * and never changes a code. Only links-page codes return a title and tagline, because those
 * already show on the code's public page, and website codes whose owner switched on the
 * Save button; every other code returns nothing.
 */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key') || '';
  if (!/^[A-Za-z0-9-]{2,40}$/.test(key)) return NextResponse.json({}, { headers: { 'Cache-Control': 'no-store' } });
  const code = await findCode(createAdminClient(), key, 'kind, design');
  let body: { title?: string; tagline?: string } = {};
  const c = code?.design?.content;
  if (code?.kind === 'links' && c) body = { title: String(c.title || '').slice(0, 200), tagline: String(c.tagline || '').slice(0, 300) };
  // A website code shows its name and site only when its owner switched on the Save button,
  // because only then does its short page show them to everyone who scans it.
  if (code?.kind === 'web' && c && code.design.wallet?.save) {
    let host = '';
    try { host = new URL(linkHref('web', c.url)).hostname.replace(/^www\./, ''); } catch { /* leave empty */ }
    body = { title: String(c.title || host).slice(0, 200), tagline: host.slice(0, 300) };
  }
  return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
