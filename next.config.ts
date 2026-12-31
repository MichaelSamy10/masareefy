import type { NextConfig } from "next";

const config: NextConfig = {
  // نكتب ملفات الشرح بنفسنا بدل ما next dev يولدها
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
