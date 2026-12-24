import { NextResponse, type NextRequest } from "next/server";
import { contentSecurityPolicy } from "@/infrastructure/http/securityHeaders";

const PROTECTED_PREFIXES = ["/admin", "/dashboard", "/employer", "/jobseeker"];
const SESSION_COOKIE = "job_board_session";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtectedRoute = PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (isProtectedRoute && !request.cookies.has(SESSION_COOKIE)) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  const policy = contentSecurityPolicy(btoa(crypto.randomUUID()), process.env.NODE_ENV === "development");
  // Next.js reads the nonce from the request and adds it to its own scripts.
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Every page. The API, built files and files in public/ need no page policy.
  matcher: ["/((?!api/|sanctum/|_next/static|_next/image|favicon.ico|icons/).*)"],
};
