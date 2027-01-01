"use client";

import * as React from "react";
import { Download, Share, PlusSquare, Smartphone, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "yearone_pwa_banner_dismissed_at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface PwaContextValue {
  canInstallPrompt: boolean;
  isStandalone: boolean;
  isIOS: boolean;
  isMobile: boolean;
  openInstall: () => Promise<void>;
  iosGuideOpen: boolean;
  setIosGuideOpen: (open: boolean) => void;
}

const PwaContext = React.createContext<PwaContextValue | null>(null);

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const mediaStandalone = window.matchMedia("(display-mode: standalone)").matches;
  const iosStandalone = Boolean(
    (window.navigator as Navigator & { standalone?: boolean }).standalone
  );
  return mediaStandalone || iosStandalone;
}

function detectIOS(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isAppleMobile = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS =
    window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1;
  return isAppleMobile || isIPadOS;
}

function detectMobile(): boolean {
  if (typeof window === "undefined") return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    window.navigator.userAgent
  );
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [isIOS, setIsIOS] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);
  const [iosGuideOpen, setIosGuideOpen] = React.useState(false);

  React.useEffect(() => {
    const syncId = window.setTimeout(() => {
      setIsStandalone(detectStandalone());
      setIsIOS(detectIOS());
      setIsMobile(detectMobile());
    }, 0);

    // Register service worker for installability, immutable chunk caching, and fast PWA launch
    let swReg: ServiceWorkerRegistration | null = null;
    let lastUpdateCheck = Date.now();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((reg) => {
          swReg = reg;
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (
                installing.state === "installed" &&
                navigator.serviceWorker.controller
              ) {
                installing.postMessage({ type: "SKIP_WAITING" });
                toast.info("App updated for faster performance", {
                  action: {
                    label: "Refresh",
                    onClick: () => window.location.reload(),
                  },
                });
              }
            });
          });
        })
        .catch(() => {
          // Silently ignore SW registration errors in private/restricted modes
        });
    }

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible" || !swReg) return;
      if (Date.now() - lastUpdateCheck < 30 * 60 * 1000) return;
      lastUpdateCheck = Date.now();
      swReg.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      toast.success("Year One installed on your device");
    };

    const mql = window.matchMedia("(display-mode: standalone)");
    const onDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    mql.addEventListener("change", onDisplayModeChange);

    return () => {
      window.clearTimeout(syncId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      mql.removeEventListener("change", onDisplayModeChange);
    };
  }, []);

  const openInstall = React.useCallback(async () => {
    if (isStandalone) {
      toast.success("Year One is already installed");
      return;
    }
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === "accepted") {
          setDeferredPrompt(null);
        }
      } catch {
        setIosGuideOpen(true);
      }
      return;
    }
    // iOS Safari or browsers without native prompt: show clear visual guide
    setIosGuideOpen(true);
  }, [deferredPrompt, isStandalone]);

  const value = React.useMemo<PwaContextValue>(
    () => ({
      canInstallPrompt: Boolean(deferredPrompt),
      isStandalone,
      isIOS,
      isMobile,
      openInstall,
      iosGuideOpen,
      setIosGuideOpen,
    }),
    [deferredPrompt, iosGuideOpen, isIOS, isMobile, isStandalone, openInstall]
  );

  return (
    <PwaContext.Provider value={value}>
      {children}
      <Dialog open={iosGuideOpen} onOpenChange={setIosGuideOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[var(--accent)]" />
              Install Year One
            </DialogTitle>
            <DialogDescription>
              Add Year One to your home screen for a fast, full-screen app experience.
            </DialogDescription>
          </DialogHeader>

          {isIOS ? (
            <ol className="space-y-3 text-xs text-[var(--text-secondary)]">
              <li className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold">
                  1
                </span>
                <div>
                  <p className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                    Tap the Share button <Share className="h-3.5 w-3.5 text-[var(--accent)]" />
                  </p>
                  <p className="text-[11px] mt-0.5">
                    In Safari&apos;s toolbar at the bottom (or top on iPad).
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] font-mono font-semibold">
                  2
                </span>
                <div>
                  <p className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                    Choose &ldquo;Add to Home Screen&rdquo;{" "}
                    <PlusSquare className="h-3.5 w-3.5 text-[var(--accent)]" />
                  </p>
                  <p className="text-[11px] mt-0.5">
                    Scroll down in the share sheet if needed.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--success-soft)] text-[var(--success)] font-mono font-semibold">
                  3
                </span>
                <div>
                  <p className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                    Tap &ldquo;Add&rdquo; <Check className="h-3.5 w-3.5 text-[var(--success)]" />
                  </p>
                  <p className="text-[11px] mt-0.5">
                    Launch Year One anytime like a native app.
                  </p>
                </div>
              </li>
            </ol>
          ) : (
            <div className="space-y-3 text-xs text-[var(--text-secondary)]">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3.5 space-y-2">
                <p className="font-medium text-[var(--text-primary)]">
                  Install from your browser menu
                </p>
                <p className="leading-relaxed">
                  Open your browser&apos;s menu (<strong className="text-[var(--text-primary)]">⋮</strong> or{" "}
                  <strong className="text-[var(--text-primary)]">install icon</strong> in the address bar) and choose{" "}
                  <strong className="text-[var(--text-primary)]">&ldquo;Install app&rdquo;</strong> or{" "}
                  <strong className="text-[var(--text-primary)]">&ldquo;Add to Home screen&rdquo;</strong>.
                </p>
              </div>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                Tip: Chrome on Android and Safari on iOS give the best full-screen experience.
              </p>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <Button size="sm" onClick={() => setIosGuideOpen(false)}>
              Got it
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </PwaContext.Provider>
  );
}

export function usePwaInstall() {
  const ctx = React.useContext(PwaContext);
  if (!ctx) {
    throw new Error("usePwaInstall must be used within PwaProvider");
  }
  return ctx;
}

export function MobileInstallBanner({ className }: { className?: string }) {
  const { isStandalone, isMobile, canInstallPrompt, openInstall } = usePwaInstall();
  const [dismissed, setDismissed] = React.useState(true);

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(DISMISS_KEY);
        if (!raw) {
          setDismissed(false);
          return;
        }
        const elapsed = Date.now() - Number(raw);
        setDismissed(elapsed < DISMISS_TTL_MS);
      } catch {
        setDismissed(false);
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, []);

  if (isStandalone || dismissed || (!isMobile && !canInstallPrompt)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div
      className={cn(
        "lg:hidden fixed left-3 right-3 z-30 bottom-[calc(4.5rem+env(safe-area-inset-bottom))]",
        className
      )}
    >
      <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--accent)]/35 bg-[var(--bg-card)]/95 backdrop-blur-md px-3 py-2.5 shadow-2xl">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt="Year One"
            className="h-9 w-9 rounded-xl shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
              Install Year One
            </p>
            <p className="text-[10px] text-[var(--text-secondary)] truncate">
              Faster launch &amp; full-screen mobile app
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            type="button"
            size="sm"
            onClick={() => void openInstall()}
            className="h-8 px-3 text-[11px] rounded-lg"
          >
            <Download className="h-3 w-3" />
            Install
          </Button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--text-tertiary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
