import type { NextConfig } from "next";

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const nextConfig: NextConfig = {
  /* Next.js 15+ standalone output configuration */
  output: "standalone",
};

export default withBundleAnalyzer(nextConfig);
