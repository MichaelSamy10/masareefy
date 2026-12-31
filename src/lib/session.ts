import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isAllowedEmail } from "./allowlist";
import { getAuth } from "./auth";
import { getDb } from "./db";
import { processDue } from "./services/recurring";

/** القائمة بتتراجع مع كل طلب، فاللي إيميله يتشال منها بيخرج فورًا. */
export const getUser = cache(async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session && isAllowedEmail(session.user.email) ? session.user : null;
});

/**
 * بداية كل صفحة وكل action: بيتأكد من المستخدم وبيسجل العمليات الثابتة اللي جه معادها.
 * cache بيخليها تتنفذ مرة واحدة في الطلب مهما اتنادت.
 */
export const getContext = cache(async () => {
  const user = await getUser();
  if (!user) redirect("/login");
  const db = getDb();
  await processDue(db, user.id);
  return { db, user, userId: user.id };
});
