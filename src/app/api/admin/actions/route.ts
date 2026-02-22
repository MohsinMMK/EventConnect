import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import { getAdminActions } from "@/services/admin-audit";
import type { AdminActionFilter, PaginationOptions } from "@/services/admin-audit-types";

export async function GET(request: Request) {
  try {
    await requireAdmin();

    const { searchParams } = new URL(request.url);
    
    const filters: AdminActionFilter = {
      actionType: searchParams.get("actionType") as any,
      adminId: searchParams.get("adminId") || undefined,
      targetEntityType: searchParams.get("targetEntityType") as any,
      targetEntityId: searchParams.get("targetEntityId") || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
    };

    const page = parseInt(searchParams.get("page") || "1");
    const pageSize = parseInt(searchParams.get("pageSize") || "20");

    const pagination: PaginationOptions = { page, pageSize };
    const result = await getAdminActions(filters, pagination);

    return NextResponse.json(result);
  } catch (error) {
    console.error("Failed to fetch admin actions:", error);
    return NextResponse.json(
      { error: "Unauthorized or internal error" },
      { status: 401 }
    );
  }
}
