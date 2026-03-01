import { Suspense } from 'react';
import { LoginForm } from '../../features/auth/components/LoginForm';
import { AuthLayout } from '../../components/auth/AuthLayout';

export default function LoginPage() {
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your account to continue">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthLayout>
  );
}
