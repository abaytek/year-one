import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/providers/auth-provider";
import { PwaProvider } from "@/components/pwa/pwa-install";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ExperienceOverlay } from "@/components/experience/experience-overlay";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#040404" },
    { media: "(prefers-color-scheme: light)", color: "#F6F6F9" },
  ],
};

export const metadata: Metadata = {
  title: {
    default: "Year One — Make Every Day Count",
    template: "%s · Year One",
  },
  description:
    "Turn your ambitions into meaningful progress. Set goals, track your days, and build consistency—one day at a time.",
  applicationName: "Year One",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Year One",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "Year One — Make Every Day Count",
    description:
      "Turn your ambitions into meaningful progress. Set goals, track your days, and build consistency—one day at a time.",
    siteName: "Year One",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans">
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={150}>
            <PwaProvider>
              <AuthProvider>
                <ExperienceOverlay />
                {children}
                <Toaster
                  position="bottom-right"
                  mobileOffset={{ bottom: 84, left: 16, right: 16 }}
                  toastOptions={{
                    style: {
                      background: "var(--bg-card)",
                      border: "1px solid var(--border-subtle)",
                      color: "var(--text-primary)",
                      fontSize: "13px",
                      borderRadius: "12px",
                    },
                  }}
                />
              </AuthProvider>
            </PwaProvider>
          </TooltipProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
