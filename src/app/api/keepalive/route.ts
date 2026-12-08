import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';

/**
 * Supabase's free plan pauses a project that gets too little database activity in a week
 * ("a few user requests to the database each day" is what Supabase says is enough).
 * This route runs real reads against the database, and it is called several times a day:
 * - every 6 hours by .github/workflows/keepalive.yml
 * - once a day by the Vercel cron in vercel.json (Hobby plan allows only daily crons)
 *
 * It only reports ok when the database really answered: HTTP 200 with a list of rows.
 * supabase-js can return `error: null` for some non-200 replies (for example an empty 404),
 * so checking `error` alone is not enough to tell that the project is awake.
 */
export async function GET() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false },
      global: {
        fetch: (input, init) =>
          fetch(input, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15_000) }),
      },
    },
  );

  const checks = await Promise.all(
    (['profiles', 'codes'] as const).map(async (table) => {
      try {
        const res = await supabase.from(table).select('id').limit(1);
        const ok = res.status === 200 && !res.error && Array.isArray(res.data);
        return { table, ok, status: res.status, error: res.error?.message ?? null };
      } catch (e) {
        return { table, ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );

  const ok = checks.every((c) => c.ok);
  if (!ok) console.error('keepalive failed', checks);
  return NextResponse.json(
    { ok, at: new Date().toISOString(), ...(ok ? {} : { checks }) },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
