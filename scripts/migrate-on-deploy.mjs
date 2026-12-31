// بيتنفذ قبل الـ build على Vercel. بيحدث الجداول في نشر الموقع الأساسي بس.
import { execFileSync } from "node:child_process";

if (process.env.VERCEL_ENV !== "production") {
  console.log("Skipping migrations: not a production deployment.");
} else if (!process.env.DATABASE_URL) {
  console.warn("Skipping migrations: DATABASE_URL is not set yet.");
} else {
  // لو فشلت، الـ build بيقف والنسخة القديمة بتفضل شغالة
  execFileSync("npx", ["drizzle-kit", "migrate"], { stdio: "inherit" });
}
