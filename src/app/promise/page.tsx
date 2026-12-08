import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { TrustStrip } from '@/components/TrustStrip';
import { COMPANY } from '@/lib/company';
import { PRICES } from '@/lib/plans';

export const metadata = {
  title: 'Our promise: codes that never expire · SplashQR',
  description: 'No bait-and-switch. Static codes never expire, there are no scan limits, and printed codes keep working if you cancel. Here is exactly what happens to your codes and data.',
  alternates: { canonical: '/promise' },
};

export default function PromisePage() {
  return (
    <>
      <PublicHeader />
      <main className="wrap">
        <article className="doc">
          <h1>Our promise: your printed codes won’t be held hostage</h1>
          <p className="muted">Some QR code sites let you print a “free” code, then switch it off until you pay. SplashQR doesn’t. This page explains, in plain words, what keeps working and what each plan includes.</p>
        </article>
        <TrustStrip more={false} />
        <article className="doc">
          <h2>What expires? Nothing you print.</h2>
          <table>
            <thead><tr><th>Code type</th><th>What’s inside the printed code</th><th>Expires?</th></tr></thead>
            <tbody>
              <tr><td>Static website, phone or email code</td><td>Your own link, phone number or email address</td><td>Never. It doesn’t even need SplashQR to work.</td></tr>
              <tr><td>Static links page</td><td>A SplashQR link to your page</td><td>Never. Your page stays online on every plan, including Free.</td></tr>
              <tr><td>Dynamic code</td><td>A SplashQR short link that we forward</td><td>Never. It keeps forwarding on every plan, including after you cancel.</td></tr>
            </tbody>
          </table>

          <h2>Plan limits, with no fine print</h2>
          <table>
            <thead><tr><th></th><th>Free</th><th>Starter</th><th>Pro</th></tr></thead>
            <tbody>
              <tr><td>Price</td><td>$0 forever</td><td>${PRICES.starter.mo}/month or ${PRICES.starter.yr}/year</td><td>${PRICES.pro.mo}/month or ${PRICES.pro.yr}/year</td></tr>
              <tr><td>Static codes</td><td>Unlimited</td><td>Unlimited</td><td>Unlimited</td></tr>
              <tr><td>Dynamic codes you can edit</td><td>1</td><td>10</td><td>Unlimited</td></tr>
              <tr><td>Scans</td><td>Unlimited</td><td>Unlimited</td><td>Unlimited</td></tr>
              <tr><td>Codes switched off for non-payment</td><td>None</td><td>None</td><td>None</td></tr>
            </tbody>
          </table>
          <p>Every new account gets 14 days of Pro without a credit card. When the 14 days end you move to Free automatically. Nothing is charged unless you choose a plan yourself.</p>

          <h2>If you cancel or downgrade</h2>
          <ul>
            <li>Every code keeps scanning and sending people where you last pointed it.</li>
            <li>You keep editing your oldest dynamic codes, up to your new plan’s limit. The rest become read-only: they still work, you just can’t change where they go until you upgrade again.</li>
            <li>Paid features such as the custom loading screen switch off, but the code itself still opens your page or website.</li>
            <li>You cancel yourself in Account, Manage billing. There’s no call or email needed.</li>
          </ul>

          <h2>Your data is yours</h2>
          <ul>
            <li>Your codes, designs, links and scan stats belong to you. You can download all of it at any time from <Link href="/account">Account</Link>, Download my data.</li>
            <li>We don’t sell or rent data about you or the people who scan your codes, and we don’t show ads.</li>
            <li>We don’t store the IP addresses of people who scan. Scan stats keep only the device type, rough location (city level) and time. See the <Link href="/privacy">Privacy Policy</Link>.</li>
          </ul>

          <h2>The only ways a code stops working</h2>
          <ul>
            <li>You delete the code, or ask us to delete your account.</li>
            <li>The code is used for phishing, malware, scams or anything else our <Link href="/terms">Terms</Link> forbid. We switch those off to protect the people who scan.</li>
          </ul>

          <h2>Questions?</h2>
          <p>Email <a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a>. A real person reads every message. {COMPANY.statusUrl && <>You can also check <a href={COMPANY.statusUrl} rel="noopener">live system status</a>.</>}</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
