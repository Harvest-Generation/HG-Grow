import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: "/Users/jaedenting/lms-hg",
  },
};

export default nextConfig;
