import { WalletCardPage } from '@/components/WalletCardPage';

export default function WalletItemPage({ params }: { params: { id: string } }) {
  return <WalletCardPage id={params.id} />;
}
