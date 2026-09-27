import type { NextConfig } from "next";

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const nextConfig: NextConfig = {
  /* Next.js 15+ standalone output configuration */
  output: "standalone",
  experimental: {
    serverActions: {
      bodySizeLimit: '5mb',
    },
  },
  turbopack: {
    root: __dirname,
  },
  // Phase 2: Events became Curriculum Sessions (IDs preserved). Temporary
  // redirects until the Phase 3 route cleanup.
  async redirects() {
    return [
      { source: '/admin/events', destination: '/admin/sessions', permanent: false },
      { source: '/admin/events/:id', destination: '/admin/sessions/:id', permanent: false },
      { source: '/teacher/events', destination: '/admin/sessions', permanent: false },
      { source: '/teacher/events/:id', destination: '/admin/sessions/:id', permanent: false },
    ]
  },
};

export default withBundleAnalyzer(nextConfig);
