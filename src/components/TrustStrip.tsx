import Link from 'next/link';

/** The four promises buyers look for before they print a code. Every line here is enforced by the app. */
export const PROMISES = [
  { t: 'Static codes never expire', d: 'Static website, phone and email codes hold your link inside the code itself, so they keep working forever, with or without us.' },
  { t: 'No scan limits on any plan', d: 'Free or paid, every scan goes through. We never cap or pause a code for traffic.' },
  { t: 'Printed codes survive cancelling', d: 'Cancel or downgrade and every dynamic code keeps sending people to its last destination.' },
  { t: 'No card for the trial', d: '14 days of Pro, then Free. Nothing is charged unless you pick a plan.' },
];

export function TrustStrip({ more = true }: { more?: boolean }) {
  return (
    <section className="trust" aria-label="Our promise">
      <ul>
        {PROMISES.map(p => <li key={p.t}><b>{p.t}</b><span className="muted">{p.d}</span></li>)}
      </ul>
      {more && <p className="hint"><Link href="/promise">Read the full promise, including what happens to your codes and data</Link></p>}
    </section>
  );
}
