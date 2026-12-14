import type { SupabaseClient } from '@supabase/supabase-js';
import { ALIAS_RE } from './slug';
import type { CodeRow } from './types';

/**
 * Find the code behind /r/<key> or /p/<key>. A readable short name is tried first,
 * then the random slug, so both links open the same code. Short names can't match an
 * existing slug (checked when they're saved), so one never hides another code.
 */
export async function findCode(db: SupabaseClient, key: string, columns: string): Promise<CodeRow | null> {
  const lower = key.toLowerCase();
  if (ALIAS_RE.test(lower)) {
    const { data } = await db.from('codes').select(columns).eq('alias', lower).maybeSingle<CodeRow>();
    if (data) return data;
  }
  const { data } = await db.from('codes').select(columns).eq('slug', key).maybeSingle<CodeRow>();
  return data ?? null;
}
