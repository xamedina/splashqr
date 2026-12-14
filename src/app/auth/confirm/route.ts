import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

/**
 * Email links that carry a token_hash instead of a code. Unlike /auth/callback, these work
 * in any browser or device, not just the one that asked for the email. Supabase uses them
 * once its email templates link to /auth/confirm (see README).
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const tokenHash = url.searchParams.get('token_hash');
  const type = url.searchParams.get('type') as EmailOtpType | null;
  const next = url.searchParams.get('next') || (type === 'recovery' ? '/reset-password' : '/dashboard');
  const safeNext = next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard';
  if (tokenHash && type) {
    const { error } = await createClient().auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  const mode = type === 'recovery' ? 'forgot' : 'signin';
  return NextResponse.redirect(new URL(`/login?mode=${mode}&error=link`, url.origin));
}
