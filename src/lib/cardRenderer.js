/**
 * Khulna Mail News Photo Card & Quote Card Renderer (1080 x 1296 native Canvas).
 * Matches the master Image 1 (blank layout) and Image 2 (filled news card) design.
 */
import { convertUnicodeToBijoy } from "@/lib/bijoyConverter";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1296;
export const CARD_HEIGHT_NO_AD = 1056;

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function resolveFontAndText(rawText, fontKey, sutonnyInstalled) {
  const text = String(rawText || "");
  if (fontKey === "SutonnyMJ") {
    if (sutonnyInstalled) {
      return {
        text: convertUnicodeToBijoy(text),
        fontFamily: '"SutonnyMJ", "Noto Serif Bengali", sans-serif',
        usedFallback: false,
      };
    }
    return {
      text,
      fontFamily: '"Noto Serif Bengali", "Hind Siliguri", serif',
      usedFallback: true,
    };
  }

  const familyMap = {
    "Hind Siliguri": '"Hind Siliguri", "Noto Sans Bengali", sans-serif',
    "Noto Serif Bengali": '"Noto Serif Bengali", "Tiro Bangla", serif',
    "Noto Sans Bengali": '"Noto Sans Bengali", "Hind Siliguri", sans-serif',
    "Tiro Bangla": '"Tiro Bangla", "Noto Serif Bengali", serif',
    "Baloo Da 2": '"Baloo Da 2", "Hind Siliguri", sans-serif',
    "Anek Bangla": '"Anek Bangla", "Hind Siliguri", sans-serif',
    "Mina": '"Mina", "Hind Siliguri", sans-serif',
    "Galada": '"Galada", "Noto Serif Bengali", cursive',
  };
  return {
    text,
    fontFamily: familyMap[fontKey] || '"Hind Siliguri", sans-serif',
    usedFallback: false,
  };
}

function wrapStyledLines(ctx, rawText, maxWidth, defaultColor, highlightColor, twoToneEnabled) {
  const paragraphs = String(rawText || "").split(/\r?\n/);
  const lines = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    const segments = [];
    const regex = /\*([^*]+)\*/g;
    let lastIdx = 0;
    let match;
    let hasExplicitAsterisks = false;
    while ((match = regex.exec(trimmed)) !== null) {
      hasExplicitAsterisks = true;
      if (match.index > lastIdx) {
        segments.push({ text: trimmed.slice(lastIdx, match.index), explicitHighlight: false });
      }
      segments.push({ text: match[1], explicitHighlight: true });
      lastIdx = regex.lastIndex;
    }
    if (lastIdx < trimmed.length) {
      segments.push({ text: trimmed.slice(lastIdx), explicitHighlight: false });
    }

    const tokens = [];
    for (const seg of segments) {
      const words = seg.text.split(/\s+/).filter(Boolean);
      for (const w of words) {
        tokens.push({ word: w, explicitHighlight: seg.explicitHighlight });
      }
    }

    let currentTokens = [];
    for (const tok of tokens) {
      const testLine = currentTokens.map((t) => t.word).concat(tok.word).join(" ");
      if (currentTokens.length > 0 && ctx.measureText(testLine).width > maxWidth) {
        lines.push({ tokens: currentTokens, hasExplicitAsterisks });
        currentTokens = [tok];
      } else {
        currentTokens.push(tok);
      }
    }
    if (currentTokens.length > 0) {
      lines.push({ tokens: currentTokens, hasExplicitAsterisks });
    }
  }

  const totalLines = lines.length;
  const anyExplicit = lines.some((l) => l.hasExplicitAsterisks);
  const splitStartLine = totalLines >= 2 ? Math.ceil(totalLines / 2) : totalLines;

  return lines.map((line, lineIdx) => {
    const autoRedLine = twoToneEnabled && !anyExplicit && lineIdx >= splitStartLine;
    return line.tokens.map((tok) => ({
      word: tok.word,
      color: tok.explicitHighlight || autoRedLine ? highlightColor : defaultColor,
    }));
  });
}

function drawCalendarIcon(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 48;
  ctx.scale(s, s);

  const red = "#E11D25";
  ctx.strokeStyle = red;
  ctx.fillStyle = red;
  ctx.lineWidth = 3.2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  roundedRectPath(ctx, 4, 8, 40, 36, 6);
  ctx.stroke();

  // Solid red header band
  roundedRectPath(ctx, 4, 8, 40, 12, 4);
  ctx.fill();

  // Top calendar rings
  ctx.beginPath();
  ctx.moveTo(14, 3);
  ctx.lineTo(14, 11);
  ctx.moveTo(34, 3);
  ctx.lineTo(34, 11);
  ctx.stroke();

  // Grid dots
  const cols = [11, 19, 27, 34];
  const rows = [25, 33];
  for (const ry of rows) {
    for (const cx of cols) {
      ctx.fillRect(cx, ry, 4.2, 4.2);
    }
  }
  ctx.restore();
}

function drawGlobeIcon(ctx, cx, cy, r, strokeColor) {
  ctx.save();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.6, r * 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, cy, r * 0.48, r, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx - r * 0.85, cy - r * 0.45);
  ctx.lineTo(cx + r * 0.85, cy - r * 0.45);
  ctx.moveTo(cx - r * 0.85, cy + r * 0.45);
  ctx.lineTo(cx + r * 0.85, cy + r * 0.45);
  ctx.stroke();
  ctx.restore();
}

function drawHeader(ctx, state, assets, sutonnyInstalled) {
  // Draw extracted master header (logo, tagline, dotted world map, Martyrs' Memorial, curved green/red ribbon)
  if (assets.templateHeader && assets.templateHeader.complete && assets.templateHeader.naturalWidth > 0) {
    ctx.drawImage(assets.templateHeader, 0, 0, CARD_WIDTH, 278);
  }

  // Dynamic running Date Block at top-right (red calendar icon + crimson divider + dark text)
  const dateLine1 = (state.dateLine1 || "").trim();
  const dateLine2 = state.showWeekday ? (state.dateLine2 || "").trim() : "";
  if (dateLine1 || dateLine2) {
    const d1 = resolveFontAndText(dateLine1, state.dateFont, sutonnyInstalled);
    const d2 = resolveFontAndText(dateLine2, state.dateFont, sutonnyInstalled);

    drawCalendarIcon(ctx, 814, 62, 46);

    ctx.fillStyle = "#DC2626";
    ctx.fillRect(872, 58, 3, 64);

    ctx.save();
    ctx.fillStyle = "#111827";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    if (d1.text && d2.text) {
      ctx.font = `700 25px ${d1.fontFamily}`;
      ctx.fillText(d1.text, 886, 58, 178);
      ctx.font = `600 23px ${d2.fontFamily}`;
      ctx.fillStyle = "#1F2937";
      ctx.fillText(d2.text, 886, 92, 178);
    } else {
      const single = d1.text || d2.text;
      const singleFamily = d1.text ? d1.fontFamily : d2.fontFamily;
      ctx.font = `700 26px ${singleFamily}`;
      ctx.fillText(single, 886, 74, 178);
    }
    ctx.restore();
  }
}

function drawEmptyPhotoPlaceholder(ctx, boxX, boxY, boxW, boxH) {
  ctx.fillStyle = "#D0D9E8";
  ctx.fillRect(boxX, boxY, boxW, boxH);

  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2;
  const iconW = Math.min(200, boxW * 0.42);
  const iconH = Math.round(iconW * 0.72);
  const ix = cx - iconW / 2;
  const iy = cy - iconH / 2;

  ctx.save();
  ctx.strokeStyle = "#6B7280";
  ctx.fillStyle = "#6B7280";
  ctx.lineWidth = Math.max(5, iconW * 0.045);
  ctx.lineJoin = "round";
  roundedRectPath(ctx, ix, iy, iconW, iconH, iconW * 0.1);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(ix + iconW * 0.72, iy + iconH * 0.32, iconW * 0.095, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(ix + iconW * 0.12, iy + iconH * 0.82);
  ctx.lineTo(ix + iconW * 0.40, iy + iconH * 0.44);
  ctx.lineTo(ix + iconW * 0.58, iy + iconH * 0.65);
  ctx.lineTo(ix + iconW * 0.72, iy + iconH * 0.50);
  ctx.lineTo(ix + iconW * 0.88, iy + iconH * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCoverImage(ctx, img, boxX, boxY, boxW, boxH, zoomPct, offsetX, offsetY, fitMode = "contain") {
  if (!img || !img.complete || img.naturalWidth === 0) {
    drawEmptyPhotoPlaceholder(ctx, boxX, boxY, boxW, boxH);
    return;
  }
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  if (fitMode === "contain") {
    const pad = 30;
    const bgScale = Math.max((boxW + pad * 2) / iw, (boxH + pad * 2) / ih);
    const bgW = iw * bgScale;
    const bgH = ih * bgScale;
    const bgX = boxX - pad + ((boxW + pad * 2) - bgW) / 2;
    const bgY = boxY - pad + ((boxH + pad * 2) - bgH) / 2;

    ctx.save();
    ctx.filter = "blur(22px)";
    ctx.drawImage(img, bgX, bgY, bgW, bgH);
    ctx.restore();

    ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
    ctx.fillRect(boxX, boxY, boxW, boxH);
  }

  const baseScale =
    fitMode === "cover"
      ? Math.max(boxW / iw, boxH / ih)
      : Math.min(boxW / iw, boxH / ih);
  const scale = baseScale * (zoomPct / 100);
  const drawW = iw * scale;
  const drawH = ih * scale;
  const dx = boxX + (boxW - drawW) / 2 + offsetX;
  const dy = boxY + (boxH - drawH) / 2 + offsetY;
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function drawSubHeadlineCapsule(ctx, state, sutonnyInstalled, capsuleY) {
  const capX = 56;
  const capW = CARD_WIDTH - 112;
  const capH = 56;
  const capR = 28;

  ctx.save();
  roundedRectPath(ctx, capX, capsuleY, capW, capH, capR);
  const grad = ctx.createLinearGradient(capX, capsuleY, capX, capsuleY + capH);
  grad.addColorStop(0, "#ECEFF4");
  grad.addColorStop(1, "#E2E7EE");
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "#C2CBD6";
  ctx.stroke();

  const subTrimmed = String(state.subHeadline || "").trim();
  if (subTrimmed) {
    const subInfo = resolveFontAndText(subTrimmed, state.subFont, sutonnyInstalled);
    const subSize = Math.max(18, Math.min(44, Number(state.subFontSize) || 34));
    ctx.font = `700 ${subSize}px ${subInfo.fontFamily}`;
    ctx.fillStyle = state.subColor || "#111827";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(subInfo.text, CARD_WIDTH / 2, capsuleY + capH / 2 + 1, capW - 44);
  }
  ctx.restore();
}

function drawFooterSwooshOnly(ctx, footerTop) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, footerTop - 22);
  ctx.quadraticCurveTo(280, footerTop - 6, 620, footerTop + 2);
  ctx.lineTo(1080, footerTop - 20);
  ctx.lineTo(1080, footerTop + 8);
  ctx.lineTo(0, footerTop + 8);
  ctx.closePath();
  ctx.fillStyle = "#F00507";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, footerTop - 10);
  ctx.quadraticCurveTo(320, footerTop - 1, 680, footerTop + 3);
  ctx.quadraticCurveTo(900, footerTop - 2, 1080, footerTop - 12);
  ctx.lineTo(1080, footerTop + 10);
  ctx.lineTo(0, footerTop + 10);
  ctx.closePath();
  ctx.fillStyle = "#04820C";
  ctx.fill();
  ctx.restore();
}

function drawPromoOrAdBanner(ctx, state, assets, cardHeight) {
  const footerTop = cardHeight - 92;

  if (state.selectedAdId === "none") {
    drawFooterSwooshOnly(ctx, footerTop);
    return;
  }

  if (state.selectedAdId === "default") {
    const bannerY = 951;
    const bannerH = 254;
    if (assets.templateBottomBanner && assets.templateBottomBanner.complete && assets.templateBottomBanner.naturalWidth > 0) {
      ctx.drawImage(assets.templateBottomBanner, 0, bannerY, CARD_WIDTH, bannerH);
    }
    return;
  }

  if (
    assets.customAdImg &&
    assets.customAdImg.complete &&
    assets.customAdImg.naturalWidth > 0
  ) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 956, CARD_WIDTH, 224);
    ctx.clip();
    drawCoverImage(ctx, assets.customAdImg, 0, 956, CARD_WIDTH, 224, 100, 0, 0, "contain");
    ctx.restore();
  }

  drawFooterSwooshOnly(ctx, footerTop);
}

function drawFooter(ctx, state, sutonnyInstalled, cardHeight) {
  const footerTop = cardHeight - 92;
  ctx.save();
  // Solid green footer bar matching the reference Night Bridge bottom (#035A15)
  ctx.fillStyle = "#035A15";
  ctx.fillRect(0, footerTop, CARD_WIDTH, cardHeight - footerTop);

  const cy = footerTop + 46;

  // 1. Facebook circle
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(92, cy, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#035A15";
  ctx.font = "900 28px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("f", 93, cy + 3);

  // 2. YouTube circle
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(154, cy, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#035A15";
  ctx.beginPath();
  ctx.moveTo(148, cy - 8);
  ctx.lineTo(164, cy);
  ctx.lineTo(148, cy + 8);
  ctx.closePath();
  ctx.fill();

  // 3. Globe circle
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(216, cy, 21, 0, Math.PI * 2);
  ctx.fill();
  drawGlobeIcon(ctx, 216, cy, 14, "#035A15");

  // Vertical divider + handle / website URL
  const handleText = String(state.footerHandle || "").trim() || String(state.websiteUrl || "").trim();
  if (handleText) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.fillRect(256, cy - 22, 2.5, 44);

    const handleInfo = resolveFontAndText(handleText, state.urlFont, sutonnyInstalled);
    const handleSize = Math.max(18, Math.min(32, Number(state.urlFontSize) || 26));
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `600 ${handleSize}px ${handleInfo.fontFamily}`;
    ctx.fillText(handleInfo.text, 272, cy + 1, 290);
  }

  // Right divider + updated tagline ("— সত্যের সন্ধানে সাথে থাকুন, পাশে রাখুন —")
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fillRect(574, cy - 22, 2.5, 44);

  ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
  ctx.fillRect(592, cy - 1, 30, 2);
  ctx.fillRect(1022, cy - 1, 30, 2);

  ctx.fillStyle = "#FFFFFF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '600 24px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.fillText("সত্যের সন্ধানে সাথে থাকুন, পাশে রাখুন", 822, cy + 1, 385);
  ctx.restore();
}

function renderNewsCard(ctx, state, assets, sutonnyInstalled) {
  // 1. Exact News Photo Frame matching reference card (20, 202, 1040 x 433)
  const photoX = 20;
  const photoY = 202;
  const photoW = 1040;
  const photoH = 433;
  const radius = 24;

  ctx.save();
  ctx.shadowColor = "rgba(15, 23, 42, 0.12)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 3;
  roundedRectPath(ctx, photoX, photoY, photoW, photoH, radius);
  ctx.fillStyle = "#D0D9E8";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundedRectPath(ctx, photoX, photoY, photoW, photoH, radius);
  ctx.clip();
  drawCoverImage(
    ctx,
    assets.photoImg,
    photoX,
    photoY,
    photoW,
    photoH,
    state.zoom,
    state.offsetX,
    state.offsetY,
    state.photoFitMode || "contain"
  );
  ctx.restore();

  // Crisp white ring separating photo from curved top-right ribbon + refined green border
  roundedRectPath(ctx, photoX - 2, photoY - 2, photoW + 4, photoH + 4, radius + 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#FFFFFF";
  ctx.stroke();

  roundedRectPath(ctx, photoX, photoY, photoW, photoH, radius);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#1B8A5A";
  ctx.stroke();

  // 2. Sub-headline Rounded Grey Capsule
  drawSubHeadlineCapsule(ctx, state, sutonnyInstalled, 652);

  // 3. Main Headline Zone + Vertical Red Accent Bar
  const zoneTop = 720;
  const zoneBottom = 940;
  const hlTrimmed = String(state.headline || "").trim();

  if (!hlTrimmed) {
    // Blank layout: draw vertical red bar slot
    ctx.fillStyle = "#E10101";
    ctx.fillRect(35, 726, 13, Math.min(210, zoneBottom - 726));
    return;
  }

  const hlInfo = resolveFontAndText(hlTrimmed, state.headlineFont, sutonnyInstalled);
  const hlSize = Math.max(28, Math.min(96, Number(state.headlineFontSize) || 72));
  const hlFont = `800 ${hlSize}px ${hlInfo.fontFamily}`;

  ctx.save();
  ctx.font = hlFont;
  const maxTextW = 955;
  const lines = wrapStyledLines(
    ctx,
    hlInfo.text,
    maxTextW,
    state.headlineColor || "#0A0A0A",
    state.highlightColor || "#E10101",
    state.twoToneEnabled !== false
  );

  const lineHeight = Math.round(hlSize * 1.18);
  const blockHeight = lines.length * lineHeight;
  const availableH = Math.max(blockHeight, zoneBottom - zoneTop);
  const startY = zoneTop + Math.max(0, Math.round((availableH - blockHeight) / 2));

  const barTop = startY + Math.round(hlSize * 0.10);
  const barH = Math.max(hlSize * 0.85, blockHeight - Math.round(hlSize * 0.22));
  ctx.fillStyle = "#E10101";
  ctx.fillRect(35, barTop, 13, barH);

  const textCenterX = 552;
  ctx.textBaseline = "top";
  for (let i = 0; i < lines.length; i++) {
    const tokens = lines[i];
    const lineY = startY + i * lineHeight;
    const spaceW = ctx.measureText(" ").width;
    const wordWidths = tokens.map((t) => ctx.measureText(t.word).width);
    const totalW =
      wordWidths.reduce((a, b) => a + b, 0) + Math.max(0, tokens.length - 1) * spaceW;
    const scaleFit = totalW > maxTextW ? maxTextW / totalW : 1;

    ctx.save();
    let drawX = textCenterX - (totalW * scaleFit) / 2;
    if (scaleFit < 1) {
      ctx.translate(drawX, lineY);
      ctx.scale(scaleFit, 1);
      drawX = 0;
    }
    ctx.textAlign = "left";
    let curX = drawX;
    for (let j = 0; j < tokens.length; j++) {
      ctx.fillStyle = tokens[j].color;
      ctx.fillText(tokens[j].word, curX, scaleFit < 1 ? 0 : lineY);
      curX += wordWidths[j] + spaceW;
    }
    ctx.restore();
  }
  ctx.restore();
}

function renderQuoteCard(ctx, state, assets, sutonnyInstalled) {
  const panelX = 20;
  const panelY = 202;
  const panelW = CARD_WIDTH - 40;
  const panelBottom = 940;
  const panelH = panelBottom - panelY;

  ctx.save();
  roundedRectPath(ctx, panelX, panelY, panelW, panelH, 26);
  const bgGrad = ctx.createLinearGradient(panelX, panelY, panelX, panelY + panelH);
  bgGrad.addColorStop(0, "#F8FAFC");
  bgGrad.addColorStop(1, "#F1F5F9");
  ctx.fillStyle = bgGrad;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#1B8A5A";
  ctx.stroke();

  roundedRectPath(ctx, panelX, panelY, panelW, 10, 5);
  const stripeGrad = ctx.createLinearGradient(panelX, 0, panelX + panelW, 0);
  stripeGrad.addColorStop(0, "#048713");
  stripeGrad.addColorStop(0.5, "#048713");
  stripeGrad.addColorStop(0.5, "#E10101");
  stripeGrad.addColorStop(1, "#E10101");
  ctx.fillStyle = stripeGrad;
  ctx.fill();
  ctx.restore();

  const hlTrimmed = String(state.headline || "").trim();
  if (hlTrimmed) {
    ctx.save();
    ctx.fillStyle = "rgba(200, 16, 46, 0.14)";
    ctx.font = "900 170px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("“", panelX + 34, panelY + 34);
    ctx.restore();
  }

  let quoteStartY = panelY + 64;
  const subTrimmed = String(state.subHeadline || "").trim();
  if (subTrimmed) {
    const subInfo = resolveFontAndText(subTrimmed, state.subFont, sutonnyInstalled);
    const subSize = Math.max(18, Math.min(44, Number(state.subFontSize) || 30));
    ctx.save();
    ctx.font = `700 ${subSize}px ${subInfo.fontFamily}`;
    ctx.fillStyle = state.subColor || "#0E7117";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(subInfo.text, CARD_WIDTH / 2, quoteStartY, panelW - 100);
    ctx.restore();
    quoteStartY += Math.round(subSize * 1.45);
  }

  const avatarR = 104;
  const avatarCx = 198;
  const avatarCy = panelY + panelH - 126;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 6, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#DC2626";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.clip();
  drawCoverImage(
    ctx,
    assets.photoImg,
    avatarCx - avatarR,
    avatarCy - avatarR,
    avatarR * 2,
    avatarR * 2,
    state.zoom,
    state.offsetX,
    state.offsetY,
    state.photoFitMode || "contain"
  );
  ctx.restore();

  const speakerName = String(state.speakerName || "").trim();
  const speakerTitle = String(state.speakerTitle || "").trim();
  if (speakerName || speakerTitle) {
    ctx.save();
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    if (speakerName) {
      ctx.fillStyle = "#04640E";
      ctx.font = '800 38px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.fillText(speakerName, avatarCx + avatarR + 34, avatarCy - 22, panelW - (avatarR * 2 + 125));
    }
    if (speakerTitle) {
      ctx.fillStyle = "#475569";
      ctx.font = '600 26px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.fillText(speakerTitle, avatarCx + avatarR + 34, avatarCy + 24, panelW - (avatarR * 2 + 125));
    }
    if (speakerName && speakerTitle) {
      ctx.fillStyle = "#DC2626";
      ctx.fillRect(avatarCx + avatarR + 34, avatarCy - 1, 90, 4);
    }
    ctx.restore();
  }

  const quoteBottom = avatarCy - avatarR - 20;
  if (hlTrimmed) {
    const hlInfo = resolveFontAndText(hlTrimmed, state.headlineFont, sutonnyInstalled);
    const hlSize = Math.max(28, Math.min(80, Number(state.headlineFontSize) || 54));
    ctx.save();
    ctx.font = `700 ${hlSize}px ${hlInfo.fontFamily}`;
    const lines = wrapStyledLines(
      ctx,
      hlInfo.text,
      panelW - 110,
      state.headlineColor || "#0F172A",
      state.highlightColor || "#DC2626",
      state.twoToneEnabled !== false
    );
    const lineHeight = Math.round(hlSize * 1.24);
    const blockH = lines.length * lineHeight;
    const availH = Math.max(blockH, quoteBottom - quoteStartY);
    const startY = quoteStartY + Math.max(0, Math.round((availH - blockH) / 2));

    ctx.textBaseline = "top";
    for (let i = 0; i < lines.length; i++) {
      const tokens = lines[i];
      const lineY = startY + i * lineHeight;
      const spaceW = ctx.measureText(" ").width;
      const widths = tokens.map((t) => ctx.measureText(t.word).width);
      const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, tokens.length - 1) * spaceW;
      let curX = CARD_WIDTH / 2 - totalW / 2;
      ctx.textAlign = "left";
      for (let j = 0; j < tokens.length; j++) {
        ctx.fillStyle = tokens[j].color;
        ctx.fillText(tokens[j].word, curX, lineY);
        curX += widths[j] + spaceW;
      }
    }
    ctx.restore();
  }
}

export function renderCard(canvas, state, assets, sutonnyInstalled) {
  if (!canvas) return { usedSutonnyFallback: false };
  const cardHeight = state.selectedAdId === "none" ? CARD_HEIGHT_NO_AD : CARD_HEIGHT;
  if (canvas.width !== CARD_WIDTH) canvas.width = CARD_WIDTH;
  if (canvas.height !== cardHeight) canvas.height = cardHeight;

  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, CARD_WIDTH, cardHeight);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, CARD_WIDTH, cardHeight);

  drawHeader(ctx, state, assets, sutonnyInstalled);

  if (state.mode === "quote") {
    renderQuoteCard(ctx, state, assets, sutonnyInstalled);
  } else {
    renderNewsCard(ctx, state, assets, sutonnyInstalled);
  }

  drawPromoOrAdBanner(ctx, state, assets, cardHeight);
  drawFooter(ctx, state, sutonnyInstalled, cardHeight);

  const anySutonnySelected =
    state.subFont === "SutonnyMJ" ||
    state.headlineFont === "SutonnyMJ" ||
    state.urlFont === "SutonnyMJ" ||
    state.dateFont === "SutonnyMJ";

  return {
    usedSutonnyFallback: anySutonnySelected && !sutonnyInstalled,
  };
}
