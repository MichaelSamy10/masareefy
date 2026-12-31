import type { NextConfig } from "next";

const config: NextConfig = {
  // نكتب ملفات الشرح بنفسنا بدل ما next dev يولدها
  agentRules: false,
};

export default config;
