import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-md py-8">
      <Card>
        <CardContent className="pt-6 text-center">
          <ShieldAlert className="mx-auto size-12 text-red-500 mb-4" />
          <CardTitle className="text-xl mb-2">Access Denied</CardTitle>
          <CardDescription className="mb-6">
            You don&apos;t have permission to access this page. Please contact support if you believe this is an error.
          </CardDescription>
          <div className="flex flex-col gap-2">
            <Link href={"/" as any}>
              <Button className="w-full">
                Go to Home
              </Button>
            </Link>
            <Link href={"/login" as any}>
              <Button variant="outline" className="w-full">
                Sign in with different account
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
