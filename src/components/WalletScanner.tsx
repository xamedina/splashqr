'use client';

import Link from 'next/link';
import jsQR from 'jsqr';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWallet } from '@/lib/walletStore';
import { parseScan, type WalletItem, type ParsedScan } from '@/lib/wallet';
import { SITE_URL } from '@/lib/site';
import { WalletCard } from './WalletCard';
import { Icon } from './Icon';

type Camera = 'starting' | 'on' | 'blocked' | 'none';
interface Found { raw: string; parsed: ParsedScan; source: WalletItem['source'] }

/** Reads a QR code from pixels, trying a smaller copy too, since jsQR misses some large clean codes. */
function readPixels(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const im = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(im.data, im.width, im.height, { inversionAttempts: 'attemptBoth' })?.data || null;
}

function drawScaled(src: CanvasImageSource, w: number, h: number, max: number, canvas: HTMLCanvasElement) {
  const s = Math.min(1, max / Math.max(w, h));
  canvas.width = Math.max(1, Math.round(w * s));
  canvas.height = Math.max(1, Math.round(h * s));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
}

/** Camera scanner with the "Add to Splash Wallet" sheet. */
export function WalletScanner() {
  const w = useWallet();
  const video = useRef<HTMLVideoElement>(null);
  const work = useRef<HTMLCanvasElement | null>(null);
  const paused = useRef(false);
  const [camera, setCamera] = useState<Camera>('starting');
  const [found, setFound] = useState<Found | null>(null);
  const [saved, setSaved] = useState<WalletItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoMsg, setPhotoMsg] = useState('');

  const show = useCallback((raw: string, source: WalletItem['source']) => {
    paused.current = true;
    const parsed = parseScan(raw, SITE_URL);
    setSaved(null);
    setFound({ raw: raw.trim(), parsed, source });
    if ('vibrate' in navigator) navigator.vibrate?.(30);
    if (parsed.splashKey) {
      // A Splash QR code: show its name on the card when its page is public.
      fetch(`/api/wallet/preview?key=${encodeURIComponent(parsed.splashKey)}`)
        .then(r => (r.ok ? r.json() : {}))
        .then((d: { title?: string; tagline?: string }) => {
          if (d.title) setFound(f => (f && f.raw === raw.trim() ? { ...f, parsed: { ...f.parsed, title: d.title!, subtitle: d.tagline || f.parsed.subtitle } } : f));
        })
        .catch(() => { /* keep the plain card */ });
    }
  }, []);

  // Start the back camera and read a frame about six times a second.
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    work.current = document.createElement('canvas');
    if (!navigator.mediaDevices?.getUserMedia) { setCamera('none'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(s => {
        if (stopped) { s.getTracks().forEach(t => t.stop()); return; }
        stream = s;
        const v = video.current!;
        v.srcObject = s;
        v.play().catch(() => { /* autoplay waits for a tap on some phones */ });
        setCamera('on');
        const tick = () => {
          if (stopped) return;
          if (!paused.current && v.readyState >= 2 && v.videoWidth) {
            drawScaled(v, v.videoWidth, v.videoHeight, 640, work.current!);
            const text = readPixels(work.current!);
            if (text) show(text, 'scan');
          }
          timer = window.setTimeout(tick, 160);
        };
        tick();
      })
      .catch(err => setCamera(err?.name === 'NotAllowedError' ? 'blocked' : 'none'));
    return () => { stopped = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); };
  }, [show]);

  async function fromPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoMsg('Reading the photo…');
    try {
      const bmp = await createImageBitmap(file);
      const c = document.createElement('canvas');
      for (const max of [1024, 640, 400]) {
        drawScaled(bmp, bmp.width, bmp.height, max, c);
        const text = readPixels(c);
        if (text) { setPhotoMsg(''); show(text, 'photo'); return; }
      }
      setPhotoMsg('No QR code found in that photo. Try one where the code is sharp and fills more of the picture.');
    } catch {
      setPhotoMsg('That photo couldn’t be opened. Try a JPEG or PNG.');
    }
  }

  function close() { setFound(null); setSaved(null); paused.current = false; }

  async function addIt() {
    if (!found) return;
    setBusy(true);
    const card = await w.add(found.raw, found.source, found.parsed.title, found.parsed.subtitle);
    setBusy(false);
    if (card) setSaved(card);
  }

  const already = found ? w.find(found.raw) : undefined;
  const inWallet = saved || already;

  return (
    <div className="wrap wallet">
      <div className="page-head">
        <div>
          <h1>Scan a code</h1>
          <p className="muted">Point your camera at a QR code. You choose whether to save it.</p>
        </div>
        <Link href="/wallet" className="btn"><Icon name="wallet" />My wallet</Link>
      </div>

      <div className={`scanner ${camera}`}>
        <video ref={video} playsInline muted autoPlay aria-label="Camera view" />
        {camera === 'on' && <div className="scanner-frame" aria-hidden="true" />}
        {camera === 'starting' && <p className="scanner-msg">Starting the camera…</p>}
        {camera === 'blocked' && <p className="scanner-msg">Camera access is turned off for this site. Allow it in your browser settings, or pick a photo of the code below.</p>}
        {camera === 'none' && <p className="scanner-msg">This browser can’t use a camera here. Pick a photo of the code below instead.</p>}
      </div>

      <label className="btn scanner-photo">
        Pick a photo of a code
        <input type="file" accept="image/*" onChange={e => { fromPhoto(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {photoMsg && <p className="muted" role="status">{photoMsg}</p>}

      {found && (
        <>
          <div className="sheet-backdrop" onClick={close} />
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Add to Splash Wallet">
            <div className="sheet-grab" aria-hidden="true" />
            <WalletCard kind={found.parsed.kind} title={found.parsed.title} subtitle={found.parsed.subtitle} raw={found.raw} compact />
            {inWallet ? (
              <div className="sheet-saved" role="status">
                <span className="sheet-badge"><Icon name="check" />{saved ? 'Saved' : 'In your wallet'}</span>
                <Link href={`/wallet/${inWallet.id}`} className="btn">View card</Link>
              </div>
            ) : (
              <button className="wallet-add" onClick={addIt} disabled={busy}>
                <Icon name="wallet" />{busy ? 'Adding…' : 'Add to Splash Wallet'}
              </button>
            )}
            <div className="sheet-row">
              {found.parsed.open && <a className="btn ghost" href={found.parsed.open} target="_blank" rel="noopener noreferrer">Open</a>}
              <button className="btn ghost" onClick={close}>Scan another</button>
            </div>
            {!w.signedIn && w.ready && !inWallet && <p className="sheet-note">Saved on this phone. Sign in any time to keep your wallet on every device.</p>}
          </div>
        </>
      )}
    </div>
  );
}
