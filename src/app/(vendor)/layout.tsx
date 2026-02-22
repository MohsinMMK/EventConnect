import { redirect } from "next/navigation";
import { getServerUserWithRole, requireVendor } from "@/lib/supabase/server";

export default async function VendorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // This will throw if not a vendor
  let user;
  try {
    user = await requireVendor();
  } catch (error) {
    redirect("/unauthorized");
  }

  // Check if vendor has completed onboarding — redirect to onboarding if incomplete
  const { profile } = user;
  if (!profile?.onboarding_completed && !profile?.onboarding_skipped) {
    redirect("/vendor/onboarding");
  }

  return (
    <div className="space-y-6">
      {children}
    </div>
  );
}
