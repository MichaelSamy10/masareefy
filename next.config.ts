import type { NextConfig } from "next";

const config: NextConfig = {
  // The docs are written by hand, so next dev should not generate any
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
