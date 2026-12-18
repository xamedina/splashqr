'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { CodeDesign, CodeKind, CodeMode, LinkKind, SplashAnim } from '@/lib/types';
import { CODE_TYPES, LINK_KINDS, THEMES, isHex, monogram } from '@/lib/defaults';
import { drawQR, qrSvg } from '@/lib/qr';
import { fileBase, logoDataUrl, qrForPlan as planQr } from '@/lib/download';
import { checkScan, scanFix, type ScanCheck } from '@/lib/scanCheck';
import { encodedUrl, saveLink, splashAllowed, SITE_URL } from '@/lib/site';
import { tidyAlias, aliasProblem } from '@/lib/slug';
import type { Entitlements } from '@/lib/plans';
import { createClient } from '@/lib/supabase/client';
import { saveCode, deleteCode } from '@/app/codes/actions';
import { PublicPage } from './PublicPage';
import { Icon } from './Icon';

/** Logo files the storage bucket accepts, and the file extension each is saved with. */
const LOGO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export interface BuilderProps {
  userId: string;
  codeId: string | null;
  slug: string;
  /** The saved short name, if any. The downloaded code uses this, not what's typed but not yet saved. */
  alias: string | null;
  initial: { name: string; kind: CodeKind; mode: CodeMode; design: CodeDesign };
  ent: Entitlements;
  frozen: boolean;
}

type Tab = 'qr' | 'phone';

function ColorField({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <label className="f" htmlFor={id}><span>{label}</span>
      <div className="color">
        <input type="text" id={id} value={text} onChange={e => { setText(e.target.value); if (isHex(e.target.value)) onChange(e.target.value); }} />
        <input type="color" id={id + '-c'} value={isHex(value) ? value : '#000000'} onChange={e => onChange(e.target.value)} aria-label={`Pick ${label.toLowerCase()} color`} />
      </div>
    </label>
  );
}

function Seg<T extends string>({ value, options, onChange, locked }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; locked?: (v: T) => boolean }) {
  return (
    <div className="seg">
      {options.map(o => {
        const isLocked = locked?.(o.v) ?? false;
        return (
          <button key={o.v} type="button" aria-pressed={value === o.v} disabled={isLocked} title={isLocked ? 'Included in Pro' : undefined}
            onClick={() => onChange(o.v)}>{o.label}{isLocked && <span className="pro-tag">Pro</span>}</button>
        );
      })}
    </div>
  );
}

export function Builder({ userId, codeId, slug, alias, initial, ent, frozen }: BuilderProps) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [aliasDraft, setAliasDraft] = useState(alias ?? '');
  const [kind, setKind] = useState<CodeKind>(initial.kind);
  const [mode, setMode] = useState<CodeMode>(initial.mode);
  const [d, setD] = useState<CodeDesign>(initial.design);
  const [tab, setTab] = useState<Tab>('phone');
  const [replay, setReplay] = useState(1);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const logoImg = useRef<HTMLImageElement | null>(null);
  const [logoTick, setLogoTick] = useState(0);
  const artImg = useRef<HTMLImageElement | null>(null);
  const [artUploading, setArtUploading] = useState(false);
  const [scan, setScan] = useState<ScanCheck>({ state: 'checking' });
  const isNew = !codeId;

  const say = useCallback((msg: string) => { setToast(msg); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2800); return () => clearTimeout(t); }, [toast]);

  const setContent = (patch: Partial<CodeDesign['content']>) => setD(x => ({ ...x, content: { ...x.content, ...patch } }));
  const setSplash = (patch: Partial<CodeDesign['splash']>) => { setD(x => ({ ...x, splash: { ...x.splash, ...patch } })); setReplay(r => r + 1); };
  const setPage = (patch: Partial<CodeDesign['page']>) => setD(x => ({ ...x, page: { ...x.page, ...patch } }));
  const setQr = (patch: Partial<CodeDesign['qr']>) => setD(x => ({ ...x, qr: { ...x.qr, ...patch } }));

  // A new code is saved before it can be downloaded, so it can show the typed name. A saved code
  // keeps showing its saved link until the new name is saved, so a download never holds an unsaved name.
  const shownAlias = isNew ? (aliasProblem(tidyAlias(aliasDraft)) ? null : tidyAlias(aliasDraft) || null) : alias;
  const encoded = useMemo(() => encodedUrl(slug, kind, mode, d, shownAlias), [slug, kind, mode, d, shownAlias]);
  const aliasDirty = !isNew && tidyAlias(aliasDraft) !== (alias ?? '');
  const siteHost = SITE_URL.replace(/^https?:\/\//, '');
  const canSplash = splashAllowed(kind, mode) && ent.customSplash;
  const showSplash = canSplash && d.splash.on;
  const qrForPlan = useMemo(() => planQr(d.qr, ent), [d.qr, ent]);
  const artUrl = d.qr.art?.url ?? null;

  // Load the logo once so it can be drawn into the QR code.
  useEffect(() => {
    if (!d.content.logoUrl) { logoImg.current = null; setLogoTick(t => t + 1); return; }
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { logoImg.current = img; setLogoTick(t => t + 1); };
    img.src = d.content.logoUrl;
  }, [d.content.logoUrl]);

  // Load the art style picture the same way.
  useEffect(() => {
    if (!artUrl) { artImg.current = null; setLogoTick(t => t + 1); return; }
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { artImg.current = img; setLogoTick(t => t + 1); };
    img.src = artUrl;
  }, [artUrl]);

  useEffect(() => {
    if (!canvasRef.current || tab !== 'qr') return;
    drawQR(canvasRef.current, encoded, qrForPlan, 260, { logoImg: logoImg.current, artImg: artImg.current, monogram: monogram(d.content.title) });
  }, [encoded, qrForPlan, tab, logoTick, d.content.title]);

  /** The code exactly as the PNG download draws it, 1024 px across. */
  const drawFull = () => {
    const c = document.createElement('canvas');
    drawQR(c, encoded, qrForPlan, 1024, { logoImg: logoImg.current, artImg: artImg.current, monogram: monogram(d.content.title), scale: 1 });
    return c;
  };

  // Scan check: read the finished code back with a decoder, a moment after the last change.
  useEffect(() => {
    if (tab !== 'qr') return;
    setScan({ state: 'checking' });
    const t = setTimeout(() => setScan(checkScan(drawFull(), encoded)), 500);
    return () => clearTimeout(t);
    // drawFull reads the same values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [encoded, qrForPlan, tab, logoTick, d.content.title]);

  /** Upload a small image to the user's folder in the logos bucket and return its public address. */
  const uploadImage = async (file: File, what: string): Promise<string | null> => {
    const ext = LOGO_TYPES[file.type];
    if (!ext) { say(`Use a PNG, JPEG or WebP image for your ${what}.`); return null; }
    if (file.size > 2 * 1024 * 1024) { say('That image is over 2 MB. Try a smaller file.'); return null; }
    try {
      const supabase = createClient();
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('logos').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type });
      if (error) throw error;
      return supabase.storage.from('logos').getPublicUrl(path).data.publicUrl;
    } catch {
      say(`The ${what} didn’t upload. Check your connection and try again.`);
      return null;
    }
  };

  const onUpload = async (file: File) => {
    setUploading(true);
    const url = await uploadImage(file, 'logo');
    setUploading(false);
    if (url) setContent({ logoUrl: url });
  };

  const onArtUpload = async (file: File) => {
    setArtUploading(true);
    const url = await uploadImage(file, 'picture');
    setArtUploading(false);
    if (url) setQr({ art: { url, dot: d.qr.art?.dot ?? 0.45, fade: d.qr.art?.fade ?? 0.15 } });
  };
  const setArt = (patch: Partial<NonNullable<CodeDesign['qr']['art']>>) =>
    setD(x => (x.qr.art ? { ...x, qr: { ...x.qr, art: { ...x.qr.art, ...patch } } } : x));

  const [iconUploading, setIconUploading] = useState<number | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const moveLink = (from: number, to: number) => {
    if (iconUploading !== null) return;
    setD(x => {
      const links = [...x.content.links];
      if (from === to || from < 0 || to < 0 || from >= links.length || to >= links.length) return x;
      const [moved] = links.splice(from, 1);
      links.splice(to, 0, moved);
      return { ...x, content: { ...x.content, links } };
    });
  };
  const setLinkIcon = (i: number, iconUrl: string | null) =>
    setD(x => ({ ...x, content: { ...x.content, links: x.content.links.map((l, j) => (j === i ? { ...l, iconUrl } : l)) } }));
  const onIconUpload = async (i: number, file: File) => {
    setIconUploading(i);
    const url = await uploadImage(file, 'icon');
    setIconUploading(null);
    if (url) setLinkIcon(i, url);
  };

  const onSave = async () => {
    setSaving(true);
    const res = await saveCode({ id: codeId, slug, alias: mode === 'dynamic' ? tidyAlias(aliasDraft) : null, name, kind, mode, design: d });
    setSaving(false);
    if (!res.ok) { say(res.error); return; }
    say(isNew ? 'Saved. Your code is ready to download.' : 'Saved. Your printed code now shows the changes.');
    if (isNew) router.replace(`/codes/${res.id}`); else router.refresh();
  };

  const onDelete = async () => {
    if (!codeId) return;
    const res = await deleteCode(codeId);
    if (!res.ok) { say(res.error); return; }
    router.push('/dashboard');
  };

  const download = async (type: 'png' | 'svg') => {
    const file = fileBase(name);
    let href: string;
    if (type === 'png') {
      const c = drawFull();
      try { href = c.toDataURL('image/png'); } catch { say('Couldn’t export the picture inside the code. Try SVG instead.'); return; }
    } else {
      const [logoData, artData] = await Promise.all([
        qrForPlan.logo ? logoDataUrl(d.content.logoUrl) : null,
        qrForPlan.art ? logoDataUrl(qrForPlan.art.url) : null,
      ]);
      href = URL.createObjectURL(new Blob([qrSvg(encoded, qrForPlan, 1024, logoData, monogram(d.content.title), artData)], { type: 'image/svg+xml' }));
    }
    const a = document.createElement('a'); a.href = href; a.download = `${file}.${type}`; a.click();
    if (type === 'svg') setTimeout(() => URL.revokeObjectURL(href), 2000);
  };

  const linkCount = d.content.links.length;
  const typeName = CODE_TYPES.find(t => t.v === kind)!.name;
  const animName: Record<SplashAnim, string> = { pulse: 'Pulse', rise: 'Slide up', spin: 'Spinner', bar: 'Progress bar' };

  const focusTab = (t: Tab) => () => setTab(t);

  return (
    <div className="wrap">
      <div className="create-head">
        <div>
          <h1>{isNew ? 'Create a QR code' : 'Edit QR code'}</h1>
          <p className="muted">Every change shows up in the preview right away.</p>
        </div>
        <div className="name-row">
          <label className="f" htmlFor="code-name"><span>Code name (only you see this)</span>
            <input type="text" id="code-name" value={name} onChange={e => setName(e.target.value)} />
          </label>
          <button className="btn primary" type="button" onClick={onSave} disabled={saving || frozen}>{saving ? 'Saving…' : 'Save code'}</button>
        </div>
      </div>

      {frozen && (
        <div className="note warn" style={{ marginTop: 12 }}>
          <span><b>This code is frozen.</b> It still works and sends people to the same place, but your plan can’t edit it. <Link href="/pricing">Upgrade</Link> to make changes.</span>
        </div>
      )}

      <div className="builder">
        <form id="editor" autoComplete="off" onSubmit={e => e.preventDefault()}>
          <fieldset disabled={frozen} style={{ border: 0, padding: 0, margin: 0, display: 'contents' }}>
            <details className="sec" open onFocus={focusTab('phone')}>
              <summary><span className="step">1</span>What should it open? <span className="sum-note">{typeName} · {mode === 'dynamic' ? 'Dynamic' : 'Static'}</span></summary>
              <div className="sec-body">
                <div className="cards">
                  {CODE_TYPES.map(t => (
                    <button key={t.v} type="button" className="card-opt" aria-pressed={kind === t.v} onClick={() => { setKind(t.v); setTab('phone'); setReplay(r => r + 1); }}>
                      <span className="ic"><Icon name={t.v} /></span><b>{t.name}</b><small>{t.desc}</small>
                    </button>
                  ))}
                </div>
                <div>
                  <p className="lbl">Code type</p>
                  <div className="cards">
                    <button type="button" className="card-opt" aria-pressed={mode === 'dynamic'} disabled={!isNew} onClick={() => setMode('dynamic')}>
                      <span className="ic"><Icon name="dyn" /></span><b>Dynamic</b><small>Change where it goes anytime, without reprinting. Counts every scan.</small>
                    </button>
                    <button type="button" className="card-opt" aria-pressed={mode === 'static'} disabled={!isNew} onClick={() => setMode('static')}>
                      <span className="ic"><Icon name="sta" /></span><b>Static</b><small>Free forever. The destination is locked into the code and scans aren’t counted.</small>
                    </button>
                  </div>
                </div>
                {!isNew && <p className="hint">The code type can’t change after saving, because it’s part of the printed code. Make a new code to switch.</p>}
                {mode === 'static' && kind !== 'links'
                  ? <div className="note warn"><span><b>Static codes open the destination directly,</b> so they can’t show a loading screen. Pick Dynamic or Links page to get one.</span></div>
                  : mode === 'static'
                    ? <div className="note info"><span><b>Static links page:</b> you can still edit the page, but the code itself is fixed and scans aren’t counted.</span></div>
                    : <div className="note info"><span>The code points to a short link we control, so you can change the destination later and see scan stats in <b>My codes</b>.</span></div>}
                {mode === 'dynamic' && (
                  <div className="alias-field">
                    <label className="f" htmlFor="code-alias"><span>Short link name (optional)</span>
                      <div className="alias-input">
                        <span className="alias-prefix mono">{siteHost}/r/</span>
                        <input type="text" id="code-alias" value={aliasDraft} placeholder={slug} maxLength={60}
                          onChange={e => setAliasDraft(e.target.value)} onBlur={() => setAliasDraft(tidyAlias(aliasDraft))} />
                      </div>
                    </label>
                    {aliasProblem(tidyAlias(aliasDraft))
                      ? <p className="hint warn-text">{aliasProblem(tidyAlias(aliasDraft))}</p>
                      : <p className="hint">Pick a name people can read, like <span className="mono">bold</span>. Leave it empty to use the random link. The random link <span className="mono">/r/{slug}</span> always keeps working.</p>}
                    {aliasDirty && alias && <p className="hint warn-text">Save to switch. After that, anything printed with <span className="mono">/r/{alias}</span> stops working.</p>}
                    {aliasDirty && !alias && <p className="hint">Save, then download the code again to get it with the new link.</p>}
                  </div>
                )}
              </div>
            </details>

            <details className="sec" open onFocus={focusTab('phone')}>
              <summary><span className="step">2</span>Content <span className="sum-note">{kind === 'links' ? `${linkCount} links` : ''}</span></summary>
              <div className="sec-body">
                    <div className="logo-row">
                      <div className="logo-thumb">
                        {d.content.logoUrl
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={d.content.logoUrl} alt="" />
                          : <div className="monogram" style={{ width: 44, height: 44, background: d.page.primary, fontSize: 18 }}>{monogram(d.content.title)}</div>}
                      </div>
                      <label className="btn small file-btn" htmlFor="logo-file">{uploading ? 'Uploading…' : 'Upload logo'}
                        <input type="file" id="logo-file" accept="image/png,image/jpeg,image/webp" onChange={e => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ''; }} />
                      </label>
                      {d.content.logoUrl && <button type="button" className="btn small ghost" onClick={() => setContent({ logoUrl: null })}>Remove</button>}
                      <span className="hint">PNG, JPEG or WebP, square works best. Up to 2 MB. Shows on the loading screen and in the code.</span>
                    </div>
                {kind === 'links' ? (
                  <>
                    <div className="row2">
                      <label className="f" htmlFor="pg-title"><span>Page title</span><input type="text" id="pg-title" value={d.content.title} onChange={e => setContent({ title: e.target.value })} /></label>
                      <label className="f" htmlFor="pg-tag"><span>Banner text</span><input type="text" id="pg-tag" value={d.content.tagline} onChange={e => setContent({ tagline: e.target.value })} /></label>
                    </div>
                    <div>
                      <p className="lbl">Links ({linkCount})</p>
                      <div className="links">
                        {d.content.links.map((l, i) => (
                          <div className={`link-item${dragOver === i && dragFrom !== null && dragFrom !== i ? ' drop-here' : ''}${dragFrom === i ? ' dragging' : ''}`} key={i}
                            onDragOver={e => { if (dragFrom === null) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (dragOver !== i) setDragOver(i); }}
                            onDrop={e => { e.preventDefault(); if (dragFrom !== null) moveLink(dragFrom, i); setDragFrom(null); setDragOver(null); }}>
                            <span className="li-grip" draggable={iconUploading === null} title="Drag to reorder" aria-hidden="true"
                              onDragStart={e => { setDragFrom(i); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); }}
                              onDragEnd={() => { setDragFrom(null); setDragOver(null); }}><Icon name="grip" /></span>
                            <label className="li-icon file-btn" htmlFor={`li-icon-${i}`} title="Upload a custom icon"
                              style={l.iconUrl ? undefined : { background: LINK_KINDS[l.kind].color, color: '#fff' }}>
                              {iconUploading === i ? <span className="hint">…</span>
                                // eslint-disable-next-line @next/next/no-img-element
                                : l.iconUrl ? <img src={l.iconUrl} alt="" /> : <Icon name={l.kind} />}
                              <input type="file" id={`li-icon-${i}`} aria-label={`Custom icon for ${l.label || 'this link'}`} accept="image/png,image/jpeg,image/webp"
                                onChange={e => { const f = e.target.files?.[0]; if (f) onIconUpload(i, f); e.target.value = ''; }} />
                            </label>
                            <select id={`li-kind-${i}`} aria-label="Link type" value={l.kind} onChange={e => {
                              const k = e.target.value as LinkKind;
                              const links = [...d.content.links];
                              const autoLabel = !l.label || Object.values(LINK_KINDS).some(x => x.name === l.label);
                              links[i] = { ...l, kind: k, label: autoLabel ? LINK_KINDS[k].name : l.label };
                              setContent({ links });
                            }}>
                              {Object.entries(LINK_KINDS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
                            </select>
                            <input className="li-label" type="text" id={`li-label-${i}`} aria-label="Button text" placeholder="Button text" value={l.label}
                              onChange={e => { const links = [...d.content.links]; links[i] = { ...l, label: e.target.value }; setContent({ links }); }} />
                            <input className="li-value" type="text" id={`li-value-${i}`} aria-label="Link" placeholder={LINK_KINDS[l.kind].placeholder} value={l.value}
                              onChange={e => { const links = [...d.content.links]; links[i] = { ...l, value: e.target.value }; setContent({ links }); }} />
                            <div className="li-actions">
                              <button type="button" className="icon-btn" aria-label={`Move ${l.label || 'link'} up`} disabled={i === 0 || iconUploading !== null} onClick={() => moveLink(i, i - 1)}><Icon name="up" /></button>
                              <button type="button" className="icon-btn" aria-label={`Move ${l.label || 'link'} down`} disabled={i === linkCount - 1 || iconUploading !== null} onClick={() => moveLink(i, i + 1)}><Icon name="down" /></button>
                              {l.iconUrl && <button type="button" className="btn small ghost" onClick={() => setLinkIcon(i, null)}>Default icon</button>}
                              <button type="button" className="icon-btn" aria-label={`Remove ${l.label}`} onClick={() => setContent({ links: d.content.links.filter((_, j) => j !== i) })}><Icon name="trash" /></button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div><button type="button" className="btn small" onClick={() => setContent({ links: [...d.content.links, { kind: 'web', label: 'Website', value: '' }] })}>+ Add link</button></div>
                  </>
                ) : (
                  <>
                    {kind === 'web' && <label className="f" htmlFor="c-url"><span>Website address</span><input type="url" id="c-url" value={d.content.url} onChange={e => setContent({ url: e.target.value })} /></label>}
                    {kind === 'phone' && <label className="f" htmlFor="c-phone"><span>Phone number</span><input type="tel" id="c-phone" value={d.content.phone} onChange={e => setContent({ phone: e.target.value })} /></label>}
                    {kind === 'email' && <label className="f" htmlFor="c-email"><span>Email address</span><input type="email" id="c-email" value={d.content.email} onChange={e => setContent({ email: e.target.value })} /></label>}
                    {(kind !== 'web' || d.wallet?.save) && <label className="f" htmlFor="c-title"><span>Name shown on the page</span><input type="text" id="c-title" value={d.content.title} onChange={e => setContent({ title: e.target.value })} /></label>}
                    <p className="hint">{mode === 'dynamic' ? 'You can change this later. The printed code keeps working.' : 'This gets locked into the code. To change it later you would need to print a new code.'}</p>
                  </>
                )}
                {splashAllowed(kind, mode) && (
                  <div className="wallet-opt">
                    <label className="toggle" htmlFor="c-save"><input type="checkbox" id="c-save" checked={!!d.wallet?.save}
                      onChange={e => { const on = e.target.checked; setD(x => ({ ...x, wallet: on ? { save: true } : null })); setTab('phone'); }} /> Show a Save to Splash Wallet button</label>
                    <p className="hint">{kind === 'web'
                      ? 'People see a short page with your logo and a Save button for a few seconds, then go on to your website. Off: they go straight to the website.'
                      : 'People can keep your page in their Splash Wallet and open it again later. You see how many saved it in My codes.'}</p>
                  </div>
                )}
              </div>
            </details>

            <details className="sec" onToggle={e => { if ((e.target as HTMLDetailsElement).open) { setTab('phone'); setReplay(r => r + 1); } }} onFocus={focusTab('phone')}>
              <summary><span className="step">3</span>Loading screen <span className="sum-note">{!splashAllowed(kind, mode) ? 'Not available' : !ent.customSplash ? 'Starter and Pro' : d.splash.on ? `${d.splash.secs}s · ${animName[d.splash.anim]}` : 'Off'}</span></summary>
              <div className="sec-body">
                {!splashAllowed(kind, mode) ? (
                  <div className="note warn"><span>Loading screens need a <b>Dynamic</b> code or a <b>Links page</b>.</span></div>
                ) : !ent.customSplash ? (
                  <div className="note info"><span><b>Loading screens come with Starter and Pro.</b> Show your logo, colors and a welcome message before your page opens. <Link href="/pricing">See plans</Link></span></div>
                ) : (
                  <>
                    <label className="toggle" htmlFor="sp-on"><input type="checkbox" id="sp-on" checked={d.splash.on} onChange={e => setSplash({ on: e.target.checked })} /> Show a loading screen first</label>
                    <label className="f" htmlFor="sp-msg"><span>Message (optional)</span><input type="text" id="sp-msg" maxLength={40} value={d.splash.msg} placeholder="Leave empty to show only your logo" onChange={e => setSplash({ msg: e.target.value })} /></label>
                    <div><p className="lbl">Animation</p>
                      <Seg<SplashAnim> value={d.splash.anim} onChange={v => setSplash({ anim: v })} locked={v => !ent.allAnimations && v !== 'rise'}
                        options={[{ v: 'rise', label: 'Slide up' }, { v: 'pulse', label: 'Pulse' }, { v: 'spin', label: 'Spinner' }, { v: 'bar', label: 'Progress bar' }]} />
                    </div>
                    <div className="row2">
                      <ColorField id="sp-bg" label="Background" value={d.splash.bg} onChange={v => setSplash({ bg: v })} />
                      <ColorField id="sp-fg" label="Text" value={d.splash.fg} onChange={v => setSplash({ fg: v })} />
                    </div>
                    <label className="f" htmlFor="sp-secs"><span>Show for <b>{d.splash.secs}</b> seconds</span>
                      <input type="range" id="sp-secs" min={1} max={5} step={0.5} value={d.splash.secs} onChange={e => setSplash({ secs: +e.target.value })} /></label>
                  </>
                )}
              </div>
            </details>

            <details className="sec" onFocus={focusTab('phone')}>
              <summary><span className="step">4</span>Page colors</summary>
              <div className="sec-body">
                <div><p className="lbl">Color themes</p>
                  <div className="swatches">
                    {THEMES.map((t, i) => (
                      <button key={i} type="button" className="swatch" aria-label={`Theme ${i + 1}`} aria-pressed={d.page.primary === t.p && d.page.button === t.b} onClick={() => setPage({ primary: t.p, button: t.b })}>
                        <i style={{ background: t.p }} /><em style={{ background: t.b }} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="row2">
                  <ColorField id="pg-primary" label="Primary" value={d.page.primary} onChange={v => setPage({ primary: v })} />
                  <ColorField id="pg-button" label="Button" value={d.page.button} onChange={v => setPage({ button: v })} />
                  <ColorField id="pg-bg" label="Background" value={d.page.bg} onChange={v => setPage({ bg: v })} />
                </div>
              </div>
            </details>

            <details className="sec" onToggle={e => { if ((e.target as HTMLDetailsElement).open) setTab('qr'); }} onFocus={focusTab('qr')}>
              <summary><span className="step">5</span>QR code design</summary>
              <div className="sec-body">
                <div className="row2">
                  <ColorField id="qr-fg" label="Dots" value={d.qr.fg} onChange={v => setQr({ fg: v })} />
                  <ColorField id="qr-eye" label="Corners" value={d.qr.eye} onChange={v => setQr({ eye: v })} />
                  <ColorField id="qr-bg" label="Background" value={d.qr.bg} onChange={v => setQr({ bg: v })} />
                </div>
                <div><p className="lbl">Dot shape</p><Seg value={d.qr.dots} onChange={v => setQr({ dots: v })} options={[{ v: 'square', label: 'Square' }, { v: 'rounded', label: 'Rounded' }, { v: 'dots', label: 'Dots' }]} /></div>
                <div><p className="lbl">Corner shape</p><Seg value={d.qr.eyes} onChange={v => setQr({ eyes: v })} options={[{ v: 'square', label: 'Square' }, { v: 'rounded', label: 'Rounded' }, { v: 'circle', label: 'Circle' }]} /></div>
                <div>
                  <p className="lbl">Art style</p>
                  {!ent.artStyle ? (
                    <div className="note info"><span><b>Art-style codes come with Starter and Pro.</b> Put a picture behind your code and draw it as small dots. <Link href="/pricing">See plans</Link></span></div>
                  ) : (
                    <>
                      <div className="logo-row">
                        {d.qr.art && <div className="logo-thumb">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={d.qr.art.url} alt="" style={{ objectFit: 'cover' }} />
                        </div>}
                        <label className="btn small file-btn" htmlFor="qr-art">{artUploading ? 'Uploading…' : d.qr.art ? 'Change picture' : 'Add a picture'}
                          <input type="file" id="qr-art" accept="image/png,image/jpeg,image/webp" onChange={e => { const f = e.target.files?.[0]; if (f) onArtUpload(f); e.target.value = ''; }} />
                        </label>
                        {d.qr.art && <button type="button" className="btn small ghost" onClick={() => setQr({ art: null })}>Remove</button>}
                        <span className="hint">Your picture fills the code and the data is drawn as small dots over it. PNG, JPEG or WebP, up to 2 MB. Cropped to a square from the middle.</span>
                      </div>
                      {d.qr.art && <>
                        <div className="row2">
                          <label className="f" htmlFor="qr-art-dot"><span>Dot size</span>
                            <input type="range" id="qr-art-dot" min={30} max={60} step={1} value={Math.round(d.qr.art.dot * 100)} onChange={e => setArt({ dot: Number(e.target.value) / 100 })} /></label>
                          <label className="f" htmlFor="qr-art-fade"><span>Soften the picture</span>
                            <input type="range" id="qr-art-fade" min={0} max={60} step={1} value={Math.round(d.qr.art.fade * 100)} onChange={e => setArt({ fade: Number(e.target.value) / 100 })} /></label>
                        </div>
                        <p className="hint">Light, simple pictures scan best. If your phone struggles, make the dots bigger or soften the picture. Test it with your phone before you print.</p>
                      </>}
                    </>
                  )}
                </div>
                <label className="toggle" htmlFor="qr-logo"><input type="checkbox" id="qr-logo" checked={d.qr.logo && ent.logoInCode} disabled={!ent.logoInCode} onChange={e => setQr({ logo: e.target.checked })} /> Put my logo in the middle {!ent.logoInCode && <span className="pro-tag">Pro</span>}</label>
                <div><p className="lbl">Frame</p><Seg value={d.qr.frame} onChange={v => setQr({ frame: v })} options={[{ v: 'none', label: 'No frame' }, { v: 'border', label: 'Border only' }, { v: 'label', label: 'Frame with text' }]} /></div>
                {d.qr.frame === 'label' && (
                  <div className="row2">
                    <label className="f" htmlFor="qr-frametext"><span>Frame text</span><input type="text" id="qr-frametext" maxLength={18} value={d.qr.frameText} onChange={e => setQr({ frameText: e.target.value })} /></label>
                    <ColorField id="qr-framecolor" label="Frame color" value={d.qr.frameColor} onChange={v => setQr({ frameColor: v })} />
                  </div>
                )}
                {d.qr.frame === 'border' && <ColorField id="qr-framecolor" label="Border color" value={d.qr.frameColor} onChange={v => setQr({ frameColor: v })} />}
                <p className="hint">Keep the dots darker than the background so every phone camera can read the code.</p>
              </div>
            </details>
          </fieldset>

          {!isNew && !frozen && (
            <div className="danger-row">
              {confirmDelete ? (
                <><span>Delete this code? Printed copies will stop working.</span>
                  <button type="button" className="btn small danger" onClick={onDelete}>Yes, delete it</button>
                  <button type="button" className="btn small ghost" onClick={() => setConfirmDelete(false)}>Keep it</button></>
              ) : <button type="button" className="btn small ghost" onClick={() => setConfirmDelete(true)}>Delete code</button>}
            </div>
          )}
        </form>

        <aside className="preview" aria-label="Live preview">
          <div className="pv-head">
            <h2>Preview</h2>
            <div className="tabs" role="tablist">
              <button type="button" role="tab" aria-selected={tab === 'qr'} onClick={() => setTab('qr')}>QR code</button>
              <button type="button" role="tab" aria-selected={tab === 'phone'} onClick={() => { setTab('phone'); }}>What people see</button>
            </div>
          </div>
          {tab === 'qr' ? (
            <div>
              <div className="qr-stage">
                <canvas ref={canvasRef} width={260} height={260} aria-label="QR code preview" />
                <div className="dest">
                  <span className={`chip ${mode === 'dynamic' ? 'dyn' : 'sta'}`}>{mode === 'dynamic' ? 'Dynamic · editable · tracks scans' : 'Static · fixed · no tracking'}</span>
                  <div className="mono">{encoded}</div>
                  <small className="muted">{mode === 'dynamic' ? 'This short link stays the same. You change where it sends people.' : 'This is exactly what the code contains.'}</small>
                </div>
              </div>
              <div className="pv-actions" style={{ marginTop: 12 }}>
                {isNew ? <span className="hint">Save the code to download it.</span> : <>
                  <button className="btn small" type="button" onClick={() => download('png')}>{scan.state === 'fail' ? 'Download PNG anyway' : 'Download PNG'}</button>
                  <button className="btn small" type="button" onClick={() => download('svg')}>{scan.state === 'fail' ? 'Download SVG anyway' : 'Download SVG (for print)'}</button>
                </>}
              </div>
              <p className={`scan-check ${scan.state}`} role="status" aria-live="polite">
                {scan.state === 'checking' && 'Checking that the code scans…'}
                {scan.state === 'ok' && <><b>Scans at every size we tried.</b> Test it with your phone camera too before you print.</>}
                {scan.state === 'fail' && <><b>Phones may have trouble reading this code.</b> {scanFix(qrForPlan, { longStatic: mode === 'static' && encoded.length > 120 })} Test it with your phone camera before you print.</>}
                {scan.state === 'unknown' && 'The scan check couldn’t read this picture. Test the code with your phone camera before you print.'}
              </p>
            </div>
          ) : (
            <div>
              <div className="phone"><div className="screen">
                <PublicPage kind={kind} design={d} showSplash={showSplash} branding={!ent.removeBranding} preview replayKey={replay} onPreviewAction={say}
                  saveRaw={saveLink(slug, kind, mode, d, shownAlias)} />
              </div></div>
              <div className="replay-row" style={{ marginTop: 12 }}>
                {showSplash && <button className="btn small" type="button" onClick={() => setReplay(r => r + 1)}>Replay loading screen</button>}
              </div>
            </div>
          )}
        </aside>
      </div>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
