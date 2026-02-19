"use client";

import { X } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface SheetContextValue {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SheetContext = React.createContext<SheetContextValue | null>(null);

function useSheet() {
  const context = React.useContext(SheetContext);
  if (!context) {
    throw new Error("Sheet components must be used within a Sheet");
  }
  return context;
}

interface SheetProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}

export function Sheet({ open: controlledOpen, onOpenChange, children }: SheetProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const handleOpenChange = React.useCallback(
    (newOpen: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(newOpen);
      }
      onOpenChange?.(newOpen);
    },
    [isControlled, onOpenChange]
  );

  const contextValue = React.useMemo(
    () => ({ open, onOpenChange: handleOpenChange }),
    [open, handleOpenChange]
  );

  return (
    <SheetContext.Provider value={contextValue}>
      {children}
    </SheetContext.Provider>
  );
}

interface SheetTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export function SheetTrigger({ children, asChild }: SheetTriggerProps) {
  const { onOpenChange } = useSheet();

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, {
      onClick: () => onOpenChange(true),
    } as React.HTMLAttributes<HTMLElement>);
  }

  return (
    <button type="button" onClick={() => onOpenChange(true)}>
      {children}
    </button>
  );
}

interface SheetContentProps {
  children: React.ReactNode;
  className?: string;
  side?: "left" | "right" | "top" | "bottom";
}

export function SheetContent({ children, className, side = "right" }: SheetContentProps) {
  const { open, onOpenChange } = useSheet();

  if (!open) return null;

  const sideClasses = {
    left: "left-0 border-r",
    right: "right-0 border-l",
    top: "top-0 border-b",
    bottom: "bottom-0 border-t",
  };

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close sheet"
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-zinc-950/45"
      />
      <aside
        className={cn(
          "absolute bg-white shadow-2xl",
          side === "left" || side === "right"
            ? "bottom-0 top-0 w-full max-w-md"
            : "left-0 right-0 max-h-[80vh]",
          sideClasses[side],
          "animate-[slideIn_250ms_ease-out]",
          className
        )}
      >
        {children}
      </aside>
    </div>
  );
}

interface SheetHeaderProps {
  children: React.ReactNode;
  className?: string;
}

export function SheetHeader({ children, className }: SheetHeaderProps) {
  return <div className={cn("p-4 border-b", className)}>{children}</div>;
}

interface SheetTitleProps {
  children: React.ReactNode;
  className?: string;
}

export function SheetTitle({ children, className }: SheetTitleProps) {
  return <h2 className={cn("text-lg font-semibold", className)}>{children}</h2>;
}

interface SheetCloseProps {
  children?: React.ReactNode;
  asChild?: boolean;
}

export function SheetClose({ children, asChild }: SheetCloseProps) {
  const { onOpenChange } = useSheet();

  if (asChild && React.isValidElement(children)) {
    return React.cloneElement(children, {
      onClick: () => onOpenChange(false),
    } as React.HTMLAttributes<HTMLElement>);
  }

  return (
    <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
      {children || <X className="size-4" />}
    </Button>
  );
}

// Legacy Sheet component for backward compatibility
interface LegacySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
}

export function LegacySheet({ open, onOpenChange, title, children }: LegacySheetProps) {
  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close cart"
        onClick={() => onOpenChange(false)}
        className="absolute inset-0 bg-zinc-950/45"
      />
      <aside
        className={cn(
          "absolute bottom-0 right-0 top-0 w-full max-w-md border-l border-zinc-200 bg-white p-4 shadow-2xl",
          "animate-[slideIn_250ms_ease-out]",
        )}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            <X className="size-4" />
          </Button>
        </div>
        <div className="h-[calc(100%-3rem)] overflow-auto">{children}</div>
      </aside>
    </div>
  );
}
