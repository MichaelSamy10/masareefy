/** Reads ALLOWED_EMAILS. An empty list lets nobody in. */
export function isAllowedEmail(email: string, list = process.env.ALLOWED_EMAILS ?? ""): boolean {
  const allowed = list.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
