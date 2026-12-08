import Link from 'next/link';
import { COMPANY } from '@/lib/company';

const QA: [string, React.ReactNode][] = [
  ['Do free codes expire?', 'No. Static codes and your 1 free dynamic code never expire and have no scan limit. Free isn’t a trial: it stays free.'],
  ['What happens when the 14-day Pro trial ends?', 'You move to Free automatically. We never ask for a card during the trial, so nothing is charged. Every code you made keeps working; dynamic codes beyond Free’s limit become read-only until you upgrade.'],
  ['If I cancel, will my printed codes stop working?', 'No. Cancelled and downgraded accounts keep every code scanning. You only lose the ability to edit codes beyond your plan’s limit and paid extras like the custom loading screen.'],
  ['Are there scan limits?', 'No. Every plan, including Free, has unlimited scans.'],
  ['Can I cancel online?', 'Yes. Go to Account, then Manage billing, and cancel there. No call or email needed. Your plan runs to the end of the period you paid for.'],
  ['Who owns my data?', <>You do. Download your codes and scan stats any time from your account. We don’t sell data or show ads. See the <Link key="p" href="/privacy">Privacy Policy</Link>.</>],
  ['Is there a plan for larger teams?', <>Email <a key="m" href={`mailto:${COMPANY.supportEmail}`}>{COMPANY.supportEmail}</a> and tell us how many codes you need.</>],
];

export function PricingFaq() {
  return (
    <section className="faq" aria-label="Pricing questions">
      <h2>Pricing questions</h2>
      {QA.map(([q, a]) => <details key={q}><summary>{q}</summary><p className="muted">{a}</p></details>)}
      <p className="hint">The full list of what never expires is on <Link href="/promise">our promise page</Link>.</p>
    </section>
  );
}
