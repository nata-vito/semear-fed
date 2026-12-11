import type { ReactNode } from "react";
import { cn } from "@/shared/lib/utils";

interface BadgeProps {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "danger";
  className?: string;
}

export function Badge({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        variant === "default" && "bg-slate-100 text-slate-700",
        variant === "success" && "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
        variant === "warning" && "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
        variant === "danger" && "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
        className
      )}
    >
      {children}
    </span>
  );
}
