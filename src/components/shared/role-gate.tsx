"use client";

import { useRequireRole, useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface RoleGateProps {
  allowedRoles: string[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function RoleGate({ allowedRoles, children, fallback }: RoleGateProps) {
  const { isAuthorized, isLoading } = useRequireRole(allowedRoles);

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="size-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!isAuthorized) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex h-48 flex-col items-center justify-center gap-4">
        <p className="text-zinc-600">You don&apos;t have permission to view this content.</p>
        <Link href={"/" as any}>
          <Button>Go Home</Button>
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}

interface CustomerOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function CustomerOnly({ children, fallback }: CustomerOnlyProps) {
  return (
    <RoleGate allowedRoles={["CUSTOMER"]} fallback={fallback}>
      {children}
    </RoleGate>
  );
}

interface VendorOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function VendorOnly({ children, fallback }: VendorOnlyProps) {
  return (
    <RoleGate allowedRoles={["VENDOR"]} fallback={fallback}>
      {children}
    </RoleGate>
  );
}

interface AdminOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function AdminOnly({ children, fallback }: AdminOnlyProps) {
  return (
    <RoleGate allowedRoles={["ADMIN"]} fallback={fallback}>
      {children}
    </RoleGate>
  );
}

interface AuthenticatedOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function AuthenticatedOnly({ children, fallback }: AuthenticatedOnlyProps) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="size-8 animate-spin text-zinc-400" />
      </div>
    );
  }

  if (!user) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex h-48 flex-col items-center justify-center gap-4">
        <p className="text-zinc-600">Please sign in to view this content.</p>
        <div className="flex gap-2">
          <Link href={"/login" as any}>
            <Button>Sign In</Button>
          </Link>
          <Link href={"/signup" as any}>
            <Button variant="outline">Sign Up</Button>
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
