'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useWallet } from '@/lib/walletStore';
import { matches } from '@/lib/wallet';
import { WalletCard } from './WalletCard';
import { Icon } from './Icon';

/** The Splash Wallet: every saved code as a stack of cards, with search. */
export function Wallet() {
  const w = useWallet();
  const [q, setQ] = useState('');
  const shown = useMemo(() => w.items.filter(i => matches(i, q)), [w.items, q]);

  return (
    <div className="wrap wallet">
      <div className="page-head">
        <div>
          <h1>Splash Wallet</h1>
          <p className="muted">Every QR code you save, in one place you can search.</p>
        </div>
        <Link href="/wallet/scan" className="btn primary"><Icon name="camera" />Scan a code</Link>
      </div>

      {w.ready && w.items.length > 0 && (
        <label className="wallet-search">
          <Icon name="search" />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search names, notes, tags or links" aria-label="Search your wallet" />
        </label>
      )}

      {!w.ready && <p className="muted" role="status">Opening your wallet…</p>}

      {w.ready && w.items.length === 0 && (
        <div className="panel empty">
          <h2>Your wallet is empty</h2>
          <p className="muted">Scan a QR code on a flyer, a shirt or a business card, then tap Add to Splash Wallet. It stays here, so you can find it again later.</p>
          <Link href="/wallet/scan" className="btn primary"><Icon name="camera" />Scan your first code</Link>
        </div>
      )}

      {w.ready && w.items.length > 0 && shown.length === 0 && (
        <p className="muted" role="status">Nothing in your wallet matches “{q}”.</p>
      )}

      {shown.length > 0 && (
        <ul className={`wstack${q ? ' open' : ''}`} aria-label="Saved codes">
          {shown.map(i => (
            <li key={i.id}>
              <Link href={`/wallet/${i.id}`} aria-label={`${i.title}, ${i.subtitle}`}>
                <WalletCard kind={i.kind} title={i.title} subtitle={i.subtitle} raw={i.raw} date={i.scanned_at} />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {w.ready && !w.signedIn && (
        <p className="wallet-sync muted">
          Your wallet is saved on this phone. <Link href="/login?mode=signin&next=/wallet">Sign in</Link> to keep it on every device. It’s free.
        </p>
      )}
    </div>
  );
}
