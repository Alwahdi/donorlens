import { BrandingProvider } from '@/providers/BrandingProvider';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <BrandingProvider>{children}</BrandingProvider>;
}
