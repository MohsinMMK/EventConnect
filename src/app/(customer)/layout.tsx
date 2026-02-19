import { redirect } from "next/navigation";
import { getServerUserWithRole, requireCustomer } from "@/lib/supabase/server";

export default async function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // This will throw if not a customer
  try {
    await requireCustomer();
  } catch (error) {
    redirect("/unauthorized");
  }

  return (
    <div className="space-y-6">
      {children}
    </div>
  );
}
