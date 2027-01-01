"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Lock,
  Share2,
} from "lucide-react";
import type { CardTemplateId } from "@/lib/achievements/definitions";
import {
  CARD_TEMPLATES,
  canvasToPngBlob,
  downloadCanvasAsPng,
  renderAchievementCardToCanvas,
  type ShareCardData,
} from "./achievement-card-renderer";
import { exportCertificatePdf } from "./certificate-pdf";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface ShareCardDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  data: ShareCardData | null;
  defaultTemplate?: CardTemplateId;
  isPublic: boolean;
  onTogglePublic?: (next: boolean) => Promise<void>;
  onShareRecorded?: (channel: string, template: CardTemplateId) => void;
}

export function ShareCardDialog({
  open,
  onOpenChange,
  data,
  defaultTemplate = "premium_gradient",
  isPublic,
  onTogglePublic,
  onShareRecorded,
}: ShareCardDialogProps) {
  const dataKey = data ? `${data.kind}:${data.certificateCode || data.verificationUrl || data.title}` : "";
  const [templateOverride, setTemplateOverride] = React.useState<{
    key: string;
    id: CardTemplateId;
  } | null>(null);
  const template: CardTemplateId =
    templateOverride && templateOverride.key === dataKey
      ? templateOverride.id
      : data?.kind === "certificate"
        ? "certificate"
        : defaultTemplate;
  const setTemplate = (id: CardTemplateId) => setTemplateOverride({ key: dataKey, id });
  const [copied, setCopied] = React.useState(false);
  const [toggling, setToggling] = React.useState(false);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  React.useEffect(() => {
    if (!open || !data || !canvasRef.current) return;
    void renderAchievementCardToCanvas(canvasRef.current, template, data);
  }, [open, data, template]);

  if (!data) return null;

  const verifyUrl = data.verificationUrl || "";
  const shareText = `${data.title} — ${data.subtitle} (via Year One)`;
  const filename = `${data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${template}.png`;

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    downloadCanvasAsPng(canvasRef.current, filename);
    onShareRecorded?.("download_png", template);
    toast.success("PNG card downloaded!");
  };

  const handleDownloadPdf = () => {
    exportCertificatePdf(data);
    onShareRecorded?.("download_pdf", template);
    toast.success("Opening PDF print preview...");
  };

  const handleCopyUrl = async () => {
    if (!verifyUrl) return;
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopied(true);
      onShareRecorded?.("copy_link", template);
      toast.success("Verification link copied!");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const handleNativeShare = async () => {
    if (!canvasRef.current) return;
    try {
      const blob = await canvasToPngBlob(canvasRef.current);
      const file = blob ? new File([blob], filename, { type: "image/png" }) : null;
      if (navigator.share) {
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: data.title,
            text: shareText,
            url: verifyUrl || undefined,
            files: [file],
          });
        } else {
          await navigator.share({
            title: data.title,
            text: shareText,
            url: verifyUrl || undefined,
          });
        }
        onShareRecorded?.("native_share", template);
        return;
      }
      handleDownloadPng();
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        handleDownloadPng();
      }
    }
  };

  const openSocial = (channel: "whatsapp" | "telegram" | "linkedin" | "facebook" | "instagram") => {
    onShareRecorded?.(channel, template);
    const encUrl = encodeURIComponent(verifyUrl || window.location.origin);
    const encText = encodeURIComponent(shareText);
    if (channel === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${verifyUrl}`)}`, "_blank", "noopener");
    } else if (channel === "telegram") {
      window.open(`https://t.me/share/url?url=${encUrl}&text=${encText}`, "_blank", "noopener");
    } else if (channel === "linkedin") {
      window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`, "_blank", "noopener");
    } else if (channel === "facebook") {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encUrl}`, "_blank", "noopener");
    } else {
      // Instagram does not support direct web URL image uploads — download & guide
      handleDownloadPng();
      toast.info("Card downloaded! Open Instagram and upload it to your Story or Feed.");
    }
  };

  const handleTogglePublic = async (checked: boolean) => {
    if (!onTogglePublic) return;
    setToggling(true);
    try {
      await onTogglePublic(checked);
      toast.success(
        checked
          ? "Public verification link enabled"
          : "Switched back to private"
      );
    } catch {
      toast.error("Could not update privacy setting.");
    } finally {
      setToggling(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-[#8B5CF6]" />
            Share &amp; Export Card
          </DialogTitle>
          <DialogDescription>
            Switch between 8 high-resolution layouts and export PNG, PDF, or share directly.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-5 pt-1">
          {/* Live Canvas Preview */}
          <div className="space-y-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 flex items-center justify-center min-h-[260px] max-h-[460px] overflow-hidden">
              <canvas
                ref={canvasRef}
                className="max-h-[430px] max-w-full w-auto h-auto rounded-xl shadow-xl"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={handleDownloadPng} className="flex-1 min-w-[130px]">
                <Download className="h-4 w-4" />
                Download PNG
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleDownloadPdf}
                className="flex-1 min-w-[130px]"
              >
                <FileText className="h-4 w-4" />
                Export PDF
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void handleNativeShare()}
              >
                <Share2 className="h-4 w-4" />
                Share
              </Button>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5">
            {/* Template Picker */}
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                Template ({CARD_TEMPLATES.length})
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {CARD_TEMPLATES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplate(t.id)}
                    className={cn(
                      "rounded-xl border px-2.5 py-2 text-left transition-colors cursor-pointer",
                      template === t.id
                        ? "border-[#8B5CF6]/60 bg-[#8B5CF6]/12 text-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-medium truncate">{t.label}</span>
                      <span className="text-[9px] font-mono text-[var(--text-tertiary)] shrink-0">
                        {t.ratio}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Public verification toggle */}
            {onTogglePublic && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    {isPublic ? (
                      <Globe className="h-4 w-4 text-[var(--success)] shrink-0" />
                    ) : (
                      <Lock className="h-4 w-4 text-[var(--text-tertiary)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-medium">Public verification link</p>
                      <p className="text-[11px] text-[var(--text-tertiary)]">
                        {isPublic
                          ? "Anyone with this link can verify completion."
                          : "Only you can view this milestone."}
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={isPublic}
                    disabled={toggling}
                    onCheckedChange={(c) => void handleTogglePublic(c)}
                  />
                </div>

                {isPublic && verifyUrl && (
                  <div className="flex items-center gap-1.5">
                    <div className="flex-1 min-w-0 truncate rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-secondary)]">
                      {verifyUrl}
                    </div>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="secondary"
                      onClick={() => void handleCopyUrl()}
                      aria-label="Copy verification link"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-[var(--success)]" /> : <Copy className="h-3.5 w-3.5" />}
                    </Button>
                    <Button asChild type="button" size="icon-sm" variant="secondary" aria-label="Open verification page">
                      <a href={verifyUrl} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Social quick buttons */}
            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-tertiary)]">
                Share to Social
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "whatsapp" as const, label: "WhatsApp" },
                  { id: "telegram" as const, label: "Telegram" },
                  { id: "linkedin" as const, label: "LinkedIn" },
                  { id: "facebook" as const, label: "Facebook" },
                  { id: "instagram" as const, label: "Instagram" },
                ].map((s) => (
                  <Button
                    key={s.id}
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="text-[11px]"
                    onClick={() => openSocial(s.id)}
                  >
                    {s.label}
                  </Button>
                ))}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="text-[11px]"
                  onClick={() => void handleCopyUrl()}
                  disabled={!verifyUrl}
                >
                  Copy Link
                </Button>
              </div>
              <p className="text-[10px] text-[var(--text-tertiary)]">
                Instagram downloads your crisp PNG so you can post directly to Stories or Feed.
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
