"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrencyInr } from "@/lib/utils";

interface CancellationFrictionModalProps {
  open: boolean;
  serviceName: string;
  eventName: string;
  paidAmount: number;
  refundAmount: number;
  retainedAmount: number;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

export function CancellationFrictionModal({
  open,
  serviceName,
  eventName,
  paidAmount,
  refundAmount,
  retainedAmount,
  onClose,
  onConfirm,
}: CancellationFrictionModalProps) {
  const [step, setStep] = useState(1);
  const [cooldown, setCooldown] = useState(5);

  useEffect(() => {
    if (step !== 3 || !open) {
      return;
    }

    const timer = window.setInterval(() => {
      setCooldown((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return value - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, step]);

  const handleClose = () => {
    setStep(1);
    setCooldown(5);
    onClose();
  };

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-amber-600" />
            Cancel Booking Confirmation
          </CardTitle>
          <CardDescription>Step {step} of 3</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {step === 1 && (
            <p className="text-sm text-zinc-700">
              Are you sure you want to cancel <strong>{serviceName}</strong> for <strong>{eventName}</strong>?
              This action may reduce your refund and release your reserved slot.
            </p>
          )}

          {step === 2 && (
            <div className="space-y-2 text-sm text-zinc-700">
              <p>
                You will receive <strong>{formatCurrencyInr(refundAmount)}</strong> out of
                <strong> {formatCurrencyInr(paidAmount)}</strong>.
              </p>
              <p>
                <strong>{formatCurrencyInr(retainedAmount)}</strong> is non-refundable based on cancellation rules.
              </p>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-2 text-sm text-zinc-700">
              <p>This is final confirmation. The booking will be cancelled immediately.</p>
              <p className="text-xs text-zinc-500">Confirm button unlocks in {cooldown}s.</p>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={handleClose}>
              Back
            </Button>
            {step < 3 ? (
              <Button
                onClick={() => {
                  setStep((value) => {
                    const next = value + 1;
                    if (next === 3) {
                      setCooldown(5);
                    }
                    return next;
                  });
                }}
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="destructive"
                disabled={cooldown > 0}
                onClick={async () => {
                  await onConfirm();
                  handleClose();
                }}
              >
                Confirm Cancellation
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
