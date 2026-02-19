"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export interface Experiment {
  id: string;
  name: string;
  description: string | null;
  variants: ExperimentVariant[];
  targetSegment: Record<string, unknown>;
  status: "DRAFT" | "RUNNING" | "PAUSED" | "COMPLETED";
  primaryMetric: string;
  secondaryMetrics: string[];
}

export interface ExperimentVariant {
  id: string;
  name: string;
  weight: number;
  config: Record<string, unknown>;
}

export interface ExperimentAssignment {
  experimentId: string;
  variantId: string;
  assignedAt: string;
}

export interface ExperimentEvent {
  experimentId: string;
  variantId: string;
  eventType: string;
  eventData: Record<string, unknown>;
}

// Get active experiments for a user
export async function getActiveExperiments(): Promise<Experiment[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("experiments")
    .select("*")
    .eq("status", "RUNNING");

  if (error || !data) {
    return [];
  }

  return data.map(e => ({
    id: e.id,
    name: e.name,
    description: e.description,
    variants: e.variants as ExperimentVariant[],
    targetSegment: e.target_segment as Record<string, unknown>,
    status: e.status as Experiment["status"],
    primaryMetric: e.primary_metric,
    secondaryMetrics: e.secondary_metrics as string[],
  }));
}

// Get user's experiment assignments
export async function getUserExperimentAssignments(): Promise<ExperimentAssignment[]> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from("user_experiment_assignments")
    .select("experiment_id, variant_id, assigned_at")
    .eq("user_id", user.id);

  if (error || !data) {
    return [];
  }

  return data.map(a => ({
    experimentId: a.experiment_id,
    variantId: a.variant_id,
    assignedAt: a.assigned_at,
  }));
}

// Get or assign variant for an experiment
export async function getExperimentVariant(
  experimentName: string
): Promise<string | null> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();
  
  // Get experiment
  const { data: experiment, error: expError } = await supabase
    .from("experiments")
    .select("id, variants, status")
    .eq("name", experimentName)
    .single();

  if (expError || !experiment || experiment.status !== "RUNNING") {
    return null;
  }

  const variants = experiment.variants as ExperimentVariant[];
  const controlVariant = variants.find(v => v.id === "control") || variants[0];

  // If user is logged in, check for existing assignment
  if (user) {
    const { data: existing } = await supabase
      .from("user_experiment_assignments")
      .select("variant_id")
      .eq("user_id", user.id)
      .eq("experiment_id", experiment.id)
      .single();

    if (existing) {
      return existing.variant_id;
    }

    // Assign new variant
    const assignedVariant = assignVariant(variants);
    
    await supabase.from("user_experiment_assignments").insert({
      user_id: user.id,
      experiment_id: experiment.id,
      variant_id: assignedVariant.id,
    });

    return assignedVariant.id;
  }

  // For anonymous users, use cookie-based assignment
  const cookieStore = await cookies();
  const cookieKey = `exp_${experimentName}`;
  const existingVariant = cookieStore.get(cookieKey)?.value;

  if (existingVariant && variants.some(v => v.id === existingVariant)) {
    return existingVariant;
  }

  // Assign and store in cookie
  const assignedVariant = assignVariant(variants);
  cookieStore.set(cookieKey, assignedVariant.id, {
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });

  return assignedVariant.id;
}

// Track experiment event
export async function trackExperimentEvent(
  experimentName: string,
  eventType: string,
  eventData: Record<string, unknown> = {}
): Promise<void> {
  const supabase = await createSupabaseServerClient();

  const { data: { user } } = await supabase.auth.getUser();

  // Get experiment
  const { data: experiment } = await supabase
    .from("experiments")
    .select("id, status")
    .eq("name", experimentName)
    .single();

  if (!experiment || experiment.status !== "RUNNING") {
    return;
  }

  // Get variant
  let variantId: string | null = null;
  
  if (user) {
    const { data: assignment } = await supabase
      .from("user_experiment_assignments")
      .select("variant_id")
      .eq("user_id", user.id)
      .eq("experiment_id", experiment.id)
      .single();
    
    variantId = assignment?.variant_id || null;
  } else {
    const cookieStore = await cookies();
    variantId = cookieStore.get(`exp_${experimentName}`)?.value || null;
  }

  if (!variantId) {
    return;
  }

  // Track event
  await supabase.from("experiment_events").insert({
    experiment_id: experiment.id,
    user_id: user?.id,
    variant_id: variantId,
    event_type: eventType,
    event_data: eventData,
  });
}

// Check if feature flag is enabled for user
export async function isFeatureEnabled(
  featureName: string,
  defaultValue: boolean = false
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();

  // Look for a feature flag experiment
  const { data: experiment } = await supabase
    .from("experiments")
    .select("id, variants, status")
    .eq("name", `feature_${featureName}`)
    .single();

  if (!experiment) {
    return defaultValue;
  }

  // If experiment is not running, return default
  if (experiment.status !== "RUNNING") {
    return experiment.status === "COMPLETED" 
      ? checkWinningVariant(experiment.variants as ExperimentVariant[])
      : defaultValue;
  }

  // Get assigned variant
  const variant = await getExperimentVariant(`feature_${featureName}`);
  
  if (!variant) {
    return defaultValue;
  }

  return variant === "enabled" || variant === "treatment";
}

// Get experiment results (admin only)
export async function getExperimentResults(
  experimentId: string
): Promise<{
  variantStats: Array<{
    variantId: string;
    participants: number;
    conversions: number;
    conversionRate: number;
  }>;
  events: Array<{
    eventType: string;
    variantId: string;
    count: number;
  }>;
} | null> {
  const supabase = await createSupabaseServerClient();

  // Get participant counts
  const { data: assignments } = await supabase
    .from("user_experiment_assignments")
    .select("variant_id")
    .eq("experiment_id", experimentId);

  // Get events
  const { data: events } = await supabase
    .from("experiment_events")
    .select("event_type, variant_id")
    .eq("experiment_id", experimentId);

  if (!assignments || !events) {
    return null;
  }

  // Calculate stats per variant
  const participantCounts = new Map<string, number>();
  for (const a of assignments) {
    participantCounts.set(a.variant_id, (participantCounts.get(a.variant_id) || 0) + 1);
  }

  const conversionCounts = new Map<string, number>();
  const eventCounts = new Map<string, Map<string, number>>();

  for (const e of events) {
    // Count conversions (primary metric events)
    if (e.event_type === "conversion" || e.event_type === "booking_completed") {
      conversionCounts.set(e.variant_id, (conversionCounts.get(e.variant_id) || 0) + 1);
    }

    // Count all events by type
    const variantEvents = eventCounts.get(e.event_type) || new Map<string, number>();
    variantEvents.set(e.variant_id, (variantEvents.get(e.variant_id) || 0) + 1);
    eventCounts.set(e.event_type, variantEvents);
  }

  const variants = Array.from(participantCounts.keys());
  
  const variantStats = variants.map(variantId => {
    const participants = participantCounts.get(variantId) || 0;
    const conversions = conversionCounts.get(variantId) || 0;
    
    return {
      variantId,
      participants,
      conversions,
      conversionRate: participants > 0 ? (conversions / participants) * 100 : 0,
    };
  });

  const eventStats: Array<{ eventType: string; variantId: string; count: number }> = [];
  for (const [eventType, variantMap] of eventCounts) {
    for (const [variantId, count] of variantMap) {
      eventStats.push({ eventType, variantId, count });
    }
  }

  return {
    variantStats,
    events: eventStats,
  };
}

// Helper function to assign variant based on weights
function assignVariant(variants: ExperimentVariant[]): ExperimentVariant {
  const totalWeight = variants.reduce((sum, v) => sum + v.weight, 0);
  const random = Math.random() * totalWeight;
  
  let cumulativeWeight = 0;
  for (const variant of variants) {
    cumulativeWeight += variant.weight;
    if (random <= cumulativeWeight) {
      return variant;
    }
  }
  
  return variants[variants.length - 1];
}

// Helper to check if treatment variant won
function checkWinningVariant(variants: ExperimentVariant[]): boolean {
  // This would typically check experiment results to determine the winner
  // For now, default to control
  return false;
}

// Predefined experiment configurations
export const EXPERIMENT_CONFIGS: Record<string, {
  name: string;
  description: string;
  variants: ExperimentVariant[];
  primaryMetric: string;
}> = {
  "cta_button_text": {
    name: "CTA Button Text",
    description: "Test different call-to-action button text on vendor cards",
    variants: [
      { id: "control", name: "Book Now", weight: 0.5, config: { text: "Book Now" } },
      { id: "treatment", name: "Request Quote", weight: 0.5, config: { text: "Request Quote" } },
    ],
    primaryMetric: "click_through_rate",
  },
  "vendor_card_layout": {
    name: "Vendor Card Layout",
    description: "Test compact vs expanded vendor card layouts",
    variants: [
      { id: "control", name: "Compact", weight: 0.5, config: { layout: "compact" } },
      { id: "treatment", name: "Expanded", weight: 0.5, config: { layout: "expanded" } },
    ],
    primaryMetric: "engagement_time",
  },
  "pricing_display": {
    name: "Pricing Display Format",
    description: "Test showing price range vs starting price",
    variants: [
      { id: "control", name: "Range", weight: 0.5, config: { format: "range" } },
      { id: "treatment", name: "Starting At", weight: 0.5, config: { format: "starting_at" } },
    ],
    primaryMetric: "booking_conversion",
  },
  "notification_timing": {
    name: "Push Notification Timing",
    description: "Test immediate vs batched notification delivery",
    variants: [
      { id: "control", name: "Immediate", weight: 0.5, config: { delay: 0 } },
      { id: "treatment", name: "Batched", weight: 0.5, config: { delay: 300 } },
    ],
    primaryMetric: "notification_engagement",
  },
};
