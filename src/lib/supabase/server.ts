import { createServerClient } from '@supabase/ssr';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';

/**
 * Next.js keeps fetch() results in its data cache unless told not to, and supabase-js reads
 * with fetch. Without this, a scanned code could show an older saved version of its design.
 */
const freshFetch: typeof fetch = (input, init) => fetch(input, { ...init, cache: 'no-store' });

/** Acts as the signed-in user. Row level security applies. */
export function createClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: freshFetch },
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(list) {
          try { list.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); }
          catch { /* called from a server component; middleware refreshes the session */ }
        },
      },
    },
  );
}

/** Full access, server only. Used for public pages, scan logging and Stripe webhooks. */
export function createAdminClient() {
  return createPlainClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false }, global: { fetch: freshFetch } },
  );
}
