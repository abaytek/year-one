import type { ShareCardData } from "./achievement-card-renderer";

function esc(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Exports a crisp vector-quality PDF certificate or achievement card
 * using an isolated hidden print iframe (same proven pattern as journal-pdf.ts).
 */
export function exportCertificatePdf(data: ShareCardData): void {
  if (typeof window === "undefined") return;

  const isCert = data.kind === "certificate";
  const statsHtml = data.stats
    .slice(0, 4)
    .map(
      (s) => `
      <div class="stat">
        <div class="stat-val">${esc(s.value)}</div>
        <div class="stat-lbl">${esc(s.label)}</div>
      </div>`
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(data.title)} — Year One</title>
<style>
  @page { size: landscape; margin: 14mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: ${isCert ? "#FCF9F2" : "#0B0B10"};
    color: ${isCert ? "#181612" : "#F5F5F7"};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  .sheet {
    min-height: calc(100vh - 28mm);
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: center;
    text-align: center;
    padding: 42px 56px;
    border: ${isCert ? "3px solid #B8974E" : "1px solid rgba(139,92,246,0.45)"};
    outline: ${isCert ? "1px solid rgba(184,151,78,0.45)" : "none"};
    outline-offset: -10px;
    border-radius: ${isCert ? "4px" : "20px"};
    background: ${
      isCert
        ? "radial-gradient(circle at 50% 45%, #FFFFFF 0%, #FCF9F2 65%, #F2E9D5 100%)"
        : "linear-gradient(135deg, #090913 0%, #14142E 55%, #09090D 100%)"
    };
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.18em;
  }
  .dot {
    width: 10px; height: 10px; border-radius: 50%;
    background: #629543;
    display: inline-block;
  }
  .eyebrow {
    margin-top: 14px;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    letter-spacing: 0.2em;
    color: ${isCert ? "#8C6D2E" : "#A78BFA"};
    text-transform: uppercase;
  }
  .seal {
    width: 72px; height: 72px; border-radius: 50%;
    margin: 22px auto 0;
    background: linear-gradient(135deg, #B45309 0%, #D97706 52%, #FBBF24 100%);
    display: flex; align-items: center; justify-content: center;
    color: #fff; font-size: 32px; font-weight: 700;
    border: 3px solid rgba(255,255,255,0.6);
  }
  .lead {
    margin-top: 22px;
    font-size: 16px;
    color: ${isCert ? "#5E574B" : "#A1A1B5"};
    font-family: ${isCert ? "Georgia, serif" : "inherit"};
  }
  .name {
    margin: 10px 0 0;
    font-size: 40px;
    font-weight: 700;
    font-family: ${isCert ? "Georgia, serif" : "inherit"};
    padding-bottom: 10px;
    border-bottom: 2px solid ${isCert ? "rgba(184,151,78,0.5)" : "rgba(139,92,246,0.4)"};
    min-width: 340px;
  }
  .title {
    margin: 20px 0 8px;
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: ${isCert ? "#1919B6" : "#F5F5F7"};
  }
  .subtitle {
    margin: 0;
    font-size: 14px;
    color: ${isCert ? "#645D50" : "#A1A1B5"};
    max-width: 600px;
  }
  .stats {
    display: flex;
    justify-content: center;
    gap: 44px;
    margin-top: 28px;
  }
  .stat-val {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 22px;
    font-weight: 700;
  }
  .stat-lbl {
    margin-top: 4px;
    font-size: 10px;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: ${isCert ? "#766F63" : "#8E8EA3"};
  }
  .footer {
    width: 100%;
    margin-top: 30px;
    padding-top: 16px;
    border-top: 1px solid ${isCert ? "rgba(24,22,18,0.12)" : "rgba(255,255,255,0.12)"};
    display: flex;
    justify-content: space-between;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 11px;
    color: ${isCert ? "#6E675A" : "#8E8EA3"};
  }
</style>
</head>
<body>
  <div class="sheet">
    <div>
      <div class="brand"><span class="dot"></span>Year One</div>
      <div class="eyebrow">${esc(data.badgeLabel)}</div>
      <div class="seal">&#10022;</div>
    </div>
    <div>
      <div class="lead">${isCert ? "This certifies that" : "Awarded to"}</div>
      <div class="name">${esc(data.userName)}</div>
      <h1 class="title">${esc(data.title)}</h1>
      <p class="subtitle">${esc(data.subtitle)}</p>
      <div class="stats">${statsHtml}</div>
    </div>
    <div class="footer">
      <span>Issued: ${esc(data.dateLabel)}</span>
      <span>${esc(data.certificateCode ? `ID: ${data.certificateCode}` : "Year One Verified")}</span>
      <span>${esc(data.verificationUrl || "")}</span>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    if (iframe.contentWindow) {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 800);
  };

  iframe.onload = triggerPrint;
  window.setTimeout(triggerPrint, 450);
}
