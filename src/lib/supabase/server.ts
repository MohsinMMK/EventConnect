import { createServerClient } from "@supabase/ssr";
import { getPublicEnv } from "@/lib/env";
import { cache } from "react";

// Dynamic import for cookies to avoid issues with Edge Runtime
async function getCookieStore() {
  const { cookies } = await import("next/headers");
  return cookies();
}

export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  const cookieStore = await getCookieStore();

  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: Record<string, unknown> }[]) {
        for (const cookie of cookiesToSet) {
          cookieStore.set(cookie.name, cookie.value, cookie.options);
        }
      },
    },
  });
}

// Cached version for use in Server Components
export const getServerUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return null;
  }
  
  return user;
});

export async function getServerUserWithRole() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return null;
  }
  
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single();
    
  if (userError || !userData) {
    return null;
  }
  
  return {
    ...user,
    profile: userData,
  };
}

export async function requireAuth() {
  const user = await getServerUser();
  
  if (!user) {
    throw new Error("Unauthorized: Authentication required");
  }
  
  return user;
}

export async function requireRole(allowedRoles: string[]) {
  const userWithRole = await getServerUserWithRole();
  
  if (!userWithRole) {
    throw new Error("Unauthorized: Authentication required");
  }
  
  const userRole = userWithRole.profile?.role;
  
  if (!allowedRoles.includes(userRole)) {
    throw new Error(`Forbidden: Role '${userRole}' is not authorized for this action`);
  }
  
  return userWithRole;
}

export async function requireCustomer() {
  return requireRole(["CUSTOMER"]);
}

export async function requireVendor() {
  return requireRole(["VENDOR"]);
}

export async function requireAdmin() {
  return requireRole(["ADMIN"]);
}
