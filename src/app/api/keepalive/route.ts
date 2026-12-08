import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Supabase's free plan pauses a project that gets too little database activity in a week
 * ("a few user requests to the database each day" is what Supabase says is enough).
 * This route runs real reads against the database, and it is called several times a day:
 * - every 6 hours by .github/workflows/keepalive.yml
 * - once a day by the Vercel cron in vercel.json (Hobby plan allows only daily crons)
 */
export async function GET() {
  const supabase = createAdminClient();
  const [profiles, codes] = await Promise.all([
    supabase.from('profiles').select('id').limit(1),
    supabase.from('codes').select('id').limit(1),
  ]);
  const error = profiles.error ?? codes.error;
  if (error) console.error('keepalive failed', error);
  return NextResponse.json(
    { ok: !error, at: new Date().toISOString() },
    { status: error ? 500 : 200, headers: { 'Cache-Control': 'no-store' } },
  );
}
