'use client';

import { useEffect, useState } from 'react';
import { saveCard, savedWhere } from '@/lib/walletStore';
import { Icon } from './Icon';

interface Props {
  /** The code's own link, exactly as printed: what the wallet card opens later. */
  raw: string;
  title: string;
  subtitle: string;
  preview?: boolean;
  onPreviewAction?: (msg: string) => void;
  /** Called on the first tap, so a page that moves on by itself can wait. */
  onTouch?: () => void;
}

type State = 'idle' | 'saving' | 'account' | 'phone';

/** The "Save to Splash Wallet" button on a code's public page. Free for every visitor. */
export function SaveToWallet({ raw, title, subtitle, preview, onPreviewAction, onTouch }: Props) {
  const [state, setState] = useState<State>('idle');
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (preview) return;
    let live = true;
    savedWhere(raw).then(w => { if (live && w) setState(w); }).catch(() => { /* treat as not saved */ });
    return () => { live = false; };
  }, [raw, preview]);

  const save = async () => {
    onTouch?.();
    if (preview) { onPreviewAction?.('Saves this code to the visitor’s Splash Wallet'); return; }
    setState('saving');
    try { setState(await saveCard(raw, title, subtitle)); setJustSaved(true); }
    catch { setState('idle'); }
  };

  if (state === 'account' || state === 'phone') {
    return (
      <div className="save-wallet done" role="status">
        <a className="save-wallet-btn saved" href="/wallet" onClick={onTouch}>
          <Icon name="check" /><span>{justSaved ? 'Saved to Splash Wallet' : 'In your Splash Wallet'}</span>
        </a>
        {state === 'phone' && <small>Saved on this phone. <a href="/login?next=/wallet" onClick={onTouch}>Sign in</a> to keep it on all your devices.</small>}
      </div>
    );
  }
  return (
    <div className="save-wallet">
      <button type="button" className="save-wallet-btn" onClick={save} disabled={state === 'saving'}>
        <Icon name="wallet" /><span>{state === 'saving' ? 'Saving…' : 'Save to Splash Wallet'}</span>
      </button>
    </div>
  );
}
