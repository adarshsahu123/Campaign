/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@viziqo/config'],
  images: {
    domains: ['localhost', 'viziqo.com'],
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
};

module.exports = nextConfig;

