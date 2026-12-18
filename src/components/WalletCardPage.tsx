'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useWallet } from '@/lib/walletStore';
import { parseScan, cleanTags } from '@/lib/wallet';
import { SITE_URL } from '@/lib/site';
import { WalletCard } from './WalletCard';
import { Icon } from './Icon';

/** The Wi-Fi password from a WIFI: code, so it can be copied. */
function wifiPassword(raw: string): string {
  const m = raw.match(/(?:^|;|:)P:((?:\\.|[^;])*)/i);
  return m ? m[1].replace(/\\(.)/g, '$1') : '';
}

/** One saved card: open it, add a note and tags, or remove it. */
export function WalletCardPage({ id }: { id: string }) {
  const w = useWallet();
  const router = useRouter();
  const item = w.items.find(i => i.id === id);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [tags, setTags] = useState('');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (item) { setTitle(item.title); setNote(item.note); setTags(item.tags.join(', ')); }
  }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!w.ready) return <div className="wrap wallet"><p className="muted" role="status">Opening your wallet…</p></div>;
  if (!item) {
    return (
      <div className="wrap wallet">
        <div className="panel empty">
          <h2>This card isn’t in your wallet</h2>
          <p className="muted">It may have been removed, or saved on another device while you were signed out.</p>
          <Link href="/wallet" className="btn">Back to my wallet</Link>
        </div>
      </div>
    );
  }

  const p = parseScan(item.raw, SITE_URL);
  const pass = item.kind === 'wifi' ? wifiPassword(item.raw) : '';
  const isVcard = /^begin:vcard/i.test(item.raw);
  const dirty = title.trim() !== item.title || note !== item.note || cleanTags(tags).join(',') !== item.tags.join(',');

  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 2000); } catch { /* clipboard blocked */ }
  }

  function saveContact() {
    const url = URL.createObjectURL(new Blob([item!.raw], { type: 'text/vcard' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = (item!.title || 'contact').replace(/[^\w -]/g, '').trim().slice(0, 60) + '.vcf';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function save() {
    setMsg('Saving…');
    const ok = await w.update(item!.id, { title: title.trim().slice(0, 200) || item!.title, note: note.slice(0, 2000), tags: cleanTags(tags) });
    setMsg(ok ? 'Saved.' : 'That didn’t save. Check your connection and try again.');
  }

  async function remove() {
    if (!window.confirm(`Remove “${item!.title}” from your wallet?`)) return;
    if (await w.remove(item!.id)) router.push('/wallet');
    else setMsg('That card couldn’t be removed. Check your connection and try again.');
  }

  return (
    <div className="wrap wallet wallet-detail">
      <p><Link href="/wallet" className="back-link">‹ My wallet</Link></p>
      <WalletCard kind={item.kind} title={item.title} subtitle={item.subtitle} raw={item.raw} date={item.scanned_at} />

      <div className="wallet-actions">
        {p.open && <a className="btn primary" href={p.open} target="_blank" rel="noopener noreferrer">Open</a>}
        {isVcard && <button className="btn primary" onClick={saveContact}>Save to contacts</button>}
        {pass && <button className="btn" onClick={() => copy(pass, 'password')}>{copied === 'password' ? 'Password copied' : 'Copy Wi‑Fi password'}</button>}
        <button className="btn" onClick={() => copy(item.raw, 'raw')}>{copied === 'raw' ? 'Copied' : 'Copy what the code says'}</button>
      </div>

      <div className="panel wallet-edit">
        <label className="f">Name
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} maxLength={200} />
        </label>
        <label className="f">Note
          <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} maxLength={2000} placeholder="Where you saw it, or why you kept it" />
        </label>
        <label className="f">Tags
          <input type="text" value={tags} onChange={e => setTags(e.target.value)} placeholder="coffee, events, Main St" />
          <small>Separate tags with commas. Search finds cards by tag.</small>
        </label>
        <div className="wallet-edit-row">
          <button className="btn primary" onClick={save} disabled={!dirty}>Save changes</button>
          {msg && <span className="muted" role="status">{msg}</span>}
        </div>
      </div>

      <details className="wallet-raw">
        <summary>What the code says</summary>
        <pre>{item.kind === 'wifi' && pass ? item.raw.replace(pass, '••••••••') : item.raw}</pre>
      </details>

      <button className="btn ghost wallet-remove" onClick={remove}><Icon name="trash" />Remove from wallet</button>
    </div>
  );
}
