import Link from 'next/link';
import { COMPANY, operatorName } from '@/lib/company';

/** Footer for every page: who we are, how to reach us, and the legal pages. */
export function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="wrap">
        <div className="foot-cols">
          <div className="foot-id">
            <b>{COMPANY.brand}</b>
            <span className="muted">QR codes that never expire.</span>
            <a href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a>
            {COMPANY.address.length > 0 && <address className="muted">{COMPANY.address.join(', ')}</address>}
          </div>
          <nav aria-label="Product">
            <b>Product</b>
            <Link href="/pricing">Pricing</Link>
            <Link href="/promise">Our promise</Link>
            <a href={COMPANY.website}>splashqr.com</a>
          </nav>
          <nav aria-label="Company">
            <b>Company</b>
            <Link href="/about">About and contact</Link>
            {COMPANY.statusUrl && <a href={COMPANY.statusUrl} rel="noopener">System status</a>}
            {COMPANY.instagram && <a href={COMPANY.instagram} rel="noopener">Instagram</a>}
          </nav>
          <nav aria-label="Legal">
            <b>Legal</b>
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
          </nav>
        </div>
        <p className="muted foot-copy">© {new Date().getFullYear()} {operatorName}. All rights reserved.</p>
      </div>
    </footer>
  );
}
