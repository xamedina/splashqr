'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/** Shown after someone opens a reset email: the link has already signed them in, so they only pick a new password. */
export function ResetForm() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    createClient().auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== again) { setError('Those two passwords don’t match.'); return; }
    setBusy(true); setError(null);
    const { error } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (error) { setError(/different from the old/i.test(error.message) ? 'Pick a password you haven’t used here before.' : error.message); return; }
    router.push('/dashboard'); router.refresh();
  };

  if (email === undefined) return <div className="auth-body"><p className="muted">One moment…</p></div>;
  if (email === null) {
    return (
      <div className="auth-body">
        <h1>That link didn’t work</h1>
        <p className="muted">Reset links work once, and only in the browser where you asked for them. Ask for a new one and open the newest email here.</p>
        <Link className="btn primary" href="/login?mode=forgot">Send a new reset link</Link>
      </div>
    );
  }

  return (
    <form className="auth-body" onSubmit={submit}>
      <h1>Set a new password</h1>
      <p className="muted">For {email}. You’ll stay signed in after you save it.</p>
      <label className="f" htmlFor="new-password"><span>New password</span><input id="new-password" type="password" required minLength={8} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></label>
      <label className="f" htmlFor="new-password-again"><span>Type it again</span><input id="new-password-again" type="password" required minLength={8} autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} /></label>
      <p className="hint">At least 8 characters.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn primary" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
    </form>
  );
}
