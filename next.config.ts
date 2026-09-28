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
  // Legacy routes (Phase 2 events, Phase 3 /teacher retirement). Temporary
  // redirects keep old bookmarks working; IDs are preserved.
  async redirects() {
    return [
      { source: '/admin/events', destination: '/admin/sessions', permanent: false },
      { source: '/admin/events/:id', destination: '/admin/sessions/:id', permanent: false },
      { source: '/teacher/events', destination: '/admin/sessions', permanent: false },
      { source: '/teacher/events/:id', destination: '/admin/sessions/:id', permanent: false },
      { source: '/teacher/learners/:id', destination: '/admin/learners/:id', permanent: false },
      { source: '/teacher', destination: '/admin', permanent: false },
      { source: '/teacher/:path*', destination: '/admin', permanent: false },
    ]
  },
};

export default withBundleAnalyzer(nextConfig);
