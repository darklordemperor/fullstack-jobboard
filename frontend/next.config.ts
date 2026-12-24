import type { NextConfig } from "next";
import { laravelApiUrl } from "./src/infrastructure/http/laravelApiUrl";

const apiUrl = laravelApiUrl();

const nextConfig: NextConfig = {
  allowedDevOrigins: ["frontend-e2e", "127.0.0.1"],
  // Dependabot already proposes upgrades, so next dev adds no reminders to AGENTS.md.
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
      {
        source: "/sanctum/:path*",
        destination: `${apiUrl}/sanctum/:path*`,
      },
    ];
  },
};

export default nextConfig;
