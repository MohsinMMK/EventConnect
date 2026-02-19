"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Mail, ArrowLeft, CheckCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { resetPassword } from "@/app/(auth)/actions";
import { toast } from "sonner";

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [email, setEmail] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await resetPassword(email);

      if (result.success) {
        setIsSubmitted(true);
        toast.success("Password reset instructions sent");
      } else {
        toast.error(result.error || "Failed to send reset instructions");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="mx-auto max-w-md py-8">
        <Card>
          <CardContent className="pt-6 text-center">
            <CheckCircle className="mx-auto size-12 text-green-500 mb-4" />
            <CardTitle className="text-xl mb-2">Check your email</CardTitle>
            <CardDescription className="mb-6">
              We&apos;ve sent password reset instructions to <strong>{email}</strong>. 
              Please check your inbox and follow the link to reset your password.
            </CardDescription>
            <Link href={"/login" as any}>
              <Button variant="outline" className="w-full">
                <ArrowLeft className="mr-2 size-4" />
                Back to login
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Reset password</CardTitle>
          <CardDescription>
            Enter your email address and we&apos;ll send you instructions to reset your password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-zinc-500" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={isLoading}
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Sending instructions...
                </>
              ) : (
                "Send reset instructions"
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter>
          <Link href={"/login" as any} className="text-sm text-sky-600 hover:text-sky-700 flex items-center">
            <ArrowLeft className="mr-1 size-4" />
            Back to login
          </Link>
        </CardFooter>
      </Card>
    </div>
  );
}
