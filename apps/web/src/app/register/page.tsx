'use client';

import { RegisterForm } from '../../features/auth/components/RegisterForm';
import { AuthLayout } from '../../components/auth/AuthLayout';

export default function RegisterPage() {
  return (
    <AuthLayout title="Create an account" subtitle="Sign up to get started with DonorLens">
      <RegisterForm />
    </AuthLayout>
  );
}
