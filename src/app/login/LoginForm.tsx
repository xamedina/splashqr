'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

type Mode = 'signup' | 'signin' | 'forgot';

/** Supabase's wording for the error people actually hit, in plain words. */
function friendly(message: string) {
  if (/rate limit|only request this after/i.test(message)) return 'Too many emails were sent just now. Wait a few minutes, then try again.';
  return message;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') || '/dashboard';
  const initial = params.get('mode');
  const [mode, setMode] = useState<Mode>(initial === 'signin' || initial === 'forgot' ? initial : 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get('error')
    ? initial === 'forgot' ? 'That reset link expired or was already used. Ask for a new one below.' : 'That sign-in link expired. Try again.'
    : null);
  const [sent, setSent] = useState<string | null>(null);

  const redirectTo = (to = next) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;
  const switchTo = (m: Mode) => { setMode(m); setError(null); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null);
    const supabase = createClient();
    if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectTo('/reset-password') });
      setBusy(false);
      if (error) { setError(friendly(error.message)); return; }
      setSent(`If ${email} has an account, we sent it a link to set a new password. Open the newest email in this same browser. Each link works once.`);
    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } });
      setBusy(false);
      if (error) { setError(friendly(error.message)); return; }
      if (data.session) { router.push(next); router.refresh(); return; }
      setSent(`We sent a link to ${email}. Open it to finish signing up.`);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) { setError('That email and password don’t match. Try again, use a sign-in link, or reset your password.'); return; }
      router.push(next); router.refresh();
    }
  };

  const magicLink = async () => {
    if (!email) { setError('Type your email first, then tap the link option.'); return; }
    setBusy(true); setError(null);
    const { error } = await createClient().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    setBusy(false);
    if (error) { setError(friendly(error.message)); return; }
    setSent(`We sent a sign-in link to ${email}. Open the newest email in this same browser. Asking again cancels the older link.`);
  };

  if (sent) return <div className="auth-body"><h1>Check your email</h1><p className="muted">{sent}</p><button className="btn" type="button" onClick={() => setSent(null)}>Back</button></div>;

  const heading = mode === 'signup' ? 'Make your free account' : mode === 'signin' ? 'Welcome back' : 'Reset your password';
  const intro = mode === 'signup' ? 'Every new account gets 14 days of Pro. No credit card needed.'
    : mode === 'signin' ? 'Sign in to edit your codes and see your scans.'
      : 'Type the email you signed up with. We’ll send a link to set a new password.';

  return (
    <form className="auth-body" onSubmit={submit}>
      <h1>{heading}</h1>
      <p className="muted">{intro}</p>
      <label className="f" htmlFor="email"><span>Email</span><input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
      {mode !== 'forgot' && (
        <label className="f" htmlFor="password"><span>Password</span><input id="password" type="password" required minLength={8} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} /></label>
      )}
      {mode === 'signin' && <p className="hint" style={{ marginTop: -6 }}><button type="button" className="linkish" onClick={() => switchTo('forgot')}>Forgot password?</button></p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn primary" type="submit" disabled={busy}>
        {busy ? 'One moment…' : mode === 'signup' ? 'Sign up free' : mode === 'signin' ? 'Sign in' : 'Email me a reset link'}
      </button>
      {mode === 'signup' && <p className="hint">By signing up you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>}
      {mode === 'signin' && <button className="btn ghost" type="button" onClick={magicLink} disabled={busy}>Email me a sign-in link instead</button>}
      <p className="muted switch">
        {mode === 'signup' && <>Already have an account? <button type="button" className="linkish" onClick={() => switchTo('signin')}>Sign in</button></>}
        {mode === 'signin' && <>New here? <button type="button" className="linkish" onClick={() => switchTo('signup')}>Make a free account</button></>}
        {mode === 'forgot' && <>Remembered it? <button type="button" className="linkish" onClick={() => switchTo('signin')}>Back to sign in</button></>}
      </p>
    </form>
  );
}
