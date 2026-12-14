import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { requireUser } from '@/lib/session';
import { COMPANY } from '@/lib/company';

export const metadata = { title: 'Account · SplashQR' };

const NAMES = { free: 'Free', starter: 'Starter', pro: 'Pro' } as const;

export default async function AccountPage() {
  const { user, profile, ent, pastDue } = await requireUser('/account');
  const paid = profile?.plan && profile.plan !== 'free';
  return (
    <AppShell active="account" ent={ent} pastDue={pastDue}>
      <div className="wrap">
        <div className="page-head"><div><h1>Account</h1><p className="muted">{user.email}</p></div></div>
        <div className="panel" style={{ display: 'grid', gap: 14, maxWidth: 640 }}>
          <h2>Your plan: {ent.owner ? 'Pro (owner access)' : ent.onTrial ? `Pro trial (${ent.trialDaysLeft} day${ent.trialDaysLeft === 1 ? '' : 's'} left)` : NAMES[ent.plan]}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {ent.owner ? 'Every Pro feature with no limit on dynamic codes. This doesn’t depend on billing, so it stays on even if a subscription ends.'
              : ent.onTrial ? 'After the trial you move to Free unless you choose a plan. Every code you made keeps working.'
              : paid ? 'Change your plan, update your card or cancel any time. If you cancel, your printed codes keep working.'
                : 'You’re on Free. Upgrade to edit more dynamic codes, add a loading screen and see full stats.'}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {paid
              ? <form action="/api/stripe/portal" method="post"><button className="btn primary" type="submit">Manage billing</button></form>
              : <Link className="btn primary" href="/pricing">See plans</Link>}
            <form action="/auth/signout" method="post"><button className="btn" type="submit">Sign out</button></form>
          </div>
        </div>
        <div className="panel" style={{ display: 'grid', gap: 10, maxWidth: 640, marginTop: 14 }}>
          <h2>Your data</h2>
          <p className="muted" style={{ margin: 0 }}>Your codes, designs and scan stats belong to you. Download everything as a file whenever you like. To delete your account, email <a href={`mailto:${COMPANY.supportEmail}?subject=Delete%20my%20SplashQR%20account`}>{COMPANY.supportEmail}</a> from {user.email}.</p>
          <div><a className="btn" href="/api/account/export" download>Download my data</a></div>
        </div>
      </div>
    </AppShell>
  );
}
