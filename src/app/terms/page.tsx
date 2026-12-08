import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { COMPANY, operatorName } from '@/lib/company';

export const metadata = {
  title: 'Terms of Service · SplashQR',
  description: 'The rules for using SplashQR, written for QR codes, redirects and links pages.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  const mail = <a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a>;
  return (
    <>
      <PublicHeader />
      <main className="wrap">
        <article className="doc">
          <h1>Terms of Service</h1>
          <p className="muted">Last updated {COMPANY.legalUpdated}</p>
          <p>These terms are an agreement between you and {operatorName} (“SplashQR”, “we”, “us”) for using splashqr.com, app.splashqr.com and the QR codes, short links and pages we host (the “Service”). By making an account or using the Service you agree to them. If you use SplashQR for a company, you agree on its behalf.</p>

          <h2>1. Your account</h2>
          <p>You need to be at least 16 years old to make an account. Keep your password safe and tell us at {mail} if you think someone else got into your account. You’re responsible for what happens in it.</p>

          <h2>2. What the Service does</h2>
          <p>SplashQR lets you design QR codes, host a links page and loading screen, and use dynamic codes: short links on our domain that we forward to a destination you choose and can change. Static website, phone and email codes contain your destination directly and don’t depend on us. Links pages and dynamic codes are served by SplashQR.</p>

          <h2>3. Our code continuity commitment</h2>
          <p>We don’t switch off codes to make you pay. While the Service runs, your static codes, links pages and dynamic codes keep working on every plan, including Free, after a trial ends, and after you cancel or downgrade. When your plan allows fewer editable dynamic codes than you have, your oldest ones stay editable and the rest become read-only but keep forwarding. Codes stop working only if you delete them or your account, or if we remove them under section 5. Details are on <Link href="/promise">our promise page</Link>.</p>

          <h2>4. Plans, trials and billing</h2>
          <ul>
            <li>New accounts get a 14-day Pro trial with no payment card. When it ends you move to Free. We never charge you without you choosing a paid plan.</li>
            <li>Paid plans are billed in advance, monthly or yearly, through our payment processor Stripe, and renew automatically until you cancel.</li>
            <li>You can cancel any time from Account, Manage billing. Your plan stays active until the end of the period you’ve paid for, then moves to Free.</li>
            <li>Prices are shown on the <Link href="/pricing">pricing page</Link> and may include tax where required. If we change a price, we’ll tell you by email at least 30 days before it applies to your next renewal.</li>
            <li>If you think you were charged by mistake, email {mail} and we’ll look into it.</li>
          </ul>

          <h2>5. Acceptable use</h2>
          <p>Because people trust a QR code before they can see where it goes, you may not use SplashQR to:</p>
          <ul>
            <li>phish, collect passwords or payment details under false pretenses, or impersonate another person or business;</li>
            <li>send people to malware, scams, fake stores, or illegal content;</li>
            <li>infringe anyone’s copyright, trademark or privacy;</li>
            <li>harass, threaten or spam people;</li>
            <li>overload, probe or interfere with the Service, or resell it without our written OK.</li>
          </ul>
          <p>If a code or page breaks these rules, we may switch it off or suspend the account, and where we can we’ll tell you why. You can report a bad code at {mail}.</p>

          <h2>6. Your content</h2>
          <p>You own the logos, text, links and other content you add, and the scan data your codes collect. You give us permission to store, display and serve that content only as needed to run the Service for you. Logos you upload and your links pages are publicly viewable by anyone who scans or opens them. You can download your data at any time from your account.</p>

          <h2>7. Our property</h2>
          <p>The SplashQR name, logo, software and website belong to us. The QR code images you make with SplashQR are yours to use and print however you like.</p>

          <h2>8. Ending the agreement</h2>
          <p>You can stop using SplashQR at any time, and ask us to delete your account by emailing {mail}. Deleting your account deletes your links pages and dynamic codes, so they stop working; static website, phone and email codes keep working because they don’t use our servers. We may end or suspend accounts that seriously or repeatedly break these terms. If we ever decide to shut the Service down, we’ll give at least 90 days’ notice by email so you can move your codes.</p>

          <h2>9. Availability</h2>
          <p>We work hard to keep codes and pages online around the clock{COMPANY.statusUrl ? <> and publish our uptime on a <a href={COMPANY.statusUrl} rel="noopener">public status page</a></> : null}, but we can’t promise the Service will never be interrupted.</p>

          <h2>10. Disclaimers</h2>
          <p>The Service is provided “as is” and “as available”. To the fullest extent the law allows, we disclaim all warranties, express or implied, including fitness for a particular purpose and non-infringement. Test your codes before printing them.</p>

          <h2>11. Limit of liability</h2>
          <p>To the fullest extent the law allows, we aren’t liable for indirect, incidental, special or consequential damages, or for lost profits, revenue or data. Our total liability for any claim about the Service is limited to the amount you paid us in the 12 months before the claim, or $50 if you haven’t paid us anything.</p>

          <h2>12. Changes to these terms</h2>
          <p>We may update these terms. For changes that matter, we’ll email account holders at least 14 days before they take effect. Using SplashQR after that means you accept the new terms.</p>

          {COMPANY.jurisdiction && (
            <>
              <h2>13. Governing law</h2>
              <p>These terms are governed by the laws of {COMPANY.jurisdiction}, without regard to its conflict-of-law rules.</p>
            </>
          )}

          <h2>Contact</h2>
          <p>{operatorName}{COMPANY.address.length > 0 && <>, {COMPANY.address.join(', ')}</>}. Email {mail}.</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
