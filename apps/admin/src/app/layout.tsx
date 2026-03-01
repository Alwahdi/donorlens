import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Admin Panel - DL v2',
  description: 'Platform administration and management',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
