import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** "Download my data": everything we hold for the signed-in account, as one JSON file. */
export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 });

  const [{ data: profile }, { data: codes, error }] = await Promise.all([
    supabase.from('profiles').select('plan, trial_ends_at, subscription_status, created_at').eq('id', user.id).single(),
    supabase.from('codes').select('id, name, slug, alias, kind, mode, design, created_at, updated_at').eq('user_id', user.id).order('created_at'),
  ]);
  if (error) return NextResponse.json({ error: 'Could not read your codes. Try again.' }, { status: 500 });

  // Row level security limits scans to this user's codes. Read them in pages of 1,000.
  const scans: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error: e } = await supabase.from('scans')
      .select('code_id, scanned_at, device, country, region, city')
      .order('id').range(from, from + 999);
    if (e) return NextResponse.json({ error: 'Could not read your scans. Try again.' }, { status: 500 });
    scans.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }

  const body = JSON.stringify({ exported_at: new Date().toISOString(), account: { email: user.email, ...profile }, codes: codes ?? [], scans }, null, 2);
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="splashqr-data-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
