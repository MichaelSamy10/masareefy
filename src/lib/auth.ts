import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { isAllowedEmail } from "./allowlist";
import { getDb } from "./db";
import * as schema from "./db/schema";
import { createDefaultCategories } from "./services/categories";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function createAuth() {
  return betterAuth({
    appName: "Masareefy",
    baseURL: requireEnv("BETTER_AUTH_URL"),
    secret: requireEnv("BETTER_AUTH_SECRET"),
    database: drizzleAdapter(getDb(), { provider: "pg", schema }),
    socialProviders: {
      google: {
        clientId: requireEnv("GOOGLE_CLIENT_ID"),
        clientSecret: requireEnv("GOOGLE_CLIENT_SECRET"),
        prompt: "select_account",
      },
    },
    onAPIError: { errorURL: "/login" },
    databaseHooks: {
      user: {
        create: {
          // إيميل مش في القائمة: الحساب ما بيتعملش أصلًا
          before: async (user) => isAllowedEmail(user.email) && user.emailVerified,
          after: async (user) => createDefaultCategories(getDb(), user.id),
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

/** بيتعمل عند أول طلب، عشان الـ build ما يحتاجش المفاتيح. */
export const getAuth = () => (auth ??= createAuth());
