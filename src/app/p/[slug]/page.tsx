import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata, Viewport } from 'next';
import { createAdminClient } from '@/lib/supabase/server';
import { entitlements } from '@/lib/plans';
import { isHex } from '@/lib/defaults';
import { splashAllowed, saveLink } from '@/lib/site';
import { PublicPage } from '@/components/PublicPage';
import { findCode } from '@/lib/findCode';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

// One database read per visit, shared by the page, its title and its viewport color.
const load = cache(async (slug: string) => {
  const db = createAdminClient();
  const code = await findCode(db, slug, 'slug, alias, kind, mode, design, user_id');
  if (!code) return null;
  const { data: owner } = await db.from('profiles').select('*').eq('id', code.user_id).single<Profile>();
  return { code, ent: entitlements(owner) };
});

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const r = await load(params.slug);
  const t = r?.code.design.content.title;
  return { title: t || 'SplashQR', description: r?.code.design.content.tagline || undefined, robots: { index: false } };
}

/** The color the visitor sees first: the loading screen's, or the page's when there is none. */
function firstColor(r: NonNullable<Awaited<ReturnType<typeof load>>>) {
  const { code, ent } = r;
  const showSplash = splashAllowed(code.kind, code.mode) && ent.customSplash && code.design.splash.on;
  const c = showSplash ? code.design.splash.bg : code.design.page.bg;
  return isHex(c) ? c : '#ffffff';
}

export async function generateViewport({ params }: { params: { slug: string } }): Promise<Viewport> {
  const r = await load(params.slug);
  return { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: r ? firstColor(r) : '#ffffff' };
}

/** The page people land on after scanning. */
export default async function LivePage({ params }: { params: { slug: string } }) {
  const r = await load(params.slug);
  if (!r) notFound();
  const { code, ent } = r;
  const showSplash = splashAllowed(code.kind, code.mode) && ent.customSplash && code.design.splash.on;
  // The whole screen, edges and phone dark mode included, starts in the chosen color
  // instead of the app's own grey background.
  const first = firstColor(r);
  return (
    <div className="live" style={{ background: code.design.page.bg }}>
      <style>{`html,body{background:${first};color-scheme:light}`}</style>
      <PublicPage kind={code.kind} design={code.design} showSplash={showSplash} branding={!ent.removeBranding}
        saveRaw={saveLink(code.slug, code.kind, code.mode, code.design, code.alias)} />
    </div>
  );
}
