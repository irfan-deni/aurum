import "server-only";

// Second lock besides disabled sign-up: even a valid login gets nothing unless
// its email is listed. An empty or missing list lets nobody in.
const allowed = new Set(
  (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

export function isAllowedEmail(email: string) {
  return allowed.has(email.trim().toLowerCase());
}
