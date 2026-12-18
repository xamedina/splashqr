import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { PublicHeader } from '@/components/PublicHeader';
import { SiteFooter } from '@/components/SiteFooter';

export const metadata: Metadata = {
  title: 'Splash Wallet · SplashQR',
  description: 'Scan QR codes and keep the ones you want in a wallet you can search. Free.',
};

/** Splash Wallet is free and works signed out, so it shows the app's bar or the public one. */
export default async function WalletLayout({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await createClient().auth.getUser();
  if (user) return <AppShell active="wallet">{children}</AppShell>;
  return (
    <>
      <PublicHeader />
      <main>{children}</main>
      <SiteFooter />
    </>
  );
}
