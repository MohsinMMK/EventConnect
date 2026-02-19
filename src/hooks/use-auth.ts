"use client";

import { useEffect, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  role: "CUSTOMER" | "VENDOR" | "ADMIN";
  avatar_url?: string;
  onboarding_completed?: boolean;
  phone_verified?: boolean;
}

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  isLoading: boolean;
  error: Error | null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    profile: null,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    const supabase = getBrowserClient();

    const fetchUser = async () => {
      try {
        const {
          data: { user: authUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) {
          setState({ user: null, profile: null, isLoading: false, error: authError });
          return;
        }

        if (authUser) {
          const { data: profile } = await supabase
            .from("users")
            .select("id, email, full_name, role, avatar_url, onboarding_completed, phone_verified")
            .eq("id", authUser.id)
            .single();

          setState({
            user: authUser,
            profile: profile as UserProfile | null,
            isLoading: false,
            error: null,
          });
        } else {
          setState({ user: null, profile: null, isLoading: false, error: null });
        }
      } catch (error) {
        setState({
          user: null,
          profile: null,
          isLoading: false,
          error: error instanceof Error ? error : new Error("Unknown error"),
        });
      }
    };

    fetchUser();

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event: string, session: { user: User | null } | null) => {
      if (session?.user) {
        const { data: profile } = await supabase
          .from("users")
          .select("id, email, full_name, role, avatar_url, onboarding_completed, phone_verified")
          .eq("id", session.user.id)
          .single();

        setState({
          user: session.user,
          profile: profile as UserProfile | null,
          isLoading: false,
          error: null,
        });
      } else {
        setState({ user: null, profile: null, isLoading: false, error: null });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  return state;
}

export function useRequireAuth() {
  const auth = useAuth();

  return {
    ...auth,
    isAuthenticated: !!auth.user,
  };
}

export function useRequireRole(allowedRoles: string[]) {
  const auth = useAuth();
  const hasRole = auth.profile?.role && allowedRoles.includes(auth.profile.role);

  return {
    ...auth,
    hasRole,
    isAuthorized: !!auth.user && hasRole,
  };
}

export function useIsCustomer() {
  return useRequireRole(["CUSTOMER"]);
}

export function useIsVendor() {
  return useRequireRole(["VENDOR"]);
}

export function useIsAdmin() {
  return useRequireRole(["ADMIN"]);
}
