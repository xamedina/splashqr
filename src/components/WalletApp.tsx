'use client';

import { useEffect, useState } from 'react';
import { Icon } from './Icon';

const DISMISSED_KEY = 'splash-wallet-install-dismissed';

/** Chrome's install event, which Android and desktop Chrome fire when the app can be installed. */
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Offer = 'none' | 'ios' | 'install';

function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * Makes Splash Wallet work as a Home Screen app: registers the offline helper (wallet pages only)
 * and shows a small "Add to Home Screen" banner. iPhone gets the two taps to do it, since Safari
 * has no install button; Android gets an Install button. Hidden once installed or closed.
 */
export function WalletApp() {
  const [offer, setOffer] = useState<Offer>('none');
  const [event, setEvent] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/wallet-sw.js', { scope: '/wallet' }).catch(() => { /* works without it, just not offline */ });
    }
    let dismissed = false;
    try { dismissed = localStorage.getItem(DISMISSED_KEY) === '1'; } catch { /* storage blocked */ }
    if (dismissed || isInstalled()) return;

    const ua = navigator.userAgent;
    const iOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    if (iOS) { setOffer('ios'); return; }

    const onPrompt = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); setOffer('install'); };
    const onInstalled = () => setOffer('none');
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); };
  }, []);

  const close = () => {
    try { localStorage.setItem(DISMISSED_KEY, '1'); } catch { /* storage blocked */ }
    setOffer('none');
  };

  const install = async () => {
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    setEvent(null);
    if (outcome === 'accepted') setOffer('none');
  };

  if (offer === 'none') return null;
  return (
    <div className="wrap install-wrap">
    <div className="install-banner" role="region" aria-label="Add Splash Wallet to your Home Screen">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/wallet-icons/icon-192.png" alt="" width={40} height={40} />
      <div className="install-text">
        <b>Put Splash Wallet on your Home Screen</b>
        {offer === 'ios'
          ? <span>Tap <span className="ios-share" aria-label="Share"><Icon name="iosShare" /></span> Share, then <b>Add to Home Screen</b>.</span>
          : <span>It opens like an app, even offline.</span>}
      </div>
      {offer === 'install' && <button type="button" className="btn small primary" onClick={install}>Install</button>}
      <button type="button" className="install-close" aria-label="Close" onClick={close}>×</button>
    </div>
    </div>
  );
}
