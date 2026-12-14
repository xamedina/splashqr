# SplashQR

Free QR codes that never expire. Static and dynamic QR codes with a custom loading screen, a links page and scan stats.

Built with Next.js 14, Supabase (database, logins, logo storage) and Stripe (subscriptions). Hosted on Vercel.

## How it works

- **Dynamic codes** encode `https://splashqr.com/r/<slug>`. That route counts the scan, then sends the visitor to the loading screen and page at `/p/<slug>`, or straight to the website.
- **Short names:** a dynamic code can also have a readable short name its owner picks (`/r/bold`). Names are unique across all accounts and can't match a random slug. The random `/r/<slug>` link keeps working either way.
- **Static codes** encode the destination itself (or `/p/<slug>` for a links page). They're never tracked.
- **Plans** live in `src/lib/plans.ts`. A profile with `owner_access` set (by hand, in SQL) gets every Pro feature with no limit, whatever Stripe says. New accounts get 14 days of Pro, then Free. When a plan lapses, codes keep working; codes over the plan's limit become read-only ("frozen").

## Setup

1. **Supabase:** create a project, open SQL Editor, paste `supabase/migrations/0001_init.sql` and run it. On an existing project, run each newer file in `supabase/migrations/` that you haven't run yet, in order. Under Authentication > URL Configuration, set Site URL to your app address and add `https://<your-domain>/auth/callback` to Redirect URLs. Optional: so email links work in any browser, not just the one that asked, change the Magic Link and Reset Password templates (Authentication > Emails) to link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=magiclink` and `...&type=recovery` instead of `{{ .ConfirmationURL }}`.
2. **Stripe:** create two products, Starter ($4.99/month, $39/year) and Pro ($9.99/month, $79/year). Copy the four price ids. Add a webhook to `https://<your-domain>/api/stripe/webhook` for `checkout.session.completed` and `customer.subscription.created/updated/deleted`, and copy its signing secret. Turn on the customer portal (Settings > Billing > Customer portal).
3. **Vercel:** import the GitHub repo and add every variable from `.env.example`.

## Local development

```
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```
