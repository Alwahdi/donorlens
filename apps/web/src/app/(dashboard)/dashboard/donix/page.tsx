'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function DonixRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/donix');
  }, [router]);
  return null;
}
