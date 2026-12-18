import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { COMPANY, operatorName, privacyEmail } from '@/lib/company';

export const metadata = {
  title: 'Privacy Policy · SplashQR',
  description: 'What SplashQR collects from account holders and from people who scan QR codes, and what we never do with it.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  const mail = <a href={`mailto:${privacyEmail}`}>{privacyEmail}</a>;
  return (
    <>
      <PublicHeader />
      <main className="wrap">
        <article className="doc">
          <h1>Privacy Policy</h1>
          <p className="muted">Last updated {COMPANY.legalUpdated}</p>
          <p>{operatorName} (“SplashQR”, “we”) runs a QR code service. Two groups of people share data with us: <b>account holders</b>, who make codes, and <b>scanners</b>, who scan them. This policy covers both. The short version: we collect what we need to run your codes, we don’t store scanners’ IP addresses, and we never sell data or show ads.</p>

          <h2>People who scan a SplashQR code</h2>
          <p>When someone scans a dynamic code, our server records the scan and forwards them. For each scan we keep:</p>
          <table>
            <thead><tr><th>What</th><th>How we get it</th><th>Why</th></tr></thead>
            <tbody>
              <tr><td>Date and time</td><td>Our server clock</td><td>Scan counts over time</td></tr>
              <tr><td>Device type (iPhone, Android, computer, other)</td><td>Worked out from the browser’s user agent; the user agent itself isn’t stored</td><td>Device breakdown for the code’s owner</td></tr>
              <tr><td>Approximate location: country, region, city</td><td>Looked up by our host from the network address at the moment of the scan</td><td>Location breakdown for the code’s owner</td></tr>
              <tr><td>A visitor code that changes every day</td><td>A one-way scramble of the network address, browser and date, which can’t be turned back into an IP address</td><td>Counting unique visitors without tracking anyone across days</td></tr>
            </tbody>
          </table>
          <ul>
            <li>We <b>don’t store IP addresses</b>, names, phone numbers, or precise location of scanners, and we don’t set cookies on scan pages. Our host keeps short-lived technical request logs for security and debugging, which it deletes automatically.</li>
            <li>Scans by search engines and link previews are ignored.</li>
            <li>Static website, phone and email codes don’t pass through SplashQR at all, so we learn nothing when they’re scanned.</li>
            <li>The owner of a code sees totals and breakdowns of its scans. They don’t see any one scanner’s identity.</li>
            <li>Pages load fonts from Google Fonts, so Google receives the visitor’s network address when the page loads, under <a href="https://policies.google.com/privacy" rel="noopener">Google’s privacy policy</a>.</li>
            <li>Once a scanner taps a link on a SplashQR page, the site they visit has its own privacy practices.</li>
          </ul>

          <h2>Account holders</h2>
          <ul>
            <li><b>Account details:</b> your email address and a password, which is stored only in scrambled (hashed) form by our login provider. For security, the login provider also logs sign-in attempts, including the network address used.</li>
            <li><b>Your codes:</b> names, designs, links, text and logos you add. Links pages and uploaded logos are public, because anyone who scans needs to see them.</li>
            <li><b>Billing:</b> handled by Stripe. We keep your plan, subscription status and Stripe customer reference. We never see or store your full card number.</li>
            <li><b>Emails:</b> we send sign-up, sign-in and billing emails. We’ll only send marketing emails if you opt in, and every one has an unsubscribe link.</li>
          </ul>

          <h2>Splash Wallet</h2>
          <ul>
            <li><b>Saved cards:</b> when you save a code to Splash Wallet, we keep what the code says, the name and notes you add, and when you saved it. Signed out, cards stay on your phone and never reach us. Signed in, they’re kept with your account, and only you can see them.</li>
            <li><b>What a code’s owner sees:</b> how many Splash Wallet accounts saved their code. Never who saved it, and nothing else from your wallet.</li>
          </ul>

          <h2>What we never do</h2>
          <ul>
            <li>Sell or rent personal data.</li>
            <li>Show ads, or share scan data with advertisers or data brokers.</li>
            <li>Use your codes or scan data for anything except running and improving the Service for you.</li>
          </ul>

          <h2>Who processes data for us</h2>
          <table>
            <thead><tr><th>Provider</th><th>What for</th></tr></thead>
            <tbody>
              <tr><td>Supabase</td><td>Database, logins and logo storage</td></tr>
              <tr><td>Vercel</td><td>Hosting, scan forwarding and approximate location lookup</td></tr>
              <tr><td>Stripe</td><td>Payments and invoices</td></tr>
              <tr><td>Google Fonts</td><td>Website fonts</td></tr>
            </tbody>
          </table>
          <p>These providers may process data in the United States and other countries. Where the law requires it, we rely on their standard contractual clauses for international transfers.</p>

          <h2>How long we keep data</h2>
          <ul>
            <li>Codes and their scan history are kept until you delete the code. Deleting a code deletes its scans right away.</li>
            <li>Account data is kept until you ask us to delete your account. We then delete it within 30 days, except billing records we must keep by law.</li>
          </ul>

          <h2>Your rights</h2>
          <p>Wherever you live, you can:</p>
          <ul>
            <li><b>Download</b> your codes and scan data at any time from <Link href="/account">Account</Link>, Download my data;</li>
            <li><b>Correct</b> or <b>delete</b> your codes yourself, or ask us to delete your whole account;</li>
            <li>ask what data we hold about you, or object to how we use it.</li>
          </ul>
          <p>If you’re in the EU, UK or California, these rights are also given to you by the GDPR, UK GDPR and CCPA, and you can complain to your local data protection authority. We answer requests within 30 days. Email {mail}. If you scanned a code and want to ask about it, tell us the code’s link and we’ll help.</p>
          <p>For account data we rely on our contract with you; for scan statistics we rely on our and our customers’ legitimate interest in counting scans in a privacy-friendly way.</p>

          <h2>Security</h2>
          <p>All traffic uses HTTPS. Our database only lets each account read its own codes and scans, and our providers encrypt stored data. If a breach affects your data, we’ll tell you without undue delay.</p>

          <h2>Children</h2>
          <p>SplashQR isn’t meant for children under 16, and we don’t knowingly collect their data.</p>

          <h2>Changes</h2>
          <p>If we change this policy in a way that matters, we’ll email account holders before it takes effect and update the date above.</p>

          <h2>Contact</h2>
          <p>{operatorName}{COMPANY.address.length > 0 && <>, {COMPANY.address.join(', ')}</>}. Email {mail}.</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
