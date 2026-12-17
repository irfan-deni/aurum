import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { isAllowedEmail } from "./allowed-emails";
import { auth } from "./server";

// Call this inside every private query and Server Action. The redirect in
// proxy.ts is a convenience, not the security boundary.
// cache() keeps it to one session lookup per request.
export const requireUser = cache(async () => {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  if (!isAllowedEmail(session.user.email)) redirect("/auth/no-access");
  return session.user;
});
