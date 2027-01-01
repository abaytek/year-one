import QRCode from "qrcode";
import type {
  AchievementRarity,
  AchievementTheme,
  CardTemplateId,
} from "@/lib/achievements/definitions";

export interface ShareCardData {
  kind: "achievement" | "certificate";
  title: string;
  subtitle: string;
  userName: string;
  dateLabel: string;
  startDateLabel?: string;
  completionDateLabel?: string;
  badgeLabel: string;
  rarity: AchievementRarity;
  theme: AchievementTheme;
  stats: Array<{ label: string; value: string }>;
  certificateCode?: string;
  verificationUrl?: string;
}

export interface CardTemplateMeta {
  id: CardTemplateId;
  label: string;
  ratio: string;
  width: number;
  height: number;
  description: string;
}

export const CARD_TEMPLATES: CardTemplateMeta[] = [
  {
    id: "premium_gradient",
    label: "Premium Gradient",
    ratio: "1:1",
    width: 1080,
    height: 1080,
    description: "Signature Year One dark indigo-violet glow",
  },
  {
    id: "minimal_dark",
    label: "Minimal Dark",
    ratio: "1:1",
    width: 1080,
    height: 1080,
    description: "Clean editorial obsidian layout",
  },
  {
    id: "minimal_light",
    label: "Minimal Light",
    ratio: "1:1",
    width: 1080,
    height: 1080,
    description: "Crisp gallery-white print layout",
  },
  {
    id: "certificate",
    label: "Certificate",
    ratio: "1.4:1",
    width: 1600,
    height: 1130,
    description: "Formal framed completion diploma",
  },
  {
    id: "instagram_story",
    label: "Instagram Story",
    ratio: "9:16",
    width: 1080,
    height: 1920,
    description: "Full-screen vertical story format",
  },
  {
    id: "instagram_square",
    label: "Instagram Square",
    ratio: "1:1",
    width: 1080,
    height: 1080,
    description: "Centered high-impact feed post",
  },
  {
    id: "landscape",
    label: "Landscape",
    ratio: "16:9",
    width: 1600,
    height: 900,
    description: "Wide presentation / X / cover image",
  },
  {
    id: "linkedin",
    label: "LinkedIn Professional",
    ratio: "1.91:1",
    width: 1200,
    height: 627,
    description: "Executive social milestone banner",
  },
];

const THEME_ACCENTS: Record<AchievementTheme, { c1: string; c2: string; glow: string }> = {
  indigo: { c1: "#1919B6", c2: "#6E6DF2", glow: "rgba(71, 72, 207, 0.34)" },
  violet: { c1: "#4748CF", c2: "#A78BFA", glow: "rgba(139, 92, 246, 0.36)" },
  emerald: { c1: "#3E6B24", c2: "#84B862", glow: "rgba(98, 149, 67, 0.32)" },
  gold: { c1: "#B45309", c2: "#FBBF24", glow: "rgba(245, 158, 11, 0.32)" },
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawBadgeMedal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accent: { c1: string; c2: string; glow: string },
  isLight: boolean
) {
  // Subtle halo
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 1.9);
  halo.addColorStop(0, accent.glow);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Outer ring
  const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  grad.addColorStop(0, accent.c1);
  grad.addColorStop(1, accent.c2);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Inner shine ring
  ctx.strokeStyle = isLight ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.35)";
  ctx.lineWidth = Math.max(2, radius * 0.06);
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // Minimal geometric star / emblem inside medal
  ctx.fillStyle = "#FFFFFF";
  const spikes = 4;
  const outerR = radius * 0.44;
  const innerR = radius * 0.19;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  scale = 1
) {
  ctx.save();
  ctx.fillStyle = "#629543";
  ctx.beginPath();
  ctx.arc(x + 8 * scale, y, 6 * scale, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.font = `700 ${Math.round(18 * scale)}px "Geist", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Year One", x + 22 * scale, y + 1);
  ctx.restore();
}

async function drawQrCodePlate(
  ctx: CanvasRenderingContext2D,
  url: string,
  x: number,
  y: number,
  size: number,
  isLight: boolean
) {
  const platePad = Math.max(8, Math.round(size * 0.09));
  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, url, {
    width: Math.max(64, size - platePad * 2),
    margin: 0,
    errorCorrectionLevel: "M",
    color: {
      dark: "#111118",
      light: "#FFFFFF",
    },
  });

  ctx.save();
  roundRect(ctx, x, y, size, size, Math.max(10, Math.round(size * 0.1)));
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.strokeStyle = isLight ? "rgba(18,18,24,0.16)" : "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.drawImage(qrCanvas, x + platePad, y + platePad, size - platePad * 2, size - platePad * 2);
  ctx.restore();
}

export async function renderAchievementCardToCanvas(
  canvas: HTMLCanvasElement,
  templateId: CardTemplateId,
  data: ShareCardData
): Promise<CardTemplateMeta> {
  const meta =
    CARD_TEMPLATES.find((t) => t.id === templateId) ?? CARD_TEMPLATES[0];
  const { width: W, height: H } = meta;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return meta;

  const accent = THEME_ACCENTS[data.theme] ?? THEME_ACCENTS.indigo;
  const isLight = templateId === "minimal_light" || templateId === "certificate";
  const isCertificate = templateId === "certificate";
  const isWide = templateId === "landscape" || templateId === "linkedin";
  const isStory = templateId === "instagram_story";

  // 1. Background
  if (templateId === "minimal_light") {
    ctx.fillStyle = "#F8F8FB";
    ctx.fillRect(0, 0, W, H);
    const topGlow = ctx.createRadialGradient(W * 0.8, 0, 20, W * 0.8, 0, W * 0.7);
    topGlow.addColorStop(0, "rgba(71, 72, 207, 0.11)");
    topGlow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, W, H);
  } else if (templateId === "certificate") {
    ctx.fillStyle = "#FCF9F2";
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.6);
    glow.addColorStop(0, "rgba(255,255,255,0.65)");
    glow.addColorStop(1, "rgba(226, 214, 189, 0.25)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  } else if (templateId === "minimal_dark" || templateId === "linkedin") {
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(W * 0.85, H * 0.15, 20, W * 0.85, H * 0.15, W * 0.55);
    glow.addColorStop(0, accent.glow);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  } else {
    // Premium gradient / Story / Square / Landscape
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#090913");
    bg.addColorStop(0.55, "#111126");
    bg.addColorStop(1, "#09090D");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const g1 = ctx.createRadialGradient(W * 0.2, H * 0.18, 20, W * 0.2, H * 0.18, W * 0.65);
    g1.addColorStop(0, accent.glow);
    g1.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W * 0.85, H * 0.88, 20, W * 0.85, H * 0.88, W * 0.55);
    g2.addColorStop(0, "rgba(139, 92, 246, 0.24)");
    g2.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);
  }

  const fg = isLight ? "#121218" : "#F5F5F7";
  const muted = isLight ? "#5E5E6E" : "#9E9EAE";
  const rule = isLight ? "rgba(18,18,24,0.12)" : "rgba(255,255,255,0.12)";
  const surface = isLight ? "rgba(18,18,24,0.04)" : "rgba(255,255,255,0.05)";

  // 2. Certificate frame layout
  if (isCertificate) {
    // Double formal border
    ctx.strokeStyle = "#B8974E";
    ctx.lineWidth = 4;
    ctx.strokeRect(48, 48, W - 96, H - 96);
    ctx.strokeStyle = "rgba(184, 151, 78, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(66, 66, W - 132, H - 132);

    // Top bar brand
    drawBrandMark(ctx, W / 2 - 70, 126, "#1F1D19", 1.15);

    ctx.fillStyle = "#8C6D2E";
    ctx.font = '600 18px "Geist Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText("CERTIFICATE OF VERIFIED COMPLETION", W / 2, 185);

    drawBadgeMedal(ctx, W / 2, 290, 62, THEME_ACCENTS.gold, true);

    ctx.fillStyle = "#5E574B";
    ctx.font = '400 22px Georgia, serif';
    ctx.fillText("This certifies that", W / 2, 405);

    ctx.fillStyle = "#181612";
    ctx.font = '700 56px Georgia, serif';
    ctx.fillText(data.userName || "Achiever", W / 2, 480);

    // Underline
    ctx.strokeStyle = "rgba(184, 151, 78, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 260, 505);
    ctx.lineTo(W / 2 + 260, 505);
    ctx.stroke();

    ctx.fillStyle = "#5E574B";
    ctx.font = '400 22px "Geist", system-ui, sans-serif';
    ctx.fillText("has successfully satisfied every requirement of", W / 2, 560);

    ctx.fillStyle = "#1919B6";
    ctx.font = '700 44px "Geist", system-ui, sans-serif';
    const certLines = wrapText(ctx, data.title.toUpperCase(), W - 300);
    certLines.slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, 630 + i * 54));

    // Stats row
    const statsY = 760;
    const cols = Math.min(data.stats.length, 4);
    const colW = (W - 320) / Math.max(cols, 1);
    data.stats.slice(0, 4).forEach((s, i) => {
      const cx = 160 + colW * i + colW / 2;
      ctx.fillStyle = "#181612";
      ctx.font = '700 30px "Geist Mono", ui-monospace, monospace';
      ctx.fillText(s.value, cx, statsY);
      ctx.fillStyle = "#766F63";
      ctx.font = '500 15px "Geist", system-ui, sans-serif';
      ctx.fillText(s.label.toUpperCase(), cx, statsY + 32);
    });

    // Footer verification metadata
    ctx.strokeStyle = "rgba(24,22,18,0.1)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(150, 880);
    ctx.lineTo(W - 150, 880);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#766F63";
    ctx.font = '500 15px "Geist", system-ui, sans-serif';
    ctx.fillText("DATE ISSUED", 160, 922);
    ctx.fillStyle = "#181612";
    ctx.font = '600 20px "Geist Mono", ui-monospace, monospace';
    ctx.fillText(data.dateLabel, 160, 956);

    if (data.certificateCode) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#766F63";
      ctx.font = '500 15px "Geist", system-ui, sans-serif';
      ctx.fillText("CERTIFICATE ID", W - 160, 922);
      ctx.fillStyle = "#181612";
      ctx.font = '600 19px "Geist Mono", ui-monospace, monospace';
      ctx.fillText(data.certificateCode, W - 160, 956);
    }

    if (data.verificationUrl) {
      await drawQrCodePlate(ctx, data.verificationUrl, W / 2 - 54, 902, 108, true);
      ctx.textAlign = "center";
      ctx.fillStyle = "#766F63";
      ctx.font = '600 12px "Geist Mono", ui-monospace, monospace';
      ctx.fillText("SCAN TO VERIFY", W / 2, 1034);
    }
    return meta;
  }

  // 3. Outer subtle card border
  const pad = isWide ? 48 : 56;
  roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 36);
  ctx.strokeStyle = rule;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top accent bar
  const barGrad = ctx.createLinearGradient(pad, 0, W - pad, 0);
  barGrad.addColorStop(0, accent.c1);
  barGrad.addColorStop(1, accent.c2);
  ctx.fillStyle = barGrad;
  roundRect(ctx, pad + 36, pad, W - (pad + 36) * 2, 5, 3);
  ctx.fill();

  // Brand top-left & rarity pill top-right
  drawBrandMark(ctx, pad + 48, pad + 60, fg, isWide ? 1.0 : 1.1);

  ctx.font = `700 ${isWide ? 14 : 16}px "Geist Mono", ui-monospace, monospace`;
  ctx.textAlign = "right";
  const badgeText = data.badgeLabel.toUpperCase();
  const bw = ctx.measureText(badgeText).width + 36;
  roundRect(ctx, W - pad - 48 - bw, pad + 38, bw, 42, 21);
  ctx.fillStyle = surface;
  ctx.fill();
  ctx.strokeStyle = accent.c2;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = isLight ? accent.c1 : "#EAEAF5";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, W - pad - 48 - 18, pad + 60);

  if (isWide) {
    // Horizontal Landscape / LinkedIn composition
    const medalX = pad + 185;
    const medalY = H / 2 + 12;
    drawBadgeMedal(ctx, medalX, medalY, templateId === "linkedin" ? 84 : 108, accent, isLight);

    const textX = medalX + (templateId === "linkedin" ? 148 : 185);
    const maxW = W - textX - pad - 56;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = muted;
    ctx.font = `600 ${templateId === "linkedin" ? 16 : 19}px "Geist Mono", ui-monospace, monospace`;
    ctx.fillText(data.userName.toUpperCase(), textX, H * 0.31);

    ctx.fillStyle = fg;
    ctx.font = `700 ${templateId === "linkedin" ? 44 : 58}px "Geist", system-ui, sans-serif`;
    const titleLines = wrapText(ctx, data.title, maxW);
    titleLines.slice(0, 2).forEach((l, i) => {
      ctx.fillText(l, textX, H * 0.43 + i * (templateId === "linkedin" ? 52 : 66));
    });

    ctx.fillStyle = muted;
    ctx.font = `400 ${templateId === "linkedin" ? 20 : 25}px "Geist", system-ui, sans-serif`;
    const subLines = wrapText(ctx, data.subtitle, maxW);
    subLines.slice(0, 2).forEach((l, i) => {
      ctx.fillText(l, textX, H * 0.6 + i * (templateId === "linkedin" ? 28 : 34));
    });

    // Stats strip
    const stripY = H - pad - 96;
    const statCount = Math.min(data.stats.length, 3);
    const colW = Math.min(maxW / Math.max(statCount, 1), 240);
    data.stats.slice(0, statCount).forEach((s, i) => {
      const sx = textX + i * colW;
      ctx.fillStyle = fg;
      ctx.font = `700 ${templateId === "linkedin" ? 26 : 32}px "Geist Mono", ui-monospace, monospace`;
      ctx.fillText(s.value, sx, stripY + 12);
      ctx.fillStyle = muted;
      ctx.font = `500 ${templateId === "linkedin" ? 12 : 14}px "Geist", system-ui, sans-serif`;
      ctx.fillText(s.label.toUpperCase(), sx, stripY + 38);
    });
  } else {
    // Vertical (Story) & Square composition
    const centerX = W / 2;
    const medalY = isStory ? H * 0.31 : H * 0.3;
    const medalR = isStory ? 116 : 94;
    drawBadgeMedal(ctx, centerX, medalY, medalR, accent, isLight);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = isLight ? accent.c1 : accent.c2;
    ctx.font = `600 ${isStory ? 22 : 19}px "Geist Mono", ui-monospace, monospace`;
    ctx.fillText(data.userName.toUpperCase(), centerX, medalY + medalR + (isStory ? 110 : 80));

    ctx.fillStyle = fg;
    ctx.font = `700 ${isStory ? 74 : 58}px "Geist", system-ui, sans-serif`;
    const titleLines = wrapText(ctx, data.title, W - pad * 2 - 120);
    const titleStartY = medalY + medalR + (isStory ? 205 : 155);
    titleLines.slice(0, 2).forEach((l, i) => {
      ctx.fillText(l, centerX, titleStartY + i * (isStory ? 84 : 66));
    });

    ctx.fillStyle = muted;
    ctx.font = `400 ${isStory ? 30 : 25}px "Geist", system-ui, sans-serif`;
    const subLines = wrapText(ctx, data.subtitle, W - pad * 2 - 150);
    const subStartY = titleStartY + titleLines.slice(0, 2).length * (isStory ? 84 : 66) + 28;
    subLines.slice(0, 3).forEach((l, i) => {
      ctx.fillText(l, centerX, subStartY + i * (isStory ? 42 : 34));
    });

    // Stats box
    const stats = data.stats.slice(0, 3);
    if (stats.length > 0) {
      const boxW = W - pad * 2 - 96;
      const boxH = isStory ? 180 : 132;
      const boxX = pad + 48;
      const boxY = isStory ? H - pad - 420 : H - pad - 296;
      roundRect(ctx, boxX, boxY, boxW, boxH, 24);
      ctx.fillStyle = surface;
      ctx.fill();
      ctx.strokeStyle = rule;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const colW = boxW / stats.length;
      stats.forEach((s, i) => {
        const sx = boxX + colW * i + colW / 2;
        ctx.fillStyle = fg;
        ctx.font = `700 ${isStory ? 46 : 36}px "Geist Mono", ui-monospace, monospace`;
        ctx.fillText(s.value, sx, boxY + boxH * 0.48);
        ctx.fillStyle = muted;
        ctx.font = `500 ${isStory ? 18 : 14}px "Geist", system-ui, sans-serif`;
        ctx.fillText(s.label.toUpperCase(), sx, boxY + boxH * 0.74);
      });
    }
  }

  // Footer: date + optional scannable QR code (no raw URL text clutter!)
  ctx.fillStyle = muted;
  ctx.font = `500 ${isWide ? 14 : 16}px "Geist Mono", ui-monospace, monospace`;
  ctx.textAlign = "left";
  ctx.fillText(data.dateLabel, pad + 48, H - pad - 34);

  if (data.verificationUrl) {
    const qrSize = isStory ? 116 : isWide ? 88 : 96;
    const qrX = W - pad - 44 - qrSize;
    const qrY = H - pad - 48 - qrSize;
    await drawQrCodePlate(ctx, data.verificationUrl, qrX, qrY, qrSize, isLight);
    ctx.textAlign = "center";
    ctx.fillStyle = muted;
    ctx.font = `600 ${isWide ? 10 : 11}px "Geist Mono", ui-monospace, monospace`;
    ctx.fillText("SCAN TO VERIFY", qrX + qrSize / 2, qrY + qrSize + 18);
  } else if (data.certificateCode) {
    ctx.textAlign = "right";
    ctx.fillText(`ID: ${data.certificateCode}`, W - pad - 48, H - pad - 34);
  }

  return meta;
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png", 1.0));
}

export function downloadCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string
): void {
  const url = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".png") ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
