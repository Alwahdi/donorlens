'use client';

import { ForgotPasswordForm } from '../../features/auth/components/ForgotPasswordForm';
import { AuthLayout } from '../../components/auth/AuthLayout';

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your work email and we'll send a secure reset link."
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
