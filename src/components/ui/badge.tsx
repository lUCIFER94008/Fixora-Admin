import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-[#EFF6FF] text-[#2563EB]",
        secondary: "border-[#E2E8F0] bg-slate-100 text-[#64748B]",
        success: "border-[#16A34A]/20 bg-emerald-50 text-[#16A34A]",
        warning: "border-[#F59E0B]/30 bg-amber-50 text-amber-700",
        danger: "border-[#DC2626]/20 bg-red-50 text-[#DC2626]",
        outline: "border-[#E2E8F0] bg-white text-[#0F172A]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
