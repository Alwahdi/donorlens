import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Donor Portal — DonorLens',
  description: 'Manage your donations and giving history',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
