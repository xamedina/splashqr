import { AppShell } from '@/components/AppShell';
import { Dashboard, type ScanLite } from '@/components/Dashboard';
import { requireUser } from '@/lib/session';
import { editableIds } from '@/lib/plans';
import { SITE_URL } from '@/lib/site';
import type { CodeRow } from '@/lib/types';
import { createAdminClient } from '@/lib/supabase/server';

/**
 * How many Splash Wallet accounts saved each code. Counted here on the server from the wallets
 * themselves (one card per account and link), so nobody can raise a count from their browser.
 * Only the number reaches the owner, never who saved it. Cards kept only on a phone aren't counted.
 */
async function walletSaves(list: CodeRow[]): Promise<Record<string, number>> {
  const linkOf = new Map<string, string>();
  for (const c of list) {
    const keys = c.mode === 'dynamic' ? [`r/${c.slug}`, ...(c.alias ? [`r/${c.alias}`] : []), `p/${c.slug}`] : c.kind === 'links' ? [`p/${c.slug}`] : [];
    keys.forEach(k => linkOf.set(`${SITE_URL}/${k}`, c.id));
  }
  if (!linkOf.size) return {};
  const { data, error } = await createAdminClient().from('wallet_items').select('raw').in('raw', [...linkOf.keys()]).limit(100000);
  if (error) return {};
  const out: Record<string, number> = {};
  for (const r of data ?? []) { const id = linkOf.get(r.raw); if (id) out[id] = (out[id] || 0) + 1; }
  return out;
}

export const metadata = { title: 'My codes · SplashQR' };
export const dynamic = 'force-dynamic';

export default async function DashboardPage({ searchParams }: { searchParams: { upgraded?: string } }) {
  const { supabase, user, ent, pastDue } = await requireUser('/dashboard');
  const { data: codes } = await supabase.from('codes').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
  const list = (codes ?? []) as CodeRow[];
  const since = new Date(Date.now() - 60 * 86400000).toISOString();
  const ids = list.filter(c => c.mode === 'dynamic').map(c => c.id);
  let scans: ScanLite[] = [];
  if (ids.length) {
    const { data } = await supabase.from('scans').select('code_id, scanned_at, device, city, region, visitor')
      .in('code_id', ids).gte('scanned_at', since).order('scanned_at', { ascending: false }).limit(50000);
    scans = (data ?? []) as ScanLite[];
  }
  const editable = editableIds(list, ent);
  const saves = await walletSaves(list);
  return (
    <AppShell active="codes" ent={ent} pastDue={pastDue}>
      <Dashboard codes={list.map(c => ({ ...c, frozen: c.mode === 'dynamic' && !editable.has(c.id) }))} scans={scans} saves={saves} ent={ent}
        siteUrl={SITE_URL} upgraded={searchParams.upgraded === '1'} />
    </AppShell>
  );
}
