import { getServerUser } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // If user is already logged in, redirect to home
  const user = await getServerUser();
  
  if (user) {
    redirect("/");
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-start justify-center bg-zinc-50/50">
      {children}
    </div>
  );
}
