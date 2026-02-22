import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

const PUBLIC_ROUTES = ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/auth/callback"];
const CUSTOMER_ROUTES = ["/explore", "/my-events", "/cart"];
const VENDOR_ROUTES = ["/vendor"];
const ADMIN_ROUTES = ["/admin"];
const SHARED_ROUTES = ["/messages"];

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // Allow public routes
  if (pathname === "/" || PUBLIC_ROUTES.slice(1).some((route) => pathname.startsWith(route))) {
    return supabaseResponse;
  }

  // Allow static files and API routes
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/static")
  ) {
    return supabaseResponse;
  }

  // Redirect unauthenticated users to login
  if (!user) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Fetch user role from database
  const { data: userData, error } = await supabase
    .from("users")
    .select("role, onboarding_completed")
    .eq("id", user.id)
    .single();

  const userRole = userData?.role;
  const onboardingCompleted = userData?.onboarding_completed ?? true;

  // Check customer routes
  if (CUSTOMER_ROUTES.some((route) => pathname.startsWith(route))) {
    if (userRole !== "CUSTOMER") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
    return supabaseResponse;
  }

  // Check vendor routes
  if (VENDOR_ROUTES.some((route) => pathname.startsWith(route))) {
    if (userRole !== "VENDOR") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
    // Redirect to onboarding if not completed
    if (!onboardingCompleted && !pathname.startsWith("/vendor/onboarding")) {
      return NextResponse.redirect(new URL("/vendor/onboarding", request.url));
    }
    return supabaseResponse;
  }

  // Check admin routes
  if (ADMIN_ROUTES.some((route) => pathname.startsWith(route))) {
    if (userRole !== "ADMIN") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
    return supabaseResponse;
  }

  // Check shared routes (messages) - allow customers and vendors
  if (SHARED_ROUTES.some((route) => pathname.startsWith(route))) {
    if (userRole !== "CUSTOMER" && userRole !== "VENDOR") {
      return NextResponse.redirect(new URL("/unauthorized", request.url));
    }
    return supabaseResponse;
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
