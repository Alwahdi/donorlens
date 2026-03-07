import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        disallow: ['/dashboard', '/api', '/onboarding', '/settings'],
        allow: ['/', '/login', '/register', '/events', '/campaigns'],
      },
    ],
    sitemap: `${process.env.NEXT_PUBLIC_APP_URL || 'https://app.donorlens.com'}/sitemap.xml`,
  };
}
