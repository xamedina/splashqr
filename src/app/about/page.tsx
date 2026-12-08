import Link from 'next/link';
import { PublicHeader } from '@/components/PublicHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { COMPANY, operatorName, privacyEmail } from '@/lib/company';

export const metadata = {
  title: 'About and contact · SplashQR',
  description: 'Who runs SplashQR and how to reach a real person.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  const f = COMPANY.founder;
  return (
    <>
      <PublicHeader />
      <main className="wrap">
        <article className="doc">
          <h1>About SplashQR</h1>
          <p>SplashQR makes QR codes that open with your brand: a short loading screen with your logo and colors, then a page with every link you need, from your website and socials to your phone number. Codes can be static, which never expire, or dynamic, which you can change after printing and track scans for.</p>
          <p>We built SplashQR because too many QR code sites print a “free” code and then switch it off until you pay. Ours keep working. <Link href="/promise">Read our promise</Link>.</p>

          {f.name && (
            <>
              <h2>Who’s behind it</h2>
              <p><b>{f.name}</b>{f.role && `, ${f.role}`}{f.link && <> · <a href={f.link} rel="noopener">profile</a></>}</p>
              {f.bio && <p>{f.bio}</p>}
            </>
          )}

          <h2>Contact</h2>
          <table>
            <tbody>
              <tr><th>Company</th><td>{operatorName}</td></tr>
              <tr><th>Support and sales</th><td><a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a></td></tr>
              {privacyEmail !== COMPANY.supportEmail && <tr><th>Privacy requests</th><td><a href={`mailto:${privacyEmail}`}>{privacyEmail}</a></td></tr>}
              {COMPANY.address.length > 0 && <tr><th>Mailing address</th><td><address style={{ fontStyle: 'normal' }}>{COMPANY.address.map(l => <div key={l}>{l}</div>)}</address></td></tr>}
              {COMPANY.statusUrl && <tr><th>System status</th><td><a href={COMPANY.statusUrl} rel="noopener">Live uptime page</a></td></tr>}
              {COMPANY.instagram && <tr><th>Instagram</th><td><a href={COMPANY.instagram} rel="noopener">@splashqr</a></td></tr>}
            </tbody>
          </table>
          <p className="muted">Teams and agencies printing codes at scale: email us about volume needs and we’ll help you plan your rollout.</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
