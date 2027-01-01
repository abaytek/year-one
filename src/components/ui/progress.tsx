"use client";

import * as React from "react";
import * as ProgressPrimitive from "@radix-ui/react-progress";
import { cn } from "@/lib/utils";

interface ProgressProps
  extends React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> {
  indicatorClassName?: string;
  indicatorColor?: string;
  variant?: "brand" | "success";
}

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  ProgressProps
>(
  (
    { className, value, indicatorClassName, indicatorColor, variant = "brand", ...props },
    ref
  ) => {
    const pct = Math.min(Math.max(value ?? 0, 0), 100);
    const defaultGrad =
      variant === "success"
        ? "linear-gradient(90deg, #4c7c32 0%, #629543 55%, #82b361 100%)"
        : "linear-gradient(90deg, #1919B6 0%, #4748CF 50%, #8B5CF6 100%)";

    return (
      <ProgressPrimitive.Root
        ref={ref}
        className={cn(
          "relative h-2 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]",
          className
        )}
        {...props}
      >
        <ProgressPrimitive.Indicator
          className={cn(
            "h-full w-full flex-1 rounded-full transition-transform duration-500 ease-out",
            indicatorClassName
          )}
          style={{
            transform: `translateX(-${100 - pct}%)`,
            background: indicatorColor
              ? `linear-gradient(90deg, ${indicatorColor}CC 0%, ${indicatorColor} 100%)`
              : defaultGrad,
          }}
        />
      </ProgressPrimitive.Root>
    );
  }
);
Progress.displayName = ProgressPrimitive.Root.displayName;

export { Progress };
