import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isAllowedEmail } from "./allowlist";
import { getAuth } from "./auth";
import { getDb } from "./db";
import { processDue } from "./services/recurring";

/** The list is checked on every request, so a removed email is signed out at once. */
export const getUser = cache(async () => {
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
