'use server';

import { revalidatePath } from 'next/cache';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { newSlug, tidyAlias, aliasProblem } from '@/lib/slug';
import { entitlements, editableIds } from '@/lib/plans';
import { LINK_KINDS, isHex } from '@/lib/defaults';
import type { CodeDesign, CodeKind, CodeMode, LinkKind, Profile, QrArt } from '@/lib/types';
import { artLimits } from '@/lib/qr';
import { splashAllowed } from '@/lib/site';


type Result = { ok: true; id: string } | { ok: false; error: string };

const str = (v: unknown, max: number) => String(v ?? '').slice(0, max);
const hex = (v: unknown, fallback: string) => (typeof v === 'string' && isHex(v) ? v : fallback);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Art style settings, or null when there's no usable picture. */
function cleanArt(a: unknown): QrArt | null {
  const x = a as Partial<QrArt> | null | undefined;
  if (!x || typeof x.url !== 'string' || !/^https:\/\//.test(x.url)) return null;
  return artLimits({ url: x.url.slice(0, 500), dot: Number(x.dot), fade: Number(x.fade) });
}

function clean(d: CodeDesign): CodeDesign {
  const c = d?.content ?? ({} as CodeDesign['content']);
  const logo = typeof c.logoUrl === 'string' && /^https:\/\//.test(c.logoUrl) ? c.logoUrl.slice(0, 500) : null;
  const art = cleanArt(d?.qr?.art);
  return {
    content: {
      title: str(c.title, 80), tagline: str(c.tagline, 120), logoUrl: logo,
      links: (Array.isArray(c.links) ? c.links : []).slice(0, 30).map(l => ({
        kind: pick<LinkKind>(l?.kind, Object.keys(LINK_KINDS) as LinkKind[], 'web'),
        label: str(l?.label, 60), value: str(l?.value, 500),
        iconUrl: typeof l?.iconUrl === 'string' && /^https:\/\//.test(l.iconUrl) ? l.iconUrl.slice(0, 500) : null,
      })),
      url: str(c.url, 1000), phone: str(c.phone, 40), email: str(c.email, 200),
    },
    splash: {
      on: !!d?.splash?.on, bg: hex(d?.splash?.bg, '#1c1c1c'), fg: hex(d?.splash?.fg, '#ffffff'),
      anim: pick(d?.splash?.anim, ['pulse', 'rise', 'spin', 'bar'] as const, 'rise'),
      secs: Math.min(5, Math.max(1, Number(d?.splash?.secs) || 2)), msg: str(d?.splash?.msg, 40),
    },
    page: { primary: hex(d?.page?.primary, '#1c1c1c'), button: hex(d?.page?.button, '#fc3131'), bg: hex(d?.page?.bg, '#f6f6f6') },
    qr: {
      fg: hex(d?.qr?.fg, '#1c1c1c'), bg: hex(d?.qr?.bg, '#ffffff'), eye: hex(d?.qr?.eye, '#1c1c1c'),
      dots: pick(d?.qr?.dots, ['square', 'rounded', 'dots'] as const, 'square'),
      eyes: pick(d?.qr?.eyes, ['square', 'rounded', 'circle'] as const, 'square'),
      logo: !!d?.qr?.logo, frame: pick(d?.qr?.frame, ['none', 'border', 'label'] as const, 'none'),
      frameText: str(d?.qr?.frameText, 18), frameColor: hex(d?.qr?.frameColor, '#1c1c1c'),
      // Only codes that use art style carry the setting, so every other saved design keeps its old shape.
      ...(art ? { art } : {}),
    },
    // Same here: only codes with the Save button switched on carry the setting.
    ...(d?.wallet?.save ? { wallet: { save: true } } : {}),
  };
}

const TAKEN = 'That short name is already taken. Try another one.';

/** Short names are unique across every account, and can't match another code's random slug. */
async function aliasTaken(alias: string, ownId: string | null): Promise<boolean> {
  const db = createAdminClient();
  const [{ data: byAlias }, { data: bySlug }] = await Promise.all([
    db.from('codes').select('id').eq('alias', alias).limit(1),
    db.from('codes').select('id').ilike('slug', alias).limit(1),
  ]);
  return (byAlias ?? []).some(c => c.id !== ownId) || (bySlug ?? []).some(c => c.id !== ownId);
}

export async function saveCode(input: { id: string | null; slug: string; alias?: string | null; name: string; kind: CodeKind; mode: CodeMode; design: CodeDesign }): Promise<Result> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'You’ve been signed out. Sign in again to save.' };

  const kind = pick(input.kind, ['links', 'web', 'phone', 'email'] as const, 'links');
  const alias = tidyAlias(input.alias);
  const aliasErr = aliasProblem(alias);
  if (aliasErr) return { ok: false, error: aliasErr };
  const design = clean(input.design);
  const name = str(input.name, 80).trim() || 'Untitled code';

  if (kind === 'web' && !/^(https?:\/\/)?[^\s/$.?#].[^\s]*$/i.test(design.content.url.trim())) return { ok: false, error: 'Add a website address, like https://yoursite.com' };
  if (kind === 'phone' && design.content.phone.replace(/\D/g, '').length < 7) return { ok: false, error: 'Add a phone number with the area code.' };
  if (kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(design.content.email.trim())) return { ok: false, error: 'Add an email address, like you@business.com' };

  const [{ data: profile }, { data: codes }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single<Profile>(),
    supabase.from('codes').select('id, mode, created_at').eq('user_id', user.id),
  ]);
  const ent = entitlements(profile);

  // Keep what their plan includes; the rest is switched off rather than rejected.
  if (!ent.customSplash) design.splash.on = false;
  if (!ent.allAnimations) design.splash.anim = 'rise';
  if (!ent.logoInCode) design.qr.logo = false;
  if (!ent.artStyle) delete design.qr.art;
  // The Save button needs a page on our site: a links page, or any dynamic code.
  const fitWallet = (m: CodeMode) => { if (design.wallet && !splashAllowed(kind, m)) delete design.wallet; };

  if (input.id) {
    const existing = (codes ?? []).find(c => c.id === input.id);
    if (!existing) return { ok: false, error: 'That code wasn’t found. It may have been deleted.' };
    if (existing.mode === 'dynamic' && !editableIds(codes ?? [], ent).has(existing.id)) {
      return { ok: false, error: 'This code is frozen on your plan. It still works, but you’ll need to upgrade to edit it.' };
    }
    fitWallet(existing.mode);
    const newAlias = existing.mode === 'dynamic' ? (alias || null) : null;
    if (newAlias && await aliasTaken(newAlias, input.id)) return { ok: false, error: TAKEN };
    const { error } = await supabase.from('codes').update({ name, kind, design, alias: newAlias, updated_at: new Date().toISOString() }).eq('id', input.id);
    if (error?.code === '23505') return { ok: false, error: TAKEN };
    if (error) return { ok: false, error: 'Couldn’t save. Please try again.' };
    revalidatePath('/dashboard');
    return { ok: true, id: input.id };
  }

  const mode = pick(input.mode, ['dynamic', 'static'] as const, 'dynamic');
  fitWallet(mode);
  const dynCount = (codes ?? []).filter(c => c.mode === 'dynamic').length;
  if (mode === 'dynamic' && dynCount >= ent.editableDynamic) {
    return { ok: false, error: `Your plan includes ${ent.editableDynamic} dynamic code${ent.editableDynamic === 1 ? '' : 's'}. Upgrade for more, or make this a static code.` };
  }

  const newAlias = mode === 'dynamic' ? (alias || null) : null;
  if (newAlias && await aliasTaken(newAlias, null)) return { ok: false, error: TAKEN };

  const admin = createAdminClient();
  let slug = /^[A-Za-z0-9]{7}$/.test(input.slug) ? input.slug : newSlug();
  for (let attempt = 0; attempt < 3; attempt++) {
    // A random slug must not match someone's short name, or that short name would hide it.
    const { data: clash } = await admin.from('codes').select('id').eq('alias', slug.toLowerCase()).limit(1);
    if (clash?.length) { slug = newSlug(); continue; }
    const { data, error } = await supabase.from('codes').insert({ user_id: user.id, name, kind, mode, slug, alias: newAlias, design }).select('id').single();
    if (!error && data) { revalidatePath('/dashboard'); return { ok: true, id: data.id }; }
    if (error?.code !== '23505') return { ok: false, error: 'Couldn’t save. Please try again.' };
    if (newAlias && /alias/.test(`${error.message} ${error.details ?? ''}`)) return { ok: false, error: TAKEN };
    slug = newSlug();
  }
  return { ok: false, error: 'Couldn’t save. Please try again.' };
}

export async function deleteCode(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  const { error } = await supabase.from('codes').delete().eq('id', id);
  if (error) return { ok: false, error: 'Couldn’t delete. Please try again.' };
  revalidatePath('/dashboard');
  return { ok: true };
}
