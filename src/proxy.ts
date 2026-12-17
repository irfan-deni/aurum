import { auth } from "@/lib/auth/server";

// Sends signed-out visitors to the sign-in page. Data access is checked again
// by requireUser(), next to each query and action.
export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: ["/auth", "/api/health", "/api/mt4"],
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)",
  ],
};
