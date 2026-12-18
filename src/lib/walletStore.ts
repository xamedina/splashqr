'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { parseScan, type WalletItem } from '@/lib/wallet';
import { SITE_URL } from '@/lib/site';

/**
 * Splash Wallet storage. Signed out, cards live on this phone (local storage).
 * Signed in, they're saved to the account, and any cards kept on the phone
 * before signing in are moved into the account the first time it loads.
 * If the account can't be reached, cards are kept on the phone and moved later.
 */

const LOCAL_KEY = 'splash-wallet-v1';
const COLUMNS = 'id, raw, kind, title, subtitle, note, tags, source, scanned_at';

function readLocal(): WalletItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch { return []; }
}
function writeLocal(items: WalletItem[]) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(items)); } catch { /* storage full or blocked */ }
}
const newest = (a: WalletItem, b: WalletItem) => b.scanned_at.localeCompare(a.scanned_at);
/** A card as a database row, without the id the phone gave it. */
function toRow(i: WalletItem, user_id: string) {
  const r: Partial<WalletItem> = { ...i };
  delete r.id;
  return { ...r, user_id };
}
const localId = () => 'l-' + (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2));

type Mode = 'loading' | 'local' | 'account';

export function useWallet() {
  const [items, setItems] = useState<WalletItem[]>([]);
  const [mode, setMode] = useState<Mode>('loading');
  const [userId, setUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setUserId(null); setItems(readLocal().sort(newest)); setMode('local'); return; }
    setUserId(user.id);
    const local = readLocal();
    if (local.length) {
      const rows = local.map(i => toRow(i, user.id));
      const { error } = await supabase.from('wallet_items').upsert(rows, { onConflict: 'user_id,raw', ignoreDuplicates: true });
      if (!error) writeLocal([]);
    }
    const { data, error } = await supabase.from('wallet_items').select(COLUMNS).order('scanned_at', { ascending: false }).limit(1000);
    if (error) { setItems(readLocal().sort(newest)); setMode('local'); return; }
    // Cards that couldn't be moved into the account yet stay on the phone and still show.
    const server = (data as WalletItem[]) ?? [];
    const waiting = readLocal().filter(l => !server.some(r => r.raw === l.raw));
    setItems([...server, ...waiting].sort(newest));
    setMode('account');
  }, []);

  useEffect(() => { load(); }, [load]);

  const find = useCallback((raw: string) => items.find(i => i.raw === raw.trim()), [items]);

  /** Saves a scanned code. Returns the saved card, or the one already in the wallet. */
  const add = useCallback(async (rawIn: string, source: WalletItem['source'], title?: string, subtitle?: string): Promise<WalletItem | null> => {
    const raw = rawIn.trim().slice(0, 4000);
    if (!raw) return null;
    const existing = items.find(i => i.raw === raw);
    if (existing) return existing;
    const p = parseScan(raw, SITE_URL);
    const card: WalletItem = {
      id: localId(), raw, kind: p.kind, title: (title || p.title).slice(0, 200), subtitle: (subtitle ?? p.subtitle).slice(0, 300),
      note: '', tags: [], source, scanned_at: new Date().toISOString(),
    };
    if (mode === 'account' && userId) {
      const { data, error } = await createClient().from('wallet_items').insert(toRow(card, userId)).select(COLUMNS).single();
      if (!error && data) { setItems(prev => [data as WalletItem, ...prev]); return data as WalletItem; }
    }
    // Signed out, or the account couldn't be reached: keep it on the phone.
    writeLocal([card, ...readLocal().filter(i => i.raw !== raw)]);
    setItems(prev => [card, ...prev]);
    return card;
  }, [items, mode, userId]);

  const update = useCallback(async (id: string, patch: Partial<Pick<WalletItem, 'note' | 'tags' | 'title'>>) => {
    if (mode === 'account' && !id.startsWith('l-')) {
      const { error } = await createClient().from('wallet_items').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) return false;
    } else {
      writeLocal(readLocal().map(i => (i.id === id ? { ...i, ...patch } : i)));
    }
    setItems(prev => prev.map(i => (i.id === id ? { ...i, ...patch } : i)));
    return true;
  }, [mode]);

  const remove = useCallback(async (id: string) => {
    if (mode === 'account' && !id.startsWith('l-')) {
      const { error } = await createClient().from('wallet_items').delete().eq('id', id);
      if (error) return false;
    } else {
      writeLocal(readLocal().filter(i => i.id !== id));
    }
    setItems(prev => prev.filter(i => i.id !== id));
    return true;
  }, [mode]);

  return { items, ready: mode !== 'loading', signedIn: !!userId, synced: mode === 'account', find, add, update, remove };
}

/** Where a card is already kept, if anywhere: in the account, on this phone, or nowhere. */
export async function savedWhere(rawIn: string): Promise<'account' | 'phone' | null> {
  const raw = rawIn.trim();
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    const { data } = await supabase.from('wallet_items').select('id').eq('raw', raw).limit(1);
    if (data?.length) return 'account';
  }
  return readLocal().some(i => i.raw === raw) ? 'phone' : null;
}

/**
 * Saves one card from a Save button on a code's page, without loading the whole wallet.
 * Signed in, it goes to the account; otherwise, or if the account can't be reached, to this phone.
 */
export async function saveCard(rawIn: string, title: string, subtitle: string): Promise<'account' | 'phone'> {
  const raw = rawIn.trim().slice(0, 4000);
  const p = parseScan(raw, SITE_URL);
  const card: WalletItem = {
    id: localId(), raw, kind: p.kind, title: (title || p.title).slice(0, 200), subtitle: (subtitle || p.subtitle).slice(0, 300),
    note: '', tags: [], source: 'save', scanned_at: new Date().toISOString(),
  };
  const supabase = createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    const { error } = await supabase.from('wallet_items')
      .upsert(toRow(card, session.user.id), { onConflict: 'user_id,raw', ignoreDuplicates: true });
    if (!error) return 'account';
  }
  writeLocal([card, ...readLocal().filter(i => i.raw !== raw)]);
  return 'phone';
}
