/**
 * Who runs SplashQR. Shown on the About page, the footer and the legal pages.
 *
 * Fill in the blanks below. Anything left empty is simply not shown, so the site
 * never displays a made-up address or name. The legal pages read better (and are
 * more trustworthy) once legalName, address and jurisdiction are set.
 */
export const COMPANY = {
  /** Brand name used everywhere. */
  brand: 'SplashQR',
  /** Registered business name, e.g. "SplashQR LLC". Empty = use the brand name. */
  legalName: 'Xavier Medina, doing business as SplashQR',
  /** Where the business is, shown publicly. City and state only; a full street address would be
   *  public too, so use a registered agent, virtual office or PO box if you ever add one. */
  address: ['Fayetteville, NC'] as string[],
  /** Support inbox shown on every page. */
  supportEmail: 'hello@splashqr.com',
  /** Inbox for privacy and data requests. Empty = use supportEmail. */
  privacyEmail: '',
  /** US state (or country) whose law governs the Terms, e.g. "the State of Florida". Empty = clause left out. */
  jurisdiction: 'the State of North Carolina',
  /** Founder shown on the About page. Empty name = section hidden. */
  founder: { name: 'Xavier Medina', role: 'Founder', bio: '', link: '' },
  /** Social profiles. */
  instagram: 'https://www.instagram.com/splashqr',
  /** Marketing site. */
  website: 'https://splashqr.com',
  /** Public uptime page (UptimeRobot, Better Stack...). Can also be set with NEXT_PUBLIC_STATUS_URL. */
  statusUrl: process.env.NEXT_PUBLIC_STATUS_URL || '',
  /** Date the Terms and Privacy Policy last changed. Update when you edit them. */
  legalUpdated: 'December 8, 2026',
};

export const operatorName = COMPANY.legalName || COMPANY.brand;
export const privacyEmail = COMPANY.privacyEmail || COMPANY.supportEmail;
