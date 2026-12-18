import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { findCode } from '@/lib/findCode';

export const dynamic = 'force-dynamic';

/**
 * Splash Wallet card title for a scanned Splash QR code. Read only: it never records a scan
 * and never changes a code. Only links-page codes return a title and tagline, because those
 * already show on the code's public page; every other code returns nothing.
 */
export async function GET(req: Request) {
  const key = new URL(req.url).searchParams.get('key') || '';
  if (!/^[A-Za-z0-9-]{2,40}$/.test(key)) return NextResponse.json({}, { headers: { 'Cache-Control': 'no-store' } });
  const code = await findCode(createAdminClient(), key, 'kind, design');
  const c = code?.kind === 'links' ? code.design?.content : null;
  const body = c ? { title: String(c.title || '').slice(0, 200), tagline: String(c.tagline || '').slice(0, 300) } : {};
  return NextResponse.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
