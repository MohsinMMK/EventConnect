"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface AuthResult {
  success: boolean;
  error?: string;
  message?: string;
  role?: string;
  onboardingCompleted?: boolean;
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase.auth.signInWithPassword({ 
    email, 
    password 
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  if (!data.user) {
    return {
      success: false,
      error: "Login failed. Please try again.",
    };
  }

  // Fetch user role for redirect
  const { data: userData } = await supabase
    .from("users")
    .select("role, onboarding_completed")
    .eq("id", data.user.id)
    .single();

  revalidatePath("/", "layout");

  return {
    success: true,
    message: "Signed in successfully",
    role: userData?.role,
    onboardingCompleted: userData?.onboarding_completed ?? true,
  };
}

export async function signUp(
  email: string, 
  password: string, 
  fullName: string,
  phone: string,
  role: "CUSTOMER" | "VENDOR"
): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone,
        role,
      },
    },
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  if (!data.user) {
    return {
      success: false,
      error: "Signup failed. Please try again.",
    };
  }

  // Create user profile in public.users table
  const { error: profileError } = await supabase.from("users").insert({
    id: data.user.id,
    email,
    phone,
    full_name: fullName,
    role,
    onboarding_completed: role === "CUSTOMER", // Customers complete onboarding via phone verification, vendors need full onboarding
  });

  if (profileError) {
    // Note: auth.admin.deleteUser requires service role key, skipping cleanup
    // Supabase will handle orphaned auth users
    return {
      success: false,
      error: "Failed to create user profile. Please try again.",
    };
  }

  // For vendors, create initial vendor profile
  if (role === "VENDOR") {
    const { error: vendorError } = await supabase.from("vendor_profiles").insert({
      user_id: data.user.id,
      business_name: "", // To be filled during onboarding
      business_type: "OTHER",
      service_areas: [],
      pricing: {},
      is_verified: false,
      is_suspended: false,
    });

    if (vendorError) {
      console.error("Failed to create vendor profile:", vendorError);
    }
  }

  revalidatePath("/", "layout");

  return {
    success: true,
    message: "Account created successfully. Please check your email to verify your account.",
  };
}

export async function signOut(): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase.auth.signOut();

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  revalidatePath("/", "layout");
  redirect("/login");
}

export async function resetPassword(email: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  return {
    success: true,
    message: "Password reset instructions sent to your email.",
  };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase.auth.updateUser({
    password,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  return {
    success: true,
    message: "Password updated successfully.",
  };
}

export async function resendVerificationEmail(email: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  return {
    success: true,
    message: "Verification email resent. Please check your inbox.",
  };
}

// Phone verification using Supabase Auth
export async function sendPhoneOTP(phone: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { error } = await supabase.auth.signInWithOtp({
    phone,
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  return {
    success: true,
    message: "OTP sent to your phone.",
  };
}

export async function verifyPhoneOTP(phone: string, token: string): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });

  if (error) {
    return {
      success: false,
      error: error.message,
    };
  }

  if (data.user) {
    // Mark phone as verified in user profile
    await supabase
      .from("users")
      .update({ phone_verified: true })
      .eq("id", data.user.id);
  }

  return {
    success: true,
    message: "Phone number verified successfully.",
  };
}

// Get current session info
export async function getSession() {
  const supabase = await createSupabaseServerClient();
  const { data: { session }, error } = await supabase.auth.getSession();
  
  if (error || !session) {
    return null;
  }
  
  return session;
}

// Get current user with role
export async function getCurrentUser() {
  const supabase = await createSupabaseServerClient();
  
  const { data: { user }, error } = await supabase.auth.getUser();
  
  if (error || !user) {
    return null;
  }
  
  const { data: userData } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single();
    
  return {
    ...user,
    profile: userData,
  };
}

// Role checking helpers for Server Actions
export async function checkUserRole(userId: string, allowedRoles: string[]) {
  const supabase = await createSupabaseServerClient();
  
  const { data, error } = await supabase
    .from("users")
    .select("role")
    .eq("id", userId)
    .single();
    
  if (error || !data) {
    return false;
  }
  
  return allowedRoles.includes(data.role);
}
