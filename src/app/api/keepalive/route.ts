import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/**
 * Supabase's free plan pauses a project after a week without database activity,
 * which takes the whole app offline. Vercel calls this once a day (see vercel.json)
 * to run one tiny query so the project stays awake.
 */
export async function GET() {
  const { error } = await createAdminClient().from('profiles').select('id', { count: 'exact', head: true });
  return NextResponse.json({ ok: !error }, { status: error ? 500 : 200 });
}
