import * as React from "react";
import { Clock, Mail, Sparkles, Wrench } from "lucide-react";
import type { MaintenanceConfig } from "@/lib/experience/types";
import { BrandLogo } from "@/components/brand/logo";

export function MaintenanceScreen({
  config,
  appName = "Year One",
  contained = false,
}: {
  config: MaintenanceConfig;
  appName?: string;
  contained?: boolean;
}) {
  const Icon =
    config.illustration === "wrench"
      ? Wrench
      : config.illustration === "clock"
        ? Clock
        : Sparkles;

  return (
    <div
      style={{
        background:
          config.backgroundGradient ||
          "linear-gradient(135deg, #07070D 0%, #12122B 50%, #09090D 100%)",
      }}
      className={
        contained
          ? "relative w-full h-full min-h-[360px] flex flex-col items-center justify-center p-6 text-center text-[#F5F5F7] overflow-hidden rounded-2xl"
          : "min-h-screen w-full flex flex-col items-center justify-center px-6 py-16 text-center text-[#F5F5F7] relative overflow-hidden"
      }
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.22),transparent_60%)]"
      />

      <div className="relative z-10 max-w-md space-y-5 flex flex-col items-center">
        {config.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={config.logoUrl}
            alt={appName}
            className="h-12 w-auto object-contain"
          />
        ) : (
          <BrandLogo size="md" />
        )}

        {config.illustration !== "none" && (
          <div className="h-16 w-16 rounded-2xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center backdrop-blur-sm">
            <Icon className="h-7 w-7 text-[#C4B5FD]" />
          </div>
        )}

        <div className="space-y-2">
          <h1 className={contained ? "text-xl font-semibold tracking-tight" : "text-3xl sm:text-4xl font-semibold tracking-tight"}>
            {config.title || "We're making things better."}
          </h1>
          <p className="text-sm text-[#C4C4D4] leading-relaxed">
            {config.description ||
              "Your productivity workspace is getting an upgrade. We'll be back shortly."}
          </p>
        </div>

        {config.statusMessage && (
          <p className="rounded-full border border-white/15 bg-white/8 px-3.5 py-1 text-[11px] font-mono text-[#E4E4F0]">
            {config.statusMessage}
          </p>
        )}

        {config.estimatedCompletion && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-black/25 px-4 py-2 text-xs font-mono text-[#D4D4E5]">
            <Clock className="h-3.5 w-3.5 text-[#A78BFA]" />
            ETA: {config.estimatedCompletion}
          </div>
        )}

        {(config.supportEmail || config.supportUrl) && (
          <div className="flex flex-wrap justify-center gap-3 pt-2 text-xs text-[#A1A1B5]">
            {config.supportEmail && (
              <a
                href={`mailto:${config.supportEmail}`}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <Mail className="h-3.5 w-3.5" />
                {config.supportEmail}
              </a>
            )}
            {config.supportUrl && (
              <a
                href={config.supportUrl}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-white"
              >
                Status &amp; Support
              </a>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
