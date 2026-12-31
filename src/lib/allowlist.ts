const normalize = (email: string) => email.trim().toLowerCase();

/** The site owner, who takes over the data recorded before sign-in was turned on. */
export function isOwnerEmail(email: string, owner = process.env.OWNER_EMAIL ?? ""): boolean {
  return normalize(owner) !== "" && normalize(email) === normalize(owner);
}

/** The owner and everyone in ALLOWED_EMAILS can sign in. With both empty, nobody can. */
export function isAllowedEmail(email: string, list = process.env.ALLOWED_EMAILS ?? ""): boolean {
  const allowed = list.split(",").map(normalize).filter(Boolean);
  return isOwnerEmail(email) || allowed.includes(normalize(email));
}
