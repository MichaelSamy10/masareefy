const normalize = (email: string) => email.trim().toLowerCase();

/** The site owner, who takes over the data recorded before sign-in was turned on. */
export function isOwnerEmail(email: string, owner = process.env.OWNER_EMAIL ?? ""): boolean {
  return normalize(owner) !== "" && normalize(email) === normalize(owner);
}

/** Any value of INVITE_ONLY except false closes sign-in, so a typo cannot leave it open. */
const inviteOnly = () => !["", "false"].includes(normalize(process.env.INVITE_ONLY ?? ""));

/** Anyone can sign in. With INVITE_ONLY on, only the owner and the emails in ALLOWED_EMAILS. */
export function isAllowedEmail(email: string): boolean {
  if (!normalize(email)) return false;
  if (!inviteOnly()) return true;
  const allowed = (process.env.ALLOWED_EMAILS ?? "").split(",").map(normalize);
  return isOwnerEmail(email) || allowed.includes(normalize(email));
}
