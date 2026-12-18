'use client';

import { useEffect, useRef, useState } from 'react';
import type { CodeDesign, CodeKind } from '@/lib/types';
import { LINK_KINDS, linkHref, monogram } from '@/lib/defaults';
import { Icon } from './Icon';
import dynamic from 'next/dynamic';

// Loaded only on pages whose owner switched the Save button on, so every other page
// (and every code made before the button existed) downloads exactly what it did before.
const SaveToWallet = dynamic(() => import('./SaveToWallet').then(m => m.SaveToWallet), { ssr: false });

/** How long the short Save page for a website code waits before going on to the site. */
const SAVE_PAGE_MS = 4000;

interface Props {
  kind: CodeKind;
  design: CodeDesign;
  showSplash: boolean;
  branding: boolean;
  /** Preview inside the builder: links do not navigate, nothing redirects. */
  preview?: boolean;
  /** Change this number to play the loading screen again. 0 = start with it already finished. */
  replayKey?: number;
  onPreviewAction?: (msg: string) => void;
  /** The code's printed link when its owner switched on the Save to Splash Wallet button; null otherwise. */
  saveRaw?: string | null;
}

/** The site's name for a website code's card, like uncomfortableclothing.shop. */
function siteName(url: string): string {
  try { return new URL(linkHref('web', url)).hostname.replace(/^www\./, ''); } catch { return url; }
}

function LogoMark({ design, size, bg }: { design: CodeDesign; size: number; bg: string }) {
  const c = design.content;
  if (c.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="logo-img s-logo" src={c.logoUrl} alt="" style={{ width: size, height: size }} />;
  }
  return (
    <div className="monogram s-logo" style={{ width: size, height: size, background: bg, fontSize: Math.round(size * 0.4) }}>
      {monogram(c.title)}
    </div>
  );
}

export function PublicPage({ kind, design, showSplash, branding, preview, replayKey = 1, onPreviewAction, saveRaw }: Props) {
  const { content: c, page: p, splash: sp } = design;
  const [splashDone, setSplashDone] = useState(!showSplash || replayKey === 0);
  // Website codes with the Save button show a short page first instead of going straight on.
  const savePage = kind === 'web' && !!saveRaw;
  const held = useRef(false);
  const [holding, setHolding] = useState(false);
  const hold = () => { held.current = true; setHolding(true); };

  useEffect(() => {
    if (!showSplash || replayKey === 0) { setSplashDone(true); return; }
    setSplashDone(false);
    const t = setTimeout(() => setSplashDone(true), sp.secs * 1000);
    return () => clearTimeout(t);
  }, [replayKey, showSplash, sp.secs]);

  // Live page: once the loading screen is gone, the screen edges take the page's color.
  useEffect(() => {
    if (preview || !splashDone || (kind === 'web' && !savePage)) return;
    document.documentElement.style.background = p.bg;
    document.body.style.background = p.bg;
  }, [preview, splashDone, kind, savePage, p.bg]);

  // Live website codes: after the loading screen, send the visitor on. With the Save button,
  // the short page shows for a few seconds first, and waits if the visitor taps anything on it.
  useEffect(() => {
    if (preview || kind !== 'web' || !splashDone || !c.url) return;
    if (!savePage) { window.location.replace(linkHref('web', c.url)); return; }
    const t = setTimeout(() => { if (!held.current) window.location.replace(linkHref('web', c.url)); }, SAVE_PAGE_MS);
    return () => clearTimeout(t);
  }, [preview, kind, splashDone, c.url, savePage]);

  const guard = (msg: string) => (e: React.MouseEvent) => {
    if (preview) { e.preventDefault(); onPreviewAction?.(msg); }
  };

  const share = async (e: React.MouseEvent) => {
    if (preview) { guard('Opens the share sheet on the visitor’s phone')(e); return; }
    try { await navigator.share?.({ title: c.title, url: window.location.href }); } catch { /* cancelled */ }
  };

  const saveBtn = saveRaw ? (
    <SaveToWallet raw={saveRaw} title={c.title || siteName(c.url)} subtitle={kind === 'web' ? siteName(c.url) : kind === 'links' ? c.tagline : (kind === 'phone' ? c.phone : c.email)}
      preview={preview} onPreviewAction={onPreviewAction} onTouch={hold} />
  ) : null;

  let body: React.ReactNode;
  if (savePage) {
    body = (
      <div className="redirect save-page" style={{ background: p.bg }}>
        <LogoMark design={design} size={80} bg={p.primary} />
        <div className="save-page-text"><b>{c.title || siteName(c.url)}</b><small>{siteName(c.url)}</small></div>
        {saveBtn}
        <a className="ask" style={{ background: p.button }} href={linkHref('web', c.url)} onClick={guard('Sends the visitor to your website')}>Continue to the website</a>
        {!preview && !holding && splashDone && <div className="save-page-timer" aria-hidden="true"><i style={{ background: p.button, animationDuration: `${SAVE_PAGE_MS}ms` }} /></div>}
        {branding && <a className="lp-foot" href="/" onClick={guard('Links to SplashQR')}>Made with SplashQR</a>}
      </div>
    );
  } else if (kind === 'links') {
    body = (
      <>
        <div className="lp" style={{ background: p.bg }}>
          <div className="lp-head"><LogoMark design={design} size={76} bg={p.primary} /><h3>{c.title}</h3></div>
          <div className="lp-banner" style={{ background: p.primary }}>{c.tagline}</div>
          <div className="lp-list">
            {c.links.map((l, i) => (
              <a key={i} className="lp-item" href={linkHref(l.kind, l.value)} target={l.kind === 'phone' || l.kind === 'email' ? undefined : '_blank'} rel="noopener noreferrer"
                onClick={guard(`In the live page this opens ${LINK_KINDS[l.kind].name}: ${l.value || '(no link yet)'}`)}>
                {l.iconUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <span className="lp-ic custom"><img src={l.iconUrl} alt="" /></span>
                  : <span className="lp-ic" style={{ background: LINK_KINDS[l.kind].color, color: '#fff' }}><Icon name={l.kind} /></span>}
                <span className="lp-txt"><b>{l.label}</b><small>{l.value}</small></span>
              </a>
            ))}
          </div>
          {saveBtn}
          {branding && <a className="lp-foot" href="/" onClick={guard('Links to SplashQR')}>Made with SplashQR</a>}
        </div>
        <button type="button" className="lp-fab" style={{ background: p.button }} aria-label="Share this page" onClick={share}><Icon name="share" /></button>
      </>
    );
  } else if (kind === 'web') {
    body = (
      // Only the logo shows while the visitor is sent on. The address stays out of sight;
      // the hidden link is there for screen readers and in case the automatic redirect is blocked.
      <div className="redirect" style={{ background: showSplash ? sp.bg : p.bg }}>
        <LogoMark design={design} size={96} bg={p.primary} />
        <a className="sr-only" href={linkHref('web', c.url)} onClick={guard('Sends the visitor to your website')}>Continue to the website</a>
      </div>
    );
  } else {
    const isPhone = kind === 'phone';
    const value = isPhone ? c.phone : c.email;
    body = (
      <div className="redirect" style={{ background: p.bg }}>
        <LogoMark design={design} size={64} bg={p.primary} />
        <b>{c.title}</b>
        <a className="ask" style={{ background: p.button }} href={linkHref(isPhone ? 'phone' : 'email', value)}
          onClick={guard('Opens the phone’s dialer or mail app')}>{isPhone ? 'Call' : 'Email'} {value}</a>
        {saveBtn}
        {branding && <span className="lp-foot">Made with SplashQR</span>}
      </div>
    );
  }

  return (
    <>
      {showSplash && (
        <div className={`splash anim-${sp.anim}${splashDone && (preview || kind !== 'web' || savePage) ? ' done' : ''}`} style={{ background: sp.bg, color: sp.fg }} aria-hidden={splashDone}>
          <div className="s-wrap">
            {sp.anim === 'spin' && <div className="s-ring" />}
            <LogoMark design={design} size={sp.anim === 'spin' ? 78 : 96} bg={sp.bg === p.primary ? 'rgba(255,255,255,.2)' : p.primary} />
          </div>
          {sp.msg.trim() && <p>{sp.msg}</p>}
          {sp.anim === 'bar' && <div className="bar"><i style={{ animation: `fill ${sp.secs}s linear forwards` }} /></div>}
        </div>
      )}
      {body}
    </>
  );
}
