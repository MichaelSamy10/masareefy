import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { isAllowedEmail, isOwnerEmail } from "./allowlist";
import { getDb } from "./db";
import * as schema from "./db/schema";
import { prepareAccount } from "./services/account";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

/** On Vercel, falls back to the production domain when BETTER_AUTH_URL is not set. */
function siteUrl(): string {
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!process.env.BETTER_AUTH_URL && domain) return `https://${domain}`;
  return requireEnv("BETTER_AUTH_URL");
}

function createAuth() {
  return betterAuth({
    appName: "Masareefy",
    baseURL: siteUrl(),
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
          // Not allowed or not verified: the account is never created
          before: async (user) => isAllowedEmail(user.email) && user.emailVerified,
        },
      },
      session: {
        create: {
          before: async ({ userId }) => {
            const db = getDb();
            const [user] = await db
              .select({ email: schema.user.email })
              .from(schema.user)
              .where(eq(schema.user.id, userId));
            if (!user || !isAllowedEmail(user.email)) return false;
            await prepareAccount(db, userId, isOwnerEmail(user.email));
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

/** Created on the first request, so the build does not need the keys. */
export const getAuth = () => (auth ??= createAuth());
