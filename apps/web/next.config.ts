import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@oneiros/shared'],
  reactStrictMode: true,
};

export default nextConfig;
