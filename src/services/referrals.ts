"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type UserRole = Database["public"]["Enums"]["user_role"];

export interface ReferralCode {
  id: string;
  code: string;
  referrerRewardAmount: number;
  refereeRewardAmount: number;
  totalUses: number;
  maxUses: number | null;
  expiresAt: string | null;
  isActive: boolean;
}

export interface ReferralConversion {
  id: string;
  refereeName: string;
  convertedAt: string;
  conversionType: string;
  rewardStatus: string;
  rewardAmount: number;
}

export interface ReferralStats {
  totalReferrals: number;
  totalRewardsEarned: number;
  pendingRewards: number;
  conversionRate: number;
}

// Generate a unique referral code for a user
export async function getOrCreateReferralCode(
  role: UserRole
): Promise<{ code: string; url: string } | null> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  // Check if user already has a code
  const { data: existingCode } = await supabase
    .from("referral_codes")
    .select("code")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (existingCode) {
    return {
      code: existingCode.code,
      url: generateReferralUrl(existingCode.code),
    };
  }

  // Generate new code
  const code = generateReferralCode(user.id);
  
  // Set reward amounts based on role
  const referrerReward = role === "VENDOR" ? 50 : 25;
  const refereeReward = role === "VENDOR" ? 50 : 25;

  const { error } = await supabase.from("referral_codes").insert({
    code,
    user_id: user.id,
    user_role: role,
    referrer_reward_amount: referrerReward,
    referee_reward_amount: refereeReward,
    max_uses: role === "VENDOR" ? 50 : 10,
  });

  if (error) {
    console.error("Error creating referral code:", error);
    return null;
  }

  return {
    code,
    url: generateReferralUrl(code),
  };
}

// Validate a referral code
export async function validateReferralCode(
  code: string
): Promise<{
  valid: boolean;
  referrerReward?: number;
  refereeReward?: number;
  error?: string;
}> {
  const supabase = await createSupabaseServerClient();

  const { data: referralCode, error } = await supabase
    .from("referral_codes")
    .select("referrer_reward_amount, referee_reward_amount, total_uses, max_uses, expires_at, is_active")
    .eq("code", code.toUpperCase())
    .single();

  if (error || !referralCode) {
    return { valid: false, error: "Invalid referral code" };
  }

  if (!referralCode.is_active) {
    return { valid: false, error: "This referral code is no longer active" };
  }

  if (referralCode.expires_at && new Date(referralCode.expires_at) < new Date()) {
    return { valid: false, error: "This referral code has expired" };
  }

  if (referralCode.max_uses && referralCode.total_uses >= referralCode.max_uses) {
    return { valid: false, error: "This referral code has reached its usage limit" };
  }

  return {
    valid: true,
    referrerReward: Number(referralCode.referrer_reward_amount),
    refereeReward: Number(referralCode.referee_reward_amount),
  };
}

// Apply a referral code during signup
export async function applyReferralCode(
  code: string,
  newUserId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createSupabaseServerClient();

  // Get referral code details
  const { data: referralCode, error: codeError } = await supabase
    .from("referral_codes")
    .select("id, user_id, referrer_reward_amount, referee_reward_amount, total_uses, max_uses")
    .eq("code", code.toUpperCase())
    .single();

  if (codeError || !referralCode) {
    return { success: false, error: "Invalid referral code" };
  }

  // Check if user was already referred
  const { data: existingConversion } = await supabase
    .from("referral_conversions")
    .select("id")
    .eq("referee_id", newUserId)
    .maybeSingle();

  if (existingConversion) {
    return { success: false, error: "You have already used a referral code" };
  }

  // Record the conversion
  const { error: conversionError } = await supabase.from("referral_conversions").insert({
    referral_code_id: referralCode.id,
    referrer_id: referralCode.user_id,
    referee_id: newUserId,
    conversion_type: "SIGNUP",
    reward_status: "PENDING",
    reward_amount: referralCode.referee_reward_amount,
  });

  if (conversionError) {
    return { success: false, error: conversionError.message };
  }

  // Increment usage count
  await supabase
    .from("referral_codes")
    .update({ total_uses: referralCode.total_uses + 1 })
    .eq("id", referralCode.id);

  return { success: true };
}

// Track first booking conversion
export async function trackFirstBookingConversion(
  userId: string
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  // Find pending referral conversion
  const { data: conversion } = await supabase
    .from("referral_conversions")
    .select("id, referrer_id")
    .eq("referee_id", userId)
    .eq("conversion_type", "SIGNUP")
    .eq("reward_status", "PENDING")
    .maybeSingle();

  if (!conversion) {
    return;
  }

  // Update conversion type and reward
  await supabase
    .from("referral_conversions")
    .update({
      conversion_type: "FIRST_BOOKING",
      reward_status: "PAID",
      paid_at: new Date().toISOString(),
    })
    .eq("id", conversion.id);

  // TODO: Apply credits to both referrer and referee
  // This would integrate with a credits/wallet system
}

// Get user's referral stats
export async function getReferralStats(): Promise<ReferralStats | null> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  // Get referral code
  const { data: referralCode } = await supabase
    .from("referral_codes")
    .select("id, total_uses")
    .eq("user_id", user.id)
    .single();

  if (!referralCode) {
    return {
      totalReferrals: 0,
      totalRewardsEarned: 0,
      pendingRewards: 0,
      conversionRate: 0,
    };
  }

  // Get conversions
  const { data: conversions } = await supabase
    .from("referral_conversions")
    .select("reward_status, reward_amount")
    .eq("referrer_id", user.id);

  const totalReferrals = conversions?.length || 0;
  const totalRewardsEarned = conversions
    ?.filter(c => c.reward_status === "PAID")
    .reduce((sum, c) => sum + Number(c.reward_amount), 0) || 0;
  const pendingRewards = conversions
    ?.filter(c => c.reward_status === "PENDING")
    .reduce((sum, c) => sum + Number(c.reward_amount), 0) || 0;

  // Calculate conversion rate (bookings / signups)
  const bookings = conversions?.filter(c => c.reward_status === "PAID").length || 0;
  const conversionRate = totalReferrals > 0 ? (bookings / totalReferrals) * 100 : 0;

  return {
    totalReferrals,
    totalRewardsEarned,
    pendingRewards,
    conversionRate,
  };
}

// Get referral history
export async function getReferralHistory(): Promise<ReferralConversion[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  const { data: conversions, error } = await supabase
    .from("referral_conversions")
    .select(`
      id,
      converted_at,
      conversion_type,
      reward_status,
      reward_amount,
      referee:referee_id(full_name)
    `)
    .eq("referrer_id", user.id)
    .order("converted_at", { ascending: false });

  if (error || !conversions) {
    return [];
  }

  return conversions.map(c => ({
    id: c.id,
    refereeName: (c.referee as unknown as { full_name: string })?.full_name || "Anonymous",
    convertedAt: c.converted_at,
    conversionType: c.conversion_type,
    rewardStatus: c.reward_status,
    rewardAmount: Number(c.reward_amount),
  }));
}

// Helper function to generate unique referral code
function generateReferralCode(userId: string): string {
  // Use first 6 chars of userId + random suffix
  const prefix = userId.replace(/-/g, "").substring(0, 6).toUpperCase();
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}${suffix}`;
}

// Helper function to generate referral URL
function generateReferralUrl(code: string): string {
  // Use environment variable for base URL
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://eventconnect.com";
  return `${baseUrl}/signup?ref=${code}`;
}
