"use client";

import { useState } from "react";
import { Loader2, Smartphone, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { sendPhoneOTP, verifyPhoneOTP } from "@/app/(auth)/actions";
import { toast } from "sonner";

interface PhoneVerificationProps {
  phone?: string;
  onVerified?: () => void;
}

export function PhoneVerification({ phone: initialPhone = "", onVerified }: PhoneVerificationProps) {
  const [step, setStep] = useState<"input" | "verify" | "success">("input");
  const [phone, setPhone] = useState(initialPhone);
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const handleSendOTP = async () => {
    if (!phone || phone.length < 10) {
      toast.error("Please enter a valid phone number");
      return;
    }

    setIsLoading(true);
    try {
      const result = await sendPhoneOTP(phone);
      
      if (result.success) {
        toast.success("OTP sent to your phone");
        setStep("verify");
        setCountdown(60);
        startCountdown();
      } else {
        toast.error(result.error || "Failed to send OTP");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const startCountdown = () => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length < 4) {
      toast.error("Please enter a valid OTP");
      return;
    }

    setIsLoading(true);
    try {
      const result = await verifyPhoneOTP(phone, otp);
      
      if (result.success) {
        toast.success("Phone number verified successfully");
        setStep("success");
        onVerified?.();
      } else {
        toast.error(result.error || "Invalid OTP");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOTP = () => {
    if (countdown > 0) return;
    handleSendOTP();
  };

  if (step === "success") {
    return (
      <Card>
        <CardContent className="pt-6 text-center">
          <CheckCircle className="mx-auto size-12 text-green-500 mb-4" />
          <CardTitle className="text-xl mb-2">Phone Verified!</CardTitle>
          <CardDescription>
            Your phone number has been verified successfully.
          </CardDescription>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Smartphone className="size-5" />
          Phone Verification
        </CardTitle>
        <CardDescription>
          {step === "input"
            ? "Enter your phone number to receive a verification code"
            : "Enter the 6-digit code sent to your phone"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === "input" ? (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Phone Number</label>
              <Input
                type="tel"
                placeholder="+1 (555) 123-4567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isLoading}
              />
            </div>
            <Button
              onClick={handleSendOTP}
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send Verification Code"
              )}
            </Button>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Verification Code</label>
              <Input
                type="text"
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                maxLength={6}
                disabled={isLoading}
              />
            </div>
            <Button
              onClick={handleVerifyOTP}
              disabled={isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Verify Code"
              )}
            </Button>
            <div className="text-center">
              <button
                onClick={handleResendOTP}
                disabled={countdown > 0}
                className="text-sm text-sky-600 hover:text-sky-700 disabled:text-zinc-400"
              >
                {countdown > 0 ? `Resend code in ${countdown}s` : "Resend code"}
              </button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
