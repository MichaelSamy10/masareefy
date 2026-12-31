/** القائمة من ALLOWED_EMAILS. لو فاضية، محدش يدخل. */
export function isAllowedEmail(email: string, list = process.env.ALLOWED_EMAILS ?? ""): boolean {
  const allowed = list.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
