import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Donor Portal - DL v2',
  description: 'Manage your donations and giving history',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
