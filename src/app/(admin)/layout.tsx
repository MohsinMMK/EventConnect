import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // This will throw if not an admin
  try {
    await requireAdmin();
  } catch (error) {
    redirect("/unauthorized");
  }

  return (
    <div className="space-y-6">
      {children}
    </div>
  );
}
