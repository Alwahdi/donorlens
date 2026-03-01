import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@dl/shared', '@dl/ui', '@dl/api'],
};

export default config;
