// Runs before the build on Vercel. Updates the tables on production deploys only.
import { execFileSync } from "node:child_process";

if (process.env.VERCEL_ENV !== "production") {
  console.log("Skipping migrations: not a production deployment.");
} else if (!process.env.DATABASE_URL) {
  console.warn("Skipping migrations: DATABASE_URL is not set yet.");
} else {
  // If this fails the build stops and the previous version stays live
  execFileSync("npx", ["drizzle-kit", "migrate"], { stdio: "inherit" });
}
