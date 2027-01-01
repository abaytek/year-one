import { cn } from "@/lib/utils";

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function BrandLogo({ compact = false, className, size = "md" }: BrandLogoProps) {
  const iconBox =
    size === "lg" ? "h-10 w-10" : size === "sm" ? "h-7 w-7" : "h-8 w-8";
  const textSize =
    size === "lg" ? "text-base" : size === "sm" ? "text-xs" : "text-sm";

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          iconBox,
          "relative shrink-0 rounded-xl flex items-center justify-center bg-[#0B0B12] border border-white/10 overflow-hidden shadow-[0_0_24px_-8px_rgba(71,72,207,0.65)]"
        )}
      >
        <svg viewBox="0 0 64 64" fill="none" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="yo-logo-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1919B6" />
              <stop offset="55%" stopColor="#4748CF" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
          <path
            d="M21 43L31 21L41 43"
            stroke="#F5F5F7"
            strokeWidth="4.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 48H46"
            stroke="url(#yo-logo-grad)"
            strokeWidth="3.75"
            strokeLinecap="round"
          />
          <circle cx="44" cy="20" r="4.5" fill="#629543" />
        </svg>
      </div>
      {!compact && (
        <span
          className={cn(
            textSize,
            "font-semibold tracking-[0.06em] text-[var(--text-primary)] whitespace-nowrap"
          )}
        >
          YEAR{" "}
          <span className="text-gradient-brand font-bold">ONE</span>
        </span>
      )}
    </div>
  );
}
