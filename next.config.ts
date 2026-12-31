import type { NextConfig } from "next";

const config: NextConfig = {
  // The docs are written by hand, so next dev should not generate any
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // Going back to a page within 30 seconds is instant. Saving a change clears this at once.
    staleTimes: { dynamic: 30 },
  },
};

export default config;
