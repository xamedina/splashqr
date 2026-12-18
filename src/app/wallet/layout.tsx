import type { Metadata, Viewport } from 'next';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { PublicHeader } from '@/components/PublicHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { WalletApp } from '@/components/WalletApp';

export const metadata: Metadata = {
  title: 'Splash Wallet · SplashQR',
  description: 'Scan QR codes and keep the ones you want in a wallet you can search. Free.',
  // Home Screen app: only Splash Wallet pages link the manifest, so code pages
  // like City of Fayetteville never offer to install anything.
  manifest: '/wallet.webmanifest',
  appleWebApp: { capable: true, title: 'Splash Wallet', statusBarStyle: 'default' },
  icons: { apple: '/wallet-icons/apple-touch-icon.png' },
};

export const viewport: Viewport = { themeColor: '#e0282c' };

/** Splash Wallet is free and works signed out, so it shows the app's bar or the public one. */
export default async function WalletLayout({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await createClient().auth.getUser();
  if (user) return <AppShell active="wallet"><WalletApp />{children}</AppShell>;
  return (
    <>
      <PublicHeader />
      <main><WalletApp />{children}</main>
      <SiteFooter />
    </>
  );
}
