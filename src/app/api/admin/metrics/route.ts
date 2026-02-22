import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import { getRevenueMetrics } from "@/services/admin-metrics";

export async function GET() {
  try {
    await requireAdmin();
    
    const metrics = await getRevenueMetrics();
    
    return NextResponse.json(metrics);
  } catch (error) {
    console.error("Failed to fetch admin metrics:", error);
    return NextResponse.json(
      { error: "Unauthorized or internal error" },
      { status: 401 }
    );
  }
}
