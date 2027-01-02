import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isAllowedEmail } from "./allowlist";
import { getAuth } from "./auth";
import { REQUIRE_SIGN_IN } from "./config";
import { getDb } from "./db";
import { getOwner } from "./services/owner";
import { processDue } from "./services/recurring";

/** Checked on every request, so an email that is no longer allowed is signed out at once. */
export const getUser = cache(async () => {
  if (!REQUIRE_SIGN_IN) return getOwner(getDb());
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session && isAllowedEmail(session.user.email) ? session.user : null;
});

/**
 * Start of every page and action: checks the user and records recurring items that are due.
 * cache makes it run once per request however often it is called.
 */
export const getContext = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");
  const db = getDb();
  await processDue(db, user.id);
  return { db, user, userId: user.id };
});
