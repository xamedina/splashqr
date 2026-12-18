import Link from 'next/link';
import { Logo } from './Logo';

/** Top bar for signed-out pages. */
export function PublicHeader() {
  return (
    <header className="top">
      <div className="wrap">
        <Logo />
        <nav className="nav" aria-label="Main">
          <Link href="/wallet">Splash Wallet</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/promise">Our promise</Link>
          <Link href="/about">About</Link>
          <Link href="/login?mode=signin">Sign in</Link>
        </nav>
      </div>
    </header>
  );
}
