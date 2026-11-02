import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  output: "standalone",
  typedRoutes: true,
  outputFileTracingRoot: path.resolve(__dirname),
  allowedDevOrigins: ["198.18.0.1"],
  async rewrites() {
    return [
      { source: "/papers", destination: "/?view=papers" },
      { source: "/finance", destination: "/?view=finance" },
      { source: "/pricing", destination: "/?view=pricing" },
      { source: "/brief", destination: "/?view=brief" }
    ];
  },
  webpack: (config, { dev }) => {
    if (dev) {
      config.cache = false;
    }

    return config;
  }
};

export default nextConfig;