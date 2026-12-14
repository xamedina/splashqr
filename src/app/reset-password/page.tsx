import { ResetForm } from './ResetForm';
import { Logo } from '@/components/Logo';

export const metadata = { title: 'Set a new password · SplashQR', robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <Logo />
        <ResetForm />
      </div>
    </div>
  );
}
