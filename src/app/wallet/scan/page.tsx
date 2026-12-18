import type { Metadata } from 'next';
import { WalletScanner } from '@/components/WalletScanner';

export const metadata: Metadata = { title: 'Scan a code · Splash Wallet' };

export default function WalletScanPage() {
  return <WalletScanner />;
}
