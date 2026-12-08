"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, FileText, Shield, Store, Upload, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { updateVendorOnboarding, uploadKYCFile } from "@/app/vendor/onboarding/actions";
import { SLAContent } from "@/features/auth/sla-content";
import { getConnectOnboardingStatus, initiateConnectOnboarding } from "@/app/(vendor)/actions/stripe-connect";
import { initiateRazorpayOnboarding } from "@/app/(vendor)/actions/razorpay-onboard";
import { getCurrentUser } from "@/app/(auth)/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, Landmark } from "lucide-react";

const steps = [
  { id: "profile", label: "Business Profile", icon: Store },
  { id: "kyc", label: "Verification Documents", icon: Shield },
  { id: "sla", label: "Service Agreement", icon: FileText },
  { id: "payouts", label: "Payout Setup", icon: Landmark },
];

export default function VendorOnboardingPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl py-8">Loading onboarding...</div>}>
      <VendorOnboardingForm />
    </Suspense>
  );
}

function VendorOnboardingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnedFromStripe = searchParams.get("connected") === "true";
  const [currentStep, setCurrentStep] = useState(() => returnedFromStripe ? 3 : 0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    // Profile
    businessName: "",
    businessType: "OTHER",
    description: "",
    serviceAreas: "",
    pricingMin: "",
    pricingMax: "",
    totalMonthlySlots: "10",
    // KYC
    governmentId: null as File | null,
    businessRegistration: null as File | null,
    // SLA
    slaAccepted: false,
    // Payouts
    payoutGateway: (returnedFromStripe ? "stripe" : "razorpay") as "razorpay" | "stripe",
    stripeConnected: false,
    stripeAccountId: "",
    razorpayConnected: false,
    razorpayAccountId: "",
  });
  const [checkingStripe, setCheckingStripe] = useState(returnedFromStripe);
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    getCurrentUser().then((user) => {
      if (user?.email) {
        setUserEmail(user.email);
      }
    });
  }, []);

  const handleFileChange = (field: "governmentId" | "businessRegistration", file: File | null) => {
    if (file && file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB");
      return;
    }
    setFormData({ ...formData, [field]: file });
  };

  const handleConnectRazorpay = async () => {
    setCheckingStripe(true);
    try {
      const result = await initiateRazorpayOnboarding({
        businessName: formData.businessName || "My Business",
        businessType: "individual",
      });

      if (result.success) {
        setFormData(prev => ({
          ...prev,
          razorpayConnected: true,
          razorpayAccountId: result.accountId || "",
        }));
        toast.success("Razorpay account linked successfully!");
      } else {
        toast.error(result.error || "Failed to link Razorpay account");
      }
    } catch {
      toast.error("Failed to connect Razorpay");
    } finally {
      setCheckingStripe(false);
    }
  };

  const handleConnectStripe = async () => {
    setCheckingStripe(true);
    try {
      const result = await initiateConnectOnboarding({
        // userId is ignored by our updated action
        email: userEmail,
        businessName: formData.businessName || "My Business",
        businessType: "individual",
        refreshUrl: window.location.href,
        returnUrl: `${window.location.origin}/vendor/onboarding?step=3&connected=true`,
      });

      if (result.success && result.onboardingUrl) {
        window.location.href = result.onboardingUrl;
      } else if (result.success && result.isOnboardingComplete) {
        setFormData(prev => ({ ...prev, stripeConnected: true, stripeAccountId: result.accountId || "" }));
        toast.success("Stripe account already connected!");
      } else {
         toast.error(result.error || "Failed to initiate Stripe connection");
      }
    } catch (error) {
      toast.error("Failed to connect to Stripe");
    } finally {
      setCheckingStripe(false);
    }
  };

  useEffect(() => {
    if (!returnedFromStripe) return;
    let active = true;

    // A return URL only selects the step; Stripe's server status confirms payouts.
    void getConnectOnboardingStatus()
      .then((result) => {
        if (!active) return;
        if (result.success && result.isOnboardingComplete) {
          setFormData(prev => ({
            ...prev,
            stripeConnected: true,
            stripeAccountId: result.accountId || "",
          }));
          toast.success("Stripe connection verified!");
        } else if (!result.success) {
          toast.error(result.error || "Failed to verify Stripe connection");
        } else {
          toast.info("Stripe setup is incomplete. Continue onboarding to enable payouts.");
        }
      })
      .catch(() => {
        if (active) toast.error("Failed to verify Stripe connection");
      })
      .finally(() => {
        if (active) setCheckingStripe(false);
      });

    return () => { active = false; };
  }, [returnedFromStripe]);

  const handleSubmit = async () => {
    setIsSubmitting(true);

    try {
      // Upload KYC files before completing onboarding
      if (formData.governmentId) {
        const kycResult = await uploadKYCFile(formData.governmentId, "government_id");
        if (!kycResult.success) {
          toast.error(kycResult.error || "Failed to upload government ID");
          setIsSubmitting(false);
          return;
        }
      }
      if (formData.businessRegistration) {
        const kycResult = await uploadKYCFile(formData.businessRegistration, "business_registration");
        if (!kycResult.success) {
          toast.error(kycResult.error || "Failed to upload business registration");
          setIsSubmitting(false);
          return;
        }
      }

      const result = await updateVendorOnboarding({
        businessName: formData.businessName,
        businessType: formData.businessType,
        description: formData.description,
        serviceAreas: formData.serviceAreas.split(",").map(s => s.trim()).filter(Boolean),
        pricingMin: Number(formData.pricingMin),
        pricingMax: Number(formData.pricingMax),
        totalMonthlySlots: Number(formData.totalMonthlySlots),
        slaAccepted: formData.slaAccepted,
      });

      if (result.success) {
        toast.success("Onboarding completed successfully!");
        router.push("/vendor/dashboard");
        router.refresh();
      } else {
        toast.error(result.error || "Failed to complete onboarding");
      }
    } catch (error) {
      toast.error("An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isStepComplete = (step: number) => {
    switch (step) {
      case 0:
        return (
          formData.businessName.trim() !== "" &&
          formData.serviceAreas.trim() !== "" &&
          formData.pricingMin !== "" &&
          formData.pricingMax !== "" &&
          Number(formData.pricingMax) >= Number(formData.pricingMin)
        );
      case 1:
        return formData.governmentId !== null;
      case 2:
        return formData.slaAccepted;
      case 3:
        return formData.stripeConnected || formData.razorpayConnected;
      default:
        return false;
    }
  };

  const canProceed = isStepComplete(currentStep);
  const canSubmit = steps.every((_, i) => isStepComplete(i));

  return (
    <div className="mx-auto max-w-3xl py-8">
      <Card>
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">Complete Your Vendor Profile</CardTitle>
          <CardDescription>
            Please complete all steps to start receiving booking requests
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Progress Steps */}
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isComplete = isStepComplete(index);
              const isCurrent = index === currentStep;

              return (
                <button
                  key={step.id}
                  onClick={() => setCurrentStep(index)}
                  className={`flex flex-col items-center gap-2 transition ${
                    isCurrent ? "opacity-100" : "opacity-60 hover:opacity-80"
                  }`}
                >
                  <div
                    className={`flex size-10 items-center justify-center rounded-full border-2 ${
                      isComplete
                        ? "border-green-500 bg-green-50 text-green-600"
                        : isCurrent
                        ? "border-sky-500 bg-sky-50 text-sky-600"
                        : "border-zinc-300 bg-zinc-50 text-zinc-500"
                    }`}
                  >
                    {isComplete ? <Check className="size-5" /> : <Icon className="size-5" />}
                  </div>
                  <span className="text-xs font-medium hidden sm:block">{step.label}</span>
                </button>
              );
            })}
          </div>

          {/* Step Content */}
          <div className="rounded-lg border border-zinc-200 p-6">
            {currentStep === 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Business Information</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium">Business Name *</label>
                    <Input
                      placeholder="Your business name"
                      value={formData.businessName}
                      onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Business Type *</label>
                    <select
                      className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                      value={formData.businessType}
                      onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                    >
                      <option value="VENUE">Venue</option>
                      <option value="CATERING">Catering</option>
                      <option value="DECOR">Decor</option>
                      <option value="PHOTOGRAPHY">Photography</option>
                      <option value="DJ">DJ</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Service Areas *</label>
                    <Input
                      placeholder="City names, comma separated"
                      value={formData.serviceAreas}
                      onChange={(e) => setFormData({ ...formData, serviceAreas: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-sm font-medium">Description</label>
                    <textarea
                      className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm min-h-[100px]"
                      placeholder="Describe your services..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Minimum Price (₹) *</label>
                    <Input
                      type="number"
                      placeholder="10000"
                      value={formData.pricingMin}
                      onChange={(e) => setFormData({ ...formData, pricingMin: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Maximum Price (₹) *</label>
                    <Input
                      type="number"
                      placeholder="500000"
                      value={formData.pricingMax}
                      onChange={(e) => setFormData({ ...formData, pricingMax: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Monthly Booking Slots</label>
                    <Input
                      type="number"
                      placeholder="10"
                      value={formData.totalMonthlySlots}
                      onChange={(e) => setFormData({ ...formData, totalMonthlySlots: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            )}

            {currentStep === 1 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold">Upload Verification Documents</h3>
                
                <div className="space-y-4">
                  <div className="rounded-lg border border-zinc-200 p-4">
                    <label className="block text-sm font-medium mb-2">
                      Government ID (Aadhar/PAN/Passport) *
                    </label>
                    <div className="flex items-center gap-4">
                      <label className="flex-1 cursor-pointer">
                        <div className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-zinc-300 p-4 hover:border-sky-500 hover:bg-sky-50 transition">
                          <Upload className="size-5 text-zinc-500" />
                          <span className="text-sm text-zinc-600">
                            {formData.governmentId?.name || "Click to upload"}
                          </span>
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => handleFileChange("governmentId", e.target.files?.[0] || null)}
                        />
                      </label>
                      {formData.governmentId && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleFileChange("governmentId", null)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 mt-2">Max 5MB. PDF, JPG, PNG accepted.</p>
                  </div>

                  <div className="rounded-lg border border-zinc-200 p-4">
                    <label className="block text-sm font-medium mb-2">
                      Business Registration (Optional)
                    </label>
                    <div className="flex items-center gap-4">
                      <label className="flex-1 cursor-pointer">
                        <div className="flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-zinc-300 p-4 hover:border-sky-500 hover:bg-sky-50 transition">
                          <Upload className="size-5 text-zinc-500" />
                          <span className="text-sm text-zinc-600">
                            {formData.businessRegistration?.name || "Click to upload"}
                          </span>
                        </div>
                        <input
                          type="file"
                          className="hidden"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => handleFileChange("businessRegistration", e.target.files?.[0] || null)}
                        />
                      </label>
                      {formData.businessRegistration && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleFileChange("businessRegistration", null)}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                    <p className="text-xs text-zinc-500 mt-2">GST certificate, Registration certificate, etc.</p>
                  </div>
                </div>
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Service Level Agreement</h3>
                <div className="max-h-[400px] overflow-y-auto rounded-lg border border-zinc-200 p-4 text-sm">
                  <SLAContent />
                </div>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1 size-4"
                    checked={formData.slaAccepted}
                    onChange={(e) => setFormData({ ...formData, slaAccepted: e.target.checked })}
                  />
                  <span className="text-sm">
                    I have read and agree to the Service Level Agreement. I understand that violations
                    may result in penalties including account suspension.
                  </span>
                </label>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold">Setup Payouts</h3>
                <Alert>
                  <Landmark className="h-4 w-4" />
                  <AlertTitle>Choose Payout Method</AlertTitle>
                  <AlertDescription>
                    Select how you want to receive payments. Razorpay supports UPI, cards, netbanking and wallets.
                    Stripe is available for international card payments.
                  </AlertDescription>
                </Alert>

                {/* Gateway Selection */}
                {!formData.razorpayConnected && !formData.stripeConnected && (
                  <div className="flex gap-3">
                    <button
                      className={`flex-1 rounded-lg border-2 p-4 text-left transition ${
                        formData.payoutGateway === "razorpay"
                          ? "border-sky-500 bg-sky-50"
                          : "border-zinc-200 hover:border-zinc-300"
                      }`}
                      onClick={() => setFormData(prev => ({ ...prev, payoutGateway: "razorpay" }))}
                    >
                      <div className="font-medium">Razorpay (Recommended)</div>
                      <div className="text-xs text-zinc-500 mt-1">UPI, Cards, Netbanking, Wallets</div>
                    </button>
                    <button
                      className={`flex-1 rounded-lg border-2 p-4 text-left transition ${
                        formData.payoutGateway === "stripe"
                          ? "border-sky-500 bg-sky-50"
                          : "border-zinc-200 hover:border-zinc-300"
                      }`}
                      onClick={() => setFormData(prev => ({ ...prev, payoutGateway: "stripe" }))}
                    >
                      <div className="font-medium">Stripe (International)</div>
                      <div className="text-xs text-zinc-500 mt-1">International cards</div>
                    </button>
                  </div>
                )}

                <div className="flex flex-col items-center justify-center space-y-4 rounded-lg border border-dashed border-zinc-300 p-8">
                  {(formData.razorpayConnected || formData.stripeConnected) ? (
                    <>
                      <div className="flex size-16 items-center justify-center rounded-full bg-green-100">
                        <Check className="size-8 text-green-600" />
                      </div>
                      <div className="text-center">
                        <h4 className="text-lg font-medium text-green-700">Payouts Enabled</h4>
                        <p className="text-sm text-zinc-500">
                          Your {formData.razorpayConnected ? "Razorpay" : "Stripe"} account is connected.
                        </p>
                      </div>
                      <Button variant="outline" disabled>Account Connected</Button>
                    </>
                  ) : (
                    <>
                      <div className="flex size-16 items-center justify-center rounded-full bg-sky-50">
                        <Landmark className="size-8 text-sky-600" />
                      </div>
                      <div className="text-center">
                        <h4 className="text-lg font-medium">
                          Connect {formData.payoutGateway === "razorpay" ? "Razorpay" : "Stripe"} Account
                        </h4>
                        <p className="text-sm text-zinc-500 max-w-sm">
                          {formData.payoutGateway === "razorpay"
                            ? "We will create a linked account for you to receive payouts."
                            : "You will be redirected to Stripe to complete the setup process."}
                        </p>
                      </div>
                      <Button
                        onClick={formData.payoutGateway === "razorpay" ? handleConnectRazorpay : handleConnectStripe}
                        disabled={checkingStripe}
                      >
                        {checkingStripe ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Connecting...
                          </>
                        ) : (
                          `Connect with ${formData.payoutGateway === "razorpay" ? "Razorpay" : "Stripe"}`
                        )}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={currentStep === 0}
            >
              Previous
            </Button>
            {currentStep < steps.length - 1 ? (
              <Button
                onClick={() => setCurrentStep(currentStep + 1)}
                disabled={!canProceed}
              >
                Next
              </Button>
            ) : (
              <Button
                onClick={handleSubmit}
                disabled={!canSubmit || isSubmitting}
              >
                {isSubmitting ? "Submitting..." : "Complete Onboarding"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
