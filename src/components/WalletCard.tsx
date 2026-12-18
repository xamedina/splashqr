import { Icon } from './Icon';
import { KIND_LABEL, cardColor, type WalletKind } from '@/lib/wallet';

const KIND_ICON: Record<WalletKind, string> = {
  splash: 'links', url: 'web', contact: 'contact', wifi: 'wifi', phone: 'phone', email: 'email', sms: 'phone', text: 'note',
};

/** One Splash Wallet card, drawn like a pass in Apple Wallet. */
export function WalletCard({ kind, title, subtitle, raw, date, compact }: {
  kind: WalletKind; title: string; subtitle: string; raw: string; date?: string; compact?: boolean;
}) {
  const when = date ? new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  return (
    <div className={`wcard${compact ? ' compact' : ''}`} style={{ '--wc': cardColor({ kind, title, raw }) } as React.CSSProperties}>
      <div className="wcard-top">
        <span className="wcard-kind"><Icon name={KIND_ICON[kind]} />{KIND_LABEL[kind]}</span>
        {when && <span className="wcard-date">{when}</span>}
      </div>
      <div className="wcard-title">{title}</div>
      {subtitle && <div className="wcard-sub">{subtitle}</div>}
    </div>
  );
}
