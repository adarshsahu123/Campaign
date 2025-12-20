/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@viziqo/config', '@viziqo/shared'],
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
      },
      {
        protocol: 'https',
        hostname: 'viziqo.com',
      },
      {
        protocol: 'https',
        hostname: '**.viziqo.com', // Allows all subdomains like www.viziqo.com, campaign.viziqo.com
      },
    ],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  // Turbopack config (Next.js 16 uses Turbopack by default)
  turbopack: {},
};

module.exports = nextConfig;

