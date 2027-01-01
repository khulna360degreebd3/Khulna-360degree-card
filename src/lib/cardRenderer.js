/**
 * KHULNA 360degree News Photo Card & Video Card Renderer (1080 x 1080 native Canvas, 1080 x 1200 with custom ad).
 */
import { convertUnicodeToBijoy } from "@/lib/bijoyConverter";
import { getFontSpec } from "@/lib/banglaFonts";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT_NO_AD = 1080;
export const CARD_HEIGHT = 1200;

function hexToRgba(hex, opacityPct) {
  const raw = String(hex || "").trim().replace(/^#/, "");
  let r = 0;
  let g = 0;
  let b = 0;
  if (/^[0-9a-fA-F]{6}$/.test(raw)) {
    r = parseInt(raw.slice(0, 2), 16);
    g = parseInt(raw.slice(2, 4), 16);
    b = parseInt(raw.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    r = parseInt(raw[0] + raw[0], 16);
    g = parseInt(raw[1] + raw[1], 16);
    b = parseInt(raw[2] + raw[2], 16);
  }
  const alpha = Math.max(0, Math.min(1, Number(opacityPct ?? 55) / 100));
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

function applyHeadlineShadow(ctx, state) {
  if (state.headlineShadowEnabled === false) {
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    return;
  }
  ctx.shadowColor = hexToRgba(
    state.headlineShadowColor || "#000000",
    state.headlineShadowOpacity ?? 55
  );
  ctx.shadowBlur = Math.max(0, Math.min(35, Number(state.headlineShadowBlur ?? 8)));
  ctx.shadowOffsetX = Math.max(-20, Math.min(20, Number(state.headlineShadowOffsetX ?? 0)));
  ctx.shadowOffsetY = Math.max(-20, Math.min(20, Number(state.headlineShadowOffsetY ?? 3)));
}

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
        headlineWeight: 700,
        subWeight: 700,
        dateWeight: 700,
        urlWeight: 400,
        usedFallback: false,
      };
    }
    return {
      text,
      fontFamily: '"Noto Serif Bengali", "Hind Siliguri", serif',
      headlineWeight: 800,
      subWeight: 700,
      dateWeight: 700,
      urlWeight: 600,
      usedFallback: true,
    };
  }

  const spec = getFontSpec(fontKey);
  return {
    text,
    fontFamily: spec.cssFamily,
    headlineWeight: spec.headlineWeight,
    subWeight: spec.subWeight,
    dateWeight: spec.dateWeight,
    urlWeight: spec.urlWeight,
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

function drawTopRightDateRibbon(ctx, state, sutonnyInstalled) {
  const dateLine1 = (state.dateLine1 || "").trim();
  const dateLine2 = state.showWeekday ? (state.dateLine2 || "").trim() : "";
  if (!dateLine1 && !dateLine2) return;

  const d1 = resolveFontAndText(dateLine1, state.dateFont, sutonnyInstalled);
  const d2 = resolveFontAndText(dateLine2, state.dateFont, sutonnyInstalled);
  const twoLines = Boolean(d1.text && d2.text);

  ctx.save();
  let textWidth = 0;
  if (twoLines) {
    ctx.font = `${d1.dateWeight} 26px ${d1.fontFamily}`;
    const w1 = ctx.measureText(d1.text).width;
    ctx.font = `${Math.min(600, d2.dateWeight)} 21px ${d2.fontFamily}`;
    const w2 = ctx.measureText(d2.text).width;
    textWidth = Math.max(w1, w2);
  } else {
    const singleInfo = d1.text ? d1 : d2;
    const singleText = d1.text || d2.text;
    ctx.font = `${singleInfo.dateWeight} 28px ${singleInfo.fontFamily}`;
    textWidth = ctx.measureText(singleText).width;
  }

  const stripY = twoLines ? 22 : 26;
  const stripH = twoLines ? 74 : 56;
  const stripW = Math.min(540, Math.max(330, Math.round(textWidth + 145)));
  const stripX = CARD_WIDTH - stripW;

  // Image 3's silver-grey horizontal fade ribbon flush to the right edge
  const grad = ctx.createLinearGradient(stripX, 0, CARD_WIDTH, 0);
  grad.addColorStop(0.0, "rgba(235, 238, 242, 0.0)");
  grad.addColorStop(0.15, "rgba(235, 238, 242, 0.45)");
  grad.addColorStop(0.38, "rgba(235, 238, 242, 0.90)");
  grad.addColorStop(1.0, "rgba(226, 229, 234, 0.95)");

  ctx.fillStyle = grad;
  ctx.fillRect(stripX, stripY, stripW, stripH);

  ctx.fillStyle = "#111111";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";

  if (twoLines) {
    ctx.font = `${d1.dateWeight} 26px ${d1.fontFamily}`;
    ctx.fillText(d1.text, CARD_WIDTH - 28, stripY + 25, stripW - 85);
    ctx.font = `${Math.min(600, d2.dateWeight)} 21px ${d2.fontFamily}`;
    ctx.fillStyle = "#262626";
    ctx.fillText(d2.text, CARD_WIDTH - 28, stripY + 53, stripW - 85);
  } else {
    const singleInfo = d1.text ? d1 : d2;
    const singleText = d1.text || d2.text;
    ctx.font = `${singleInfo.dateWeight} 28px ${singleInfo.fontFamily}`;
    ctx.fillText(singleText, CARD_WIDTH - 28, stripY + stripH / 2 + 1, stripW - 85);
  }
  ctx.restore();
}

function drawTopLeftLogo(ctx, assets) {
  const logo = assets.brandLogo;
  if (!logo || !logo.complete || logo.naturalWidth === 0) return;

  const logoW = 228;
  const logoH = Math.round(logoW * (logo.naturalHeight / logo.naturalWidth));
  const logoX = 22;
  const logoY = 14;

  ctx.save();
  ctx.drawImage(logo, logoX, logoY, logoW, logoH);
  ctx.restore();
}

function drawRedNewsBackground(ctx, topY, height, bgImg) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, topY, CARD_WIDTH, height);
  ctx.clip();

  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const iw = bgImg.naturalWidth;
    const ih = bgImg.naturalHeight;
    const scale = Math.max(CARD_WIDTH / iw, height / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const dx = (CARD_WIDTH - drawW) / 2;
    const dy = topY + (height - drawH) / 2;
    ctx.drawImage(bgImg, dx, dy, drawW, drawH);
  } else {
    // Rich broadcast-news crimson/red gradient fallback while loading
    const baseGrad = ctx.createLinearGradient(0, topY, CARD_WIDTH, topY + height);
    baseGrad.addColorStop(0.0, "#B30005");
    baseGrad.addColorStop(0.45, "#D9030A");
    baseGrad.addColorStop(1.0, "#8D0004");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, topY, CARD_WIDTH, height);

    // Subtle vertical pinstripe texture (stronger on left/center like Image 1)
    for (let x = 0; x < CARD_WIDTH; x += 12) {
      const fade = Math.max(0.25, 1 - (x / CARD_WIDTH) * 0.65);
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.06 * fade).toFixed(3)})`;
      ctx.fillRect(x, topY, 4, height);
      ctx.fillStyle = `rgba(255, 255, 255, ${(0.03 * fade).toFixed(3)})`;
      ctx.fillRect(x + 4, topY, 4, height);
    }

    // Right-side concentric radar / globe curves watermark
    const arcCx = CARD_WIDTH - 40;
    const arcCy = topY + height * 0.55;
    const radii = [120, 190, 260, 340, 420];
    ctx.strokeStyle = "rgba(255, 80, 80, 0.14)";
    ctx.lineWidth = 2;
    for (const r of radii) {
      ctx.beginPath();
      ctx.arc(arcCx, arcCy, r, Math.PI * 0.72, Math.PI * 1.48);
      ctx.stroke();
    }

    // Soft luminous red arc swoosh & glowing bokeh highlights on the right side
    const glow = ctx.createRadialGradient(
      CARD_WIDTH - 110,
      topY + height * 0.52,
      18,
      CARD_WIDTH - 110,
      topY + height * 0.52,
      270
    );
    glow.addColorStop(0.0, "rgba(255, 65, 65, 0.24)");
    glow.addColorStop(0.55, "rgba(220, 15, 20, 0.10)");
    glow.addColorStop(1.0, "rgba(141, 0, 4, 0.0)");
    ctx.fillStyle = glow;
    ctx.fillRect(CARD_WIDTH - 420, topY, 420, height);

    ctx.strokeStyle = "rgba(255, 160, 160, 0.18)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(CARD_WIDTH - 20, topY + height * 0.78, 225, Math.PI * 0.92, Math.PI * 1.44);
    ctx.stroke();

    const bokehSpots = [
      { x: 960, y: topY + height * 0.28, r: 10, a: 0.16 },
      { x: 1018, y: topY + height * 0.44, r: 16, a: 0.14 },
      { x: 912, y: topY + height * 0.56, r: 7, a: 0.18 },
      { x: 982, y: topY + height * 0.68, r: 13, a: 0.12 },
    ];
    for (const spot of bokehSpots) {
      ctx.fillStyle = `rgba(255, 190, 190, ${spot.a})`;
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, spot.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle top highlight hairline separating photo and red panel
  if (topY > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillRect(0, topY, CARD_WIDTH, 2);
  }
  ctx.restore();
}

function drawFooterDartArrow(ctx, x, cy, direction, color) {
  ctx.save();
  ctx.fillStyle = color;

  const w = 42;
  const halfH = 10;
  const notch = 10;

  ctx.beginPath();
  if (direction === "left") {
    ctx.moveTo(x, cy);
    ctx.lineTo(x + w, cy - halfH);
    ctx.lineTo(x + w - notch, cy);
    ctx.lineTo(x + w, cy + halfH);
  } else {
    ctx.moveTo(x + w, cy);
    ctx.lineTo(x, cy - halfH);
    ctx.lineTo(x + notch, cy);
    ctx.lineTo(x, cy + halfH);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBlueFacebookBadge(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = "#385B9E";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.font = `900 ${Math.round(r * 1.15)}px Arial, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("f", cx + 0.5, cy + 2);
  ctx.restore();
}

function drawRedYouTubeBadge(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = "#D61F26";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 5.5, 0, Math.PI * 2);
  ctx.stroke();

  const pw = r * 0.89;
  const ph = r * 0.63;
  ctx.fillStyle = "#FFFFFF";
  roundedRectPath(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 4);
  ctx.fill();

  ctx.fillStyle = "#D61F26";
  ctx.beginPath();
  ctx.moveTo(cx - pw * 0.14, cy - ph * 0.28);
  ctx.lineTo(cx + pw * 0.22, cy);
  ctx.lineTo(cx - pw * 0.14, cy + ph * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function resolveFooterTextStyle(rawText, state, sutonnyInstalled) {
  const size = Math.max(14, Math.min(56, Number(state.urlFontSize) || 33));
  const useDefaultArial = !state.urlFont || state.urlFont === "Arial";
  if (useDefaultArial) {
    return {
      text: String(rawText || ""),
      font: `500 ${size}px Arial, Helvetica, "Hind Siliguri", sans-serif`,
    };
  }
  const info = resolveFontAndText(rawText, state.urlFont, sutonnyInstalled);
  return {
    text: info.text,
    font: `${info.urlWeight} ${size}px ${info.fontFamily}`,
  };
}

function drawFooter(ctx, state, sutonnyInstalled, baseHeight) {
  const showLeft = state.showFooterLeft !== false;
  const showCenter = state.showFooterCenter !== false;
  const showRight = state.showFooterRight !== false;
  if (!showLeft && !showCenter && !showRight) return;

  const barX = 18;
  const barW = CARD_WIDTH - 36;
  const barH = 68;
  const barY = baseHeight - barH - 16;
  const cy = barY + barH / 2;
  const badgeR = 25;
  const sideMaxW = showCenter ? 295 : 480;

  ctx.save();
  // Inset translucent cream/off-white rectangular bar over the red globe/radar background
  ctx.fillStyle = "rgba(246, 240, 236, 0.80)";
  ctx.fillRect(barX, barY, barW, barH);

  // 1. Left group: Blue Facebook badge + Name
  if (showLeft) {
    drawBlueFacebookBadge(ctx, barX + 36, cy, badgeR);

    const leftTextRaw = String(state.websiteUrl || "").trim() || "khulna360degree";
    const leftStyle = resolveFooterTextStyle(leftTextRaw, state, sutonnyInstalled);
    ctx.fillStyle = "#000000";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = leftStyle.font;
    ctx.fillText(leftStyle.text, barX + 70, cy + 2, sideMaxW);
  }

  // 2. Center group: Long shaft-free dart arrows flanking clean CTA text centered in the bar
  if (showCenter) {
    const ctaRaw =
      state.footerCta !== undefined && state.footerCta !== null
        ? String(state.footerCta).trim()
        : "বিস্তারিত কমেন্টে";
    if (ctaRaw) {
      const useBanglaSans =
        !state.urlFont ||
        state.urlFont === "Arial" ||
        state.urlFont === "Noto Serif Bengali";
      const ctaInfo = useBanglaSans
        ? { text: ctaRaw, fontFamily: '"Hind Siliguri", "Noto Sans Bengali", sans-serif' }
        : resolveFontAndText(ctaRaw, state.urlFont, sutonnyInstalled);
      ctx.font = `700 26px ${ctaInfo.fontFamily}`;
      const textW = Math.min(225, ctx.measureText(ctaInfo.text).width);
      const centerX = CARD_WIDTH / 2;

      ctx.fillStyle = "#111111";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(ctaInfo.text, centerX, cy + 3, 225);

      drawFooterDartArrow(ctx, centerX - textW / 2 - 10 - 42, cy, "left", "#C80008");
      drawFooterDartArrow(ctx, centerX + textW / 2 + 10, cy, "right", "#C80008");
    }
  }

  // 3. Right group: Red YouTube badge + Name (right-anchored inside bar)
  if (showRight) {
    const rightTextRaw = String(state.footerHandle || "").trim() || "@khulna360degree";
    const rightStyle = resolveFooterTextStyle(rightTextRaw, state, sutonnyInstalled);
    ctx.font = rightStyle.font;
    const measuredW = ctx.measureText(rightStyle.text).width;
    const textW = Math.min(sideMaxW, measuredW);
    const rightEdge = barX + barW - 18;
    const textX = rightEdge - textW;
    const ytCx = textX - 10 - badgeR;

    drawRedYouTubeBadge(ctx, ytCx, cy, badgeR);
    ctx.fillStyle = "#000000";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(rightStyle.text, textX, cy + 2, sideMaxW);
  }
  ctx.restore();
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

let _blurCanvas = null;
let _blurCtx = null;

function drawBlurredBackdrop(ctx, media, isVideo, bgX, bgY, bgW, bgH, boxX, boxY, boxW, boxH) {
  if (isVideo && typeof document !== "undefined") {
    if (!_blurCanvas) {
      _blurCanvas = document.createElement("canvas");
      _blurCanvas.width = 48;
      _blurCanvas.height = 32;
      _blurCtx = _blurCanvas.getContext("2d");
    }
    if (_blurCtx) {
      _blurCtx.save();
      _blurCtx.imageSmoothingEnabled = true;
      _blurCtx.clearRect(0, 0, _blurCanvas.width, _blurCanvas.height);
      const scaleX = _blurCanvas.width / boxW;
      const scaleY = _blurCanvas.height / boxH;
      _blurCtx.drawImage(
        media,
        (bgX - boxX) * scaleX,
        (bgY - boxY) * scaleY,
        bgW * scaleX,
        bgH * scaleY
      );
      _blurCtx.restore();
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(_blurCanvas, boxX, boxY, boxW, boxH);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.filter = "blur(22px)";
    ctx.drawImage(media, bgX, bgY, bgW, bgH);
    ctx.restore();
  }

  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  ctx.fillRect(boxX, boxY, boxW, boxH);
}

function drawEmptyVideoPlaceholder(ctx, boxX, boxY, boxW, boxH) {
  ctx.fillStyle = "#1E293B";
  ctx.fillRect(boxX, boxY, boxW, boxH);

  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2 - 18;
  const r = Math.min(72, Math.min(boxW, boxH) * 0.14);

  ctx.save();
  ctx.fillStyle = "rgba(99, 102, 241, 0.20)";
  ctx.strokeStyle = "rgba(165, 180, 252, 0.85)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.26, cy - r * 0.36);
  ctx.lineTo(cx + r * 0.42, cy);
  ctx.lineTo(cx - r * 0.26, cy + r * 0.36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(226, 232, 240, 0.9)";
  ctx.font = '700 28px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText("ভিডিও আপলোড করুন (MP4 / WEBM / MOV)", cx, cy + r + 24);
  ctx.restore();
}

function drawCoverImage(
  ctx,
  media,
  boxX,
  boxY,
  boxW,
  boxH,
  zoomPct,
  offsetX,
  offsetY,
  fitMode = "cover",
  flipX = false,
  placeholderType = "photo"
) {
  const isVideo =
    typeof HTMLVideoElement !== "undefined" && media instanceof HTMLVideoElement;
  const iw = isVideo ? media.videoWidth || 0 : media?.naturalWidth || 0;
  const ih = isVideo ? media.videoHeight || 0 : media?.naturalHeight || 0;
  const ready = isVideo
    ? media.readyState >= 2 && iw > 0 && ih > 0
    : Boolean(media && media.complete && iw > 0);

  if (!ready) {
    const hasVideoSource =
      isVideo && Boolean(media && (media.src || media.currentSrc));
    if (hasVideoSource || placeholderType === "video-export") {
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(boxX, boxY, boxW, boxH);
    } else if (placeholderType === "video") {
      drawEmptyVideoPlaceholder(ctx, boxX, boxY, boxW, boxH);
    } else {
      drawEmptyPhotoPlaceholder(ctx, boxX, boxY, boxW, boxH);
    }
    return;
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

  const leavesGap =
    dx > boxX ||
    dy > boxY ||
    dx + drawW < boxX + boxW ||
    dy + drawH < boxY + boxH;

  if (fitMode === "contain" || leavesGap) {
    const pad = 30;
    const bgScale = Math.max((boxW + pad * 2) / iw, (boxH + pad * 2) / ih);
    const bgW = iw * bgScale;
    const bgH = ih * bgScale;
    const bgX = boxX - pad + ((boxW + pad * 2) - bgW) / 2;
    const bgY = boxY - pad + ((boxH + pad * 2) - bgH) / 2;
    drawBlurredBackdrop(ctx, media, isVideo, bgX, bgY, bgW, bgH, boxX, boxY, boxW, boxH);
  }

  ctx.save();
  if (flipX) {
    ctx.translate(dx + drawW / 2, dy + drawH / 2);
    ctx.scale(-1, 1);
    ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);
  } else {
    ctx.drawImage(media, dx, dy, drawW, drawH);
  }
  ctx.restore();
}

function drawPhotoDragGuide(ctx, boxX, boxY, boxW, boxH, isCircle = false) {
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 1.5;

  if (isCircle) {
    const cx = boxX + boxW / 2;
    const cy = boxY + boxH / 2;
    ctx.beginPath();
    ctx.moveTo(cx, boxY + 12);
    ctx.lineTo(cx, boxY + boxH - 12);
    ctx.moveTo(boxX + 12, cy);
    ctx.lineTo(boxX + boxW - 12, cy);
    ctx.stroke();
  } else {
    for (let i = 1; i <= 2; i++) {
      const gx = boxX + (boxW * i) / 3;
      const gy = boxY + (boxH * i) / 3;
      ctx.beginPath();
      ctx.moveTo(gx, boxY);
      ctx.lineTo(gx, boxY + boxH);
      ctx.moveTo(boxX, gy);
      ctx.lineTo(boxX + boxW, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(99, 102, 241, 0.85)";
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX + 1.5, boxY + 1.5, boxW - 3, boxH - 3);
  }
  ctx.restore();
}

function drawCustomAdBanner(ctx, state, assets) {
  if (state.selectedAdId === "none") {
    return;
  }

  const bannerY = CARD_HEIGHT_NO_AD;
  const bannerH = 120;

  ctx.save();
  ctx.fillStyle = "#5A0003";
  ctx.fillRect(0, bannerY, CARD_WIDTH, 2);

  if (
    assets.customAdImg &&
    assets.customAdImg.complete &&
    assets.customAdImg.naturalWidth > 0
  ) {
    ctx.beginPath();
    ctx.rect(0, bannerY + 2, CARD_WIDTH, bannerH - 2);
    ctx.clip();
    drawCoverImage(ctx, assets.customAdImg, 0, bannerY, CARD_WIDTH, bannerH, 100, 0, 0, "contain");
  }
  ctx.restore();
}

function computeHeadlineLayout(ctx, hlInfo, state, maxTextW, availH, defaultManualSize) {
  const lineHeightMult = Math.max(0.95, Math.min(1.6, Number(state.headlineLineHeight) || 1.16));
  const autoFit = state.headlineAutoFit === true;

  if (autoFit) {
    let best = null;
    for (let size = 88; size >= 34; size -= 2) {
      ctx.font = `${hlInfo.headlineWeight} ${size}px ${hlInfo.fontFamily}`;
      const lines = wrapStyledLines(
        ctx,
        hlInfo.text,
        maxTextW,
        state.headlineColor || "#FFFFFF",
        state.highlightColor || "#FFE066",
        state.twoToneEnabled === true
      );
      const lineHeight = Math.round(size * lineHeightMult);
      const blockHeight = lines.length * lineHeight;
      let widestLine = 0;
      for (const tokens of lines) {
        const spaceW = ctx.measureText(" ").width;
        const w =
          tokens.reduce((sum, t) => sum + ctx.measureText(t.word).width, 0) +
          Math.max(0, tokens.length - 1) * spaceW;
        if (w > widestLine) widestLine = w;
      }
      best = { hlSize: size, lines, lineHeight, blockHeight };
      if (widestLine <= maxTextW * 1.01 && blockHeight <= Math.max(lineHeight, availH - 12)) {
        break;
      }
    }
    return best;
  }

  const hlSize = Math.max(28, Math.min(110, Number(state.headlineFontSize) || defaultManualSize));
  ctx.font = `${hlInfo.headlineWeight} ${hlSize}px ${hlInfo.fontFamily}`;
  const lines = wrapStyledLines(
    ctx,
    hlInfo.text,
    maxTextW,
    state.headlineColor || "#FFFFFF",
    state.highlightColor || "#FFE066",
    state.twoToneEnabled === true
  );
  const lineHeight = Math.round(hlSize * lineHeightMult);
  const blockHeight = lines.length * lineHeight;
  return { hlSize, lines, lineHeight, blockHeight };
}

function drawAlignedHeadlineLines(ctx, lines, startY, lineHeight, maxTextW, align = "center", leftEdge = 42, rightEdge = CARD_WIDTH - 42) {
  ctx.textBaseline = "top";
  for (let i = 0; i < lines.length; i++) {
    const tokens = lines[i];
    const lineY = startY + i * lineHeight;
    const spaceW = ctx.measureText(" ").width;
    const wordWidths = tokens.map((t) => ctx.measureText(t.word).width);
    const totalW =
      wordWidths.reduce((a, b) => a + b, 0) + Math.max(0, tokens.length - 1) * spaceW;
    const scaleFit = totalW > maxTextW ? maxTextW / totalW : 1;
    const renderedW = totalW * scaleFit;

    let drawX;
    if (align === "left") {
      drawX = leftEdge;
    } else if (align === "right") {
      drawX = rightEdge - renderedW;
    } else {
      drawX = (leftEdge + rightEdge) / 2 - renderedW / 2;
    }

    ctx.save();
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
}

function renderNewsCard(ctx, state, assets, sutonnyInstalled, mediaType = "photo") {
  // 1. Dynamic Top Full-Bleed News Photo / Video Frame + Bottom Red News Panel
  const redPanelH = Math.max(250, Math.min(460, Number(state.redPanelHeight) || 348));
  const panelTop = CARD_HEIGHT_NO_AD - redPanelH;
  const photoX = 0;
  const photoY = 0;
  const photoW = CARD_WIDTH;
  const photoH = panelTop;
  const mediaEl = mediaType === "video" ? assets.videoEl : assets.photoImg;

  ctx.save();
  ctx.beginPath();
  ctx.rect(photoX, photoY, photoW, photoH);
  ctx.clip();
  drawCoverImage(
    ctx,
    mediaEl,
    photoX,
    photoY,
    photoW,
    photoH,
    state.zoom,
    state.offsetX,
    state.offsetY,
    state.photoFitMode || "cover",
    Boolean(state.photoFlipX),
    state.isExporting && mediaType === "video" ? "video-export" : mediaType
  );
  if (state.isDraggingPhoto === true) {
    drawPhotoDragGuide(ctx, photoX, photoY, photoW, photoH, false);
  }
  ctx.restore();

  return drawNewsOverlayLayers(ctx, state, assets, sutonnyInstalled, panelTop, redPanelH);
}

function drawNewsOverlayLayers(ctx, state, assets, sutonnyInstalled, panelTop, redPanelH) {
  // Overlays on top of the photo: top-left KHULNA 360degree logo & top-right silver-grey date ribbon
  drawTopLeftLogo(ctx, assets);
  drawTopRightDateRibbon(ctx, state, sutonnyInstalled);

  // 2. Bottom Red News Panel
  drawRedNewsBackground(ctx, panelTop, redPanelH, assets.redNewsBg);

  // 3. Editorial Text Zone
  const hasFooter =
    state.showFooterLeft !== false ||
    state.showFooterCenter !== false ||
    state.showFooterRight !== false;
  const clipBottom = hasFooter ? 992 : CARD_HEIGHT_NO_AD;
  const zoneTop = panelTop + 26;
  const zoneBottom = hasFooter ? 984 : 1058;
  const maxTextW = 996;
  const offsetY = Math.max(-80, Math.min(80, Number(state.headlineOffsetY) || 0));
  const align = state.headlineAlign || "center";

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, panelTop, CARD_WIDTH, Math.max(40, clipBottom - panelTop));
  ctx.clip();

  // Measure optional sub-headline first so it stays cleanly grouped above the main headline
  const subTrimmed = String(state.subHeadline || "").trim();
  let subInfo = null;
  let subSize = 30;
  let subLines = [];
  let subLineH = 0;
  let subBlockH = 0;
  if (subTrimmed) {
    subInfo = resolveFontAndText(subTrimmed, state.subFont, sutonnyInstalled);
    subSize = Math.max(18, Math.min(72, Number(state.subFontSize) || 30));
    ctx.save();
    ctx.font = `${subInfo.subWeight} ${subSize}px ${subInfo.fontFamily}`;
    subLines = wrapStyledLines(
      ctx,
      subInfo.text,
      maxTextW,
      state.subColor || "#FFE066",
      state.subColor || "#FFE066",
      false
    ).slice(0, 2);
    ctx.restore();
    subLineH = Math.round(subSize * 1.24);
    subBlockH = subLines.length * subLineH;
  }

  const drawSubLinesAt = (startY) => {
    if (!subInfo || subLines.length === 0) return;
    ctx.save();
    ctx.font = `${subInfo.subWeight} ${subSize}px ${subInfo.fontFamily}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = state.subColor || "#FFE066";
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    let curY = startY;
    const subX =
      align === "left" ? 42 : align === "right" ? CARD_WIDTH - 42 : CARD_WIDTH / 2;
    ctx.textAlign = align;
    for (const lineTokens of subLines) {
      const lineStr = lineTokens.map((t) => t.word).join(" ");
      ctx.fillText(lineStr, subX, curY, maxTextW);
      curY += subLineH;
    }
    ctx.restore();
  };

  // 4. Main Headline Zone
  const hlTrimmed = String(state.headline || "").trim();
  if (!hlTrimmed) {
    if (subLines.length > 0) {
      drawSubLinesAt(zoneTop + 4 + offsetY);
    }
    if (!state.isExporting) {
      const placeholderTop = zoneTop + (subLines.length > 0 ? subBlockH + 14 : 0);
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.font = '700 42px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("মূল শিরোনাম এখানে দেখানো হবে", CARD_WIDTH / 2, (placeholderTop + zoneBottom) / 2);
      ctx.restore();
    }
    ctx.restore();
    return 0;
  }

  const subGap = subLines.length > 0 ? 10 : 0;
  const subReservedH = subLines.length > 0 ? subBlockH + subGap : 0;
  const totalZoneH = Math.max(40, zoneBottom - zoneTop);
  const hlAvailH = Math.max(40, totalZoneH - subReservedH);

  const hlInfo = resolveFontAndText(hlTrimmed, state.headlineFont, sutonnyInstalled);
  const layout = computeHeadlineLayout(ctx, hlInfo, state, maxTextW, hlAvailH, 58);

  const combinedH = subReservedH + layout.blockHeight;
  const blockStartY =
    zoneTop + Math.max(0, Math.round((totalZoneH - combinedH) / 2)) + offsetY;

  if (subLines.length > 0) {
    drawSubLinesAt(blockStartY);
  }

  ctx.save();
  ctx.font = `${hlInfo.headlineWeight} ${layout.hlSize}px ${hlInfo.fontFamily}`;
  applyHeadlineShadow(ctx, state);
  drawAlignedHeadlineLines(
    ctx,
    layout.lines,
    blockStartY + subReservedH,
    layout.lineHeight,
    maxTextW,
    align,
    42,
    CARD_WIDTH - 42
  );
  ctx.restore();
  ctx.restore();

  return layout.hlSize;
}

function drawQuoteTextBlock(ctx, state, sutonnyInstalled, boxLeft, boxRight, zoneTop, zoneBottom) {
  const maxTextW = Math.max(80, boxRight - boxLeft);
  const align = state.headlineAlign || "center";
  const offsetY = Math.max(-80, Math.min(80, Number(state.headlineOffsetY) || 0));

  ctx.save();
  ctx.beginPath();
  ctx.rect(boxLeft - 6, zoneTop - 6, maxTextW + 12, Math.max(40, zoneBottom - zoneTop + 12));
  ctx.clip();

  const subTrimmed = String(state.subHeadline || "").trim();
  let subInfo = null;
  let subSize = 30;
  let subLines = [];
  let subLineH = 0;
  let subBlockH = 0;
  if (subTrimmed) {
    subInfo = resolveFontAndText(subTrimmed, state.subFont, sutonnyInstalled);
    subSize = Math.max(18, Math.min(54, Number(state.subFontSize) || 30));
    ctx.save();
    ctx.font = `${subInfo.subWeight} ${subSize}px ${subInfo.fontFamily}`;
    subLines = wrapStyledLines(
      ctx,
      subInfo.text,
      maxTextW,
      state.subColor || "#FFE066",
      state.subColor || "#FFE066",
      false
    ).slice(0, 2);
    ctx.restore();
    subLineH = Math.round(subSize * 1.24);
    subBlockH = subLines.length * subLineH;
  }

  const drawSubLinesAt = (startY) => {
    if (!subInfo || subLines.length === 0) return;
    ctx.save();
    ctx.font = `${subInfo.subWeight} ${subSize}px ${subInfo.fontFamily}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = state.subColor || "#FFE066";
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    const subX =
      align === "left" ? boxLeft : align === "right" ? boxRight : (boxLeft + boxRight) / 2;
    ctx.textAlign = align;
    let curY = startY;
    for (const lineTokens of subLines) {
      const lineStr = lineTokens.map((t) => t.word).join(" ");
      ctx.fillText(lineStr, subX, curY, maxTextW);
      curY += subLineH;
    }
    ctx.restore();
  };

  const hlTrimmed = String(state.headline || "").trim();
  if (!hlTrimmed) {
    if (subLines.length > 0) {
      drawSubLinesAt(zoneTop + 4 + offsetY);
    }
    if (!state.isExporting) {
      const placeholderTop = zoneTop + (subLines.length > 0 ? subBlockH + 14 : 0);
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.font = '700 38px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "উক্তি বা বক্তব্য এখানে দেখানো হবে",
        (boxLeft + boxRight) / 2,
        (placeholderTop + zoneBottom) / 2,
        maxTextW
      );
      ctx.restore();
    }
    ctx.restore();
    return 0;
  }

  const subGap = subLines.length > 0 ? 12 : 0;
  const subReservedH = subLines.length > 0 ? subBlockH + subGap : 0;
  const totalZoneH = Math.max(40, zoneBottom - zoneTop);
  const hlAvailH = Math.max(40, totalZoneH - subReservedH);

  const hlInfo = resolveFontAndText(hlTrimmed, state.headlineFont, sutonnyInstalled);
  const layout = computeHeadlineLayout(ctx, hlInfo, state, maxTextW, hlAvailH, 54);

  const combinedH = subReservedH + layout.blockHeight;
  const blockStartY =
    zoneTop + Math.max(0, Math.round((totalZoneH - combinedH) / 2)) + offsetY;

  if (subLines.length > 0) {
    drawSubLinesAt(blockStartY);
  }

  ctx.save();
  ctx.font = `${hlInfo.headlineWeight} ${layout.hlSize}px ${hlInfo.fontFamily}`;
  applyHeadlineShadow(ctx, state);
  drawAlignedHeadlineLines(
    ctx,
    layout.lines,
    blockStartY + subReservedH,
    layout.lineHeight,
    maxTextW,
    align,
    boxLeft,
    boxRight
  );
  ctx.restore();
  ctx.restore();

  return layout.hlSize;
}

function parseStyledParagraphs(rawText) {
  const paragraphs = String(rawText || "").split(/\r?\n/);
  const result = [];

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
    if (tokens.length > 0) {
      result.push({ tokens, hasExplicitAsterisks });
    }
  }
  return result;
}

function wrapStyledLinesLShaped(
  ctx,
  rawText,
  startY,
  lineHeight,
  topW,
  sideW,
  splitY,
  defaultColor,
  highlightColor,
  twoToneEnabled
) {
  const paragraphs = parseStyledParagraphs(rawText);
  const lines = [];
  let curY = startY;

  for (const para of paragraphs) {
    let currentTokens = [];
    let currentIsSide = curY + lineHeight * 0.92 > splitY;
    let currentMaxW = currentIsSide ? sideW : topW;

    for (const tok of para.tokens) {
      if (currentTokens.length === 0) {
        currentIsSide = curY + lineHeight * 0.92 > splitY;
        currentMaxW = currentIsSide ? sideW : topW;
      }
      const testLine = currentTokens.map((t) => t.word).concat(tok.word).join(" ");
      if (currentTokens.length > 0 && ctx.measureText(testLine).width > currentMaxW) {
        lines.push({
          tokens: currentTokens,
          hasExplicitAsterisks: para.hasExplicitAsterisks,
          isSide: currentIsSide,
          maxW: currentMaxW,
          yOffset: curY - startY,
        });
        curY += lineHeight;
        currentIsSide = curY + lineHeight * 0.92 > splitY;
        currentMaxW = currentIsSide ? sideW : topW;
        currentTokens = [tok];
      } else {
        currentTokens.push(tok);
      }
    }

    if (currentTokens.length > 0) {
      lines.push({
        tokens: currentTokens,
        hasExplicitAsterisks: para.hasExplicitAsterisks,
        isSide: currentIsSide,
        maxW: currentMaxW,
        yOffset: curY - startY,
      });
      curY += lineHeight;
    }
  }

  const totalLines = lines.length;
  const anyExplicit = lines.some((l) => l.hasExplicitAsterisks);
  const splitStartLine = totalLines >= 2 ? Math.ceil(totalLines / 2) : totalLines;

  return lines.map((line, lineIdx) => {
    const autoRedLine = twoToneEnabled && !anyExplicit && lineIdx >= splitStartLine;
    return {
      isSide: line.isSide,
      maxW: line.maxW,
      yOffset: line.yOffset,
      tokens: line.tokens.map((tok) => ({
        word: tok.word,
        color: tok.explicitHighlight || autoRedLine ? highlightColor : defaultColor,
      })),
    };
  });
}

function measureSpeakerAttribution(ctx, state, sutonnyInstalled, textMaxW, nameSize = 36) {
  const speakerName = String(state.speakerName || "").trim();
  const speakerTitle = String(state.speakerTitle || "").trim();

  if (!speakerName && !speakerTitle) {
    return {
      empty: true,
      totalH: state.isExporting ? 0 : 108,
      nameInfo: null,
      titleInfo: null,
      titleLines: [],
      titleSize: 24,
      titleLineH: 31,
      nameH: 0,
      barH: 4,
      barGapTop: 0,
      barGapBottom: 0,
    };
  }

  const fontKey = state.headlineFont === "SutonnyMJ" ? "SutonnyMJ" : "Hind Siliguri";
  const nameInfo = speakerName
    ? resolveFontAndText(speakerName, fontKey, sutonnyInstalled)
    : null;
  const titleInfo = speakerTitle
    ? resolveFontAndText(speakerTitle, fontKey, sutonnyInstalled)
    : null;

  const titleSize = 24;
  const titleLineH = 31;
  let titleLines = [];
  if (titleInfo) {
    ctx.save();
    ctx.font = `600 ${titleSize}px ${titleInfo.fontFamily}`;
    titleLines = wrapStyledLines(
      ctx,
      titleInfo.text,
      textMaxW,
      "rgba(255, 245, 214, 0.92)",
      "rgba(255, 245, 214, 0.92)",
      false
    ).slice(0, 2);
    ctx.restore();
  }

  const nameH = nameInfo ? Math.round(nameSize * 1.18) : 0;
  const barH = 4;
  const barGapTop = nameInfo ? 10 : 0;
  const barGapBottom = titleLines.length > 0 ? 12 : 0;
  const titleH = titleLines.length * titleLineH;
  const totalH = nameH + barGapTop + barH + barGapBottom + titleH;

  return {
    empty: false,
    totalH,
    nameInfo,
    titleInfo,
    titleLines,
    titleSize,
    titleLineH,
    nameH,
    barH,
    barGapTop,
    barGapBottom,
  };
}

function drawSpeakerAttribution(
  ctx,
  state,
  sutonnyInstalled,
  textX,
  centerY,
  textMaxW,
  nameSize = 36,
  align = "left"
) {
  const m = measureSpeakerAttribution(ctx, state, sutonnyInstalled, textMaxW, nameSize);
  const textAlign = align === "right" ? "right" : "left";

  ctx.save();
  ctx.textAlign = textAlign;
  if (m.empty) {
    if (!state.isExporting) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.30)";
      ctx.font = '600 24px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.textBaseline = "middle";
      ctx.fillText("বক্তার নাম ও পদবি এখানে দেখানো হবে", textX, centerY, textMaxW);
    }
    ctx.restore();
    return;
  }

  let curY = centerY - m.totalH / 2;
  ctx.textBaseline = "top";

  if (m.nameInfo) {
    ctx.save();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = `800 ${nameSize}px ${m.nameInfo.fontFamily}`;
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    ctx.fillText(m.nameInfo.text, textX, curY, textMaxW);
    ctx.restore();
    curY += m.nameH + m.barGapTop;
  }

  const barW = Math.min(84, textMaxW);
  const barX = textAlign === "right" ? textX - barW : textX;
  ctx.fillStyle = "#FFE066";
  roundedRectPath(ctx, barX, curY, barW, m.barH, 2);
  ctx.fill();
  curY += m.barH + m.barGapBottom;

  if (m.titleInfo && m.titleLines.length > 0) {
    ctx.fillStyle = "rgba(255, 245, 214, 0.92)";
    ctx.font = `600 ${m.titleSize}px ${m.titleInfo.fontFamily}`;
    for (const lineTokens of m.titleLines) {
      const lineStr = lineTokens.map((t) => t.word).join(" ");
      ctx.fillText(lineStr, textX, curY, textMaxW);
      curY += m.titleLineH;
    }
  }
  ctx.restore();
}

function drawCircleQuoteLTextBlock(ctx, state, sutonnyInstalled, geom) {
  const { topLeft, topRight, sideLeft, sideRight, zoneTop, splitY, zoneBottom } = geom;
  const topW = Math.max(120, topRight - topLeft);
  const sideW = Math.max(120, sideRight - sideLeft);
  const align = state.headlineAlign || "center";
  const offsetY = Math.max(-80, Math.min(80, Number(state.headlineOffsetY) || 0));
  const lineHeightMult = Math.max(0.95, Math.min(1.6, Number(state.headlineLineHeight) || 1.16));

  // L-shaped clip path covering both blue boxes (top full-width + left column above speaker box)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topLeft - 8, zoneTop - 8);
  ctx.lineTo(topRight + 8, zoneTop - 8);
  ctx.lineTo(topRight + 8, splitY + 8);
  ctx.lineTo(sideRight + 8, splitY + 8);
  ctx.lineTo(sideRight + 8, zoneBottom + 8);
  ctx.lineTo(sideLeft - 8, zoneBottom + 8);
  ctx.closePath();
  ctx.clip();

  const subTrimmed = String(state.subHeadline || "").trim();
  let subInfo = null;
  let subSize = 30;
  let subLineH = 0;
  let subLines = [];
  let subBlockH = 0;

  if (subTrimmed) {
    subInfo = resolveFontAndText(subTrimmed, state.subFont, sutonnyInstalled);
    subSize = Math.max(18, Math.min(54, Number(state.subFontSize) || 30));
    subLineH = Math.round(subSize * 1.24);
    ctx.save();
    ctx.font = `${subInfo.subWeight} ${subSize}px ${subInfo.fontFamily}`;
    subLines = wrapStyledLinesLShaped(
      ctx,
      subInfo.text,
      zoneTop,
      subLineH,
      topW,
      sideW,
      splitY,
      state.subColor || "#FFE066",
      state.subColor || "#FFE066",
      false
    ).slice(0, 2);
    ctx.restore();
    subBlockH = subLines.length * subLineH;
  }

  const subGap = subLines.length > 0 ? 12 : 0;
  const subReservedH = subLines.length > 0 ? subBlockH + subGap : 0;

  const drawSubLinesAt = (baseY) => {
    if (!subInfo || subLines.length === 0) return;
    ctx.save();
    ctx.font = `${subInfo.subWeight} ${subSize}px ${subInfo.fontFamily}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = state.subColor || "#FFE066";
    ctx.shadowColor = "rgba(0, 0, 0, 0.32)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    for (const line of subLines) {
      const lLeft = line.isSide ? sideLeft : topLeft;
      const lRight = line.isSide ? sideRight : topRight;
      const lMaxW = line.isSide ? sideW : topW;
      const subX = align === "left" ? lLeft : align === "right" ? lRight : (lLeft + lRight) / 2;
      ctx.textAlign = align;
      const lineStr = line.tokens.map((t) => t.word).join(" ");
      ctx.fillText(lineStr, subX, baseY + line.yOffset, lMaxW);
    }
    ctx.restore();
  };

  const hlTrimmed = String(state.headline || "").trim();
  if (!hlTrimmed) {
    if (subLines.length > 0) {
      drawSubLinesAt(zoneTop + 4 + offsetY);
    }
    if (!state.isExporting) {
      const placeholderTop = zoneTop + (subLines.length > 0 ? subBlockH + 14 : 0);
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.font = '700 38px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "উক্তি বা বক্তব্য এখানে দেখানো হবে",
        (topLeft + topRight) / 2,
        (placeholderTop + Math.max(placeholderTop + 60, splitY)) / 2,
        topW
      );
      ctx.restore();
    }
    ctx.restore();
    return 0;
  }

  const hlInfo = resolveFontAndText(hlTrimmed, state.headlineFont, sutonnyInstalled);
  const autoFit = state.headlineAutoFit === true;
  const hlStartBaseY = zoneTop + subReservedH;

  const measureLayoutAtSize = (size) => {
    ctx.font = `${hlInfo.headlineWeight} ${size}px ${hlInfo.fontFamily}`;
    const lineHeight = Math.round(size * lineHeightMult);
    const lines = wrapStyledLinesLShaped(
      ctx,
      hlInfo.text,
      hlStartBaseY,
      lineHeight,
      topW,
      sideW,
      splitY,
      state.headlineColor || "#FFFFFF",
      state.highlightColor || "#FFE066",
      state.twoToneEnabled === true
    );
    const blockHeight = lines.length * lineHeight;
    let overflowsWidth = false;
    for (const line of lines) {
      const spaceW = ctx.measureText(" ").width;
      const w =
        line.tokens.reduce((sum, t) => sum + ctx.measureText(t.word).width, 0) +
        Math.max(0, line.tokens.length - 1) * spaceW;
      if (w > line.maxW * 1.01) {
        overflowsWidth = true;
        break;
      }
    }
    return { hlSize: size, lines, lineHeight, blockHeight, overflowsWidth };
  };

  let layout;
  if (autoFit) {
    for (let size = 84; size >= 24; size -= 2) {
      const candidate = measureLayoutAtSize(size);
      layout = candidate;
      if (
        !candidate.overflowsWidth &&
        hlStartBaseY + candidate.blockHeight <= zoneBottom
      ) {
        break;
      }
    }
  } else {
    const manualSize = Math.max(24, Math.min(110, Number(state.headlineFontSize) || 54));
    layout = measureLayoutAtSize(manualSize);
  }

  // Compute smart vertical shift: center inside top box if all lines fit above splitY,
  // otherwise shift slightly downward without ever pushing a wide top line into the circle.
  const combinedEndY = hlStartBaseY + layout.blockHeight;
  let shiftY = 0;
  if (combinedEndY <= splitY) {
    const topAvail = Math.max(0, splitY - zoneTop);
    const combinedH = subReservedH + layout.blockHeight;
    shiftY = Math.max(0, Math.round((topAvail - combinedH) / 2));
  } else {
    const lastTopSub = [...subLines].reverse().find((l) => !l.isSide);
    const lastTopHl = [...layout.lines].reverse().find((l) => !l.isSide);
    let lastTopBottom = zoneTop;
    if (lastTopHl) {
      lastTopBottom = hlStartBaseY + lastTopHl.yOffset + layout.lineHeight * 0.92;
    } else if (lastTopSub) {
      lastTopBottom = zoneTop + lastTopSub.yOffset + subLineH * 0.92;
    }
    const maxSafeShift = Math.max(0, Math.floor(splitY - lastTopBottom));
    const remainingBottom = Math.max(0, zoneBottom - combinedEndY);
    shiftY = Math.min(Math.round(remainingBottom / 2), maxSafeShift);
  }

  const finalShiftY = shiftY + offsetY;
  const subDrawY = zoneTop + finalShiftY;
  const hlDrawY = hlStartBaseY + finalShiftY;

  if (subLines.length > 0) {
    drawSubLinesAt(subDrawY);
  }

  ctx.save();
  ctx.font = `${hlInfo.headlineWeight} ${layout.hlSize}px ${hlInfo.fontFamily}`;
  applyHeadlineShadow(ctx, state);
  for (const line of layout.lines) {
    const lLeft = line.isSide ? sideLeft : topLeft;
    const lRight = line.isSide ? sideRight : topRight;
    const lMaxW = line.isSide ? sideW : topW;
    drawAlignedHeadlineLines(
      ctx,
      [line.tokens],
      hlDrawY + line.yOffset,
      layout.lineHeight,
      lMaxW,
      align,
      lLeft,
      lRight
    );
  }
  ctx.restore();
  ctx.restore();

  return layout.hlSize;
}

function renderQuoteCard(ctx, state, assets, sutonnyInstalled) {
  // 1. Rich full-card broadcast red globe/radar background
  drawRedNewsBackground(ctx, 0, CARD_HEIGHT_NO_AD, assets.redNewsBg);

  // Subtle top & bottom vignette so the golden logo and quote card pop cleanly
  const topVig = ctx.createLinearGradient(0, 0, 0, 175);
  topVig.addColorStop(0.0, "rgba(0, 0, 0, 0.24)");
  topVig.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");
  ctx.fillStyle = topVig;
  ctx.fillRect(0, 0, CARD_WIDTH, 175);

  const botVig = ctx.createLinearGradient(0, CARD_HEIGHT_NO_AD - 190, 0, CARD_HEIGHT_NO_AD);
  botVig.addColorStop(0.0, "rgba(0, 0, 0, 0.0)");
  botVig.addColorStop(1.0, "rgba(0, 0, 0, 0.18)");
  ctx.fillStyle = botVig;
  ctx.fillRect(0, CARD_HEIGHT_NO_AD - 190, CARD_WIDTH, 190);

  // 2. Top-left transparent golden logo & top-right silver-grey date ribbon
  drawTopLeftLogo(ctx, assets);
  drawTopRightDateRibbon(ctx, state, sutonnyInstalled);

  // 3. Borderless full-card quote layout directly over the red globe/radar background
  const hasFooter =
    state.showFooterLeft !== false ||
    state.showFooterCenter !== false ||
    state.showFooterRight !== false;
  const contentTop = 178;
  const contentBottom = hasFooter ? 976 : 1054;

  const quoteLayout = state.quoteLayout === "split" ? "split" : "circle";
  const quoteImgSize = Math.max(220, Math.min(540, Number(state.quoteImageSize) || 430));

  if (quoteLayout === "split") {
    const picW = Math.max(360, Math.min(590, Math.round(quoteImgSize * 1.24)));
    const picY = 138;
    const picH = contentBottom - picY - 2;
    const picX = CARD_WIDTH - 18 - picW;

    // Right vertical framed portrait
    ctx.save();
    roundedRectPath(ctx, picX, picY, picW, picH, 22);
    ctx.clip();
    drawCoverImage(
      ctx,
      assets.photoImg,
      picX,
      picY,
      picW,
      picH,
      state.zoom,
      state.offsetX,
      state.offsetY,
      state.photoFitMode || "cover",
      Boolean(state.photoFlipX),
      "photo"
    );
    if (state.isDraggingPhoto === true) {
      drawPhotoDragGuide(ctx, picX, picY, picW, picH, false);
    }
    ctx.restore();

    ctx.save();
    roundedRectPath(ctx, picX, picY, picW, picH, 22);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255, 224, 102, 0.78)";
    ctx.stroke();
    ctx.restore();

    // Left column: opening quote mark, quote text, speaker attribution
    const leftX = 40;
    const leftRight = picX - 24;
    const speakerTop = contentBottom - 180;

    ctx.save();
    ctx.fillStyle = "rgba(255, 224, 102, 0.28)";
    ctx.font = "900 130px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("“", leftX - 4, contentTop);
    ctx.restore();

    const hlSize = drawQuoteTextBlock(
      ctx,
      state,
      sutonnyInstalled,
      leftX,
      leftRight,
      contentTop + 72,
      speakerTop - 20
    );

    drawSpeakerAttribution(
      ctx,
      state,
      sutonnyInstalled,
      leftX,
      (speakerTop + contentBottom) / 2,
      leftRight - leftX,
      36
    );

    return hlSize;
  }

  // Default "circle" layout:
  // - Two blue boxes (top full-width + left column above speaker box) hold Sub Headline + Quote in an L-shaped flow
  // - Bottom-right holds the large circular portrait
  // - Bottom-left (yellow box) holds Speaker Name + Speaker Title
  const avatarR = Math.round(quoteImgSize / 2);
  const avatarCx = CARD_WIDTH - 24 - avatarR;
  const avatarCy = contentBottom - 6 - avatarR;
  const textX = 48;
  const sideRight = Math.max(260, avatarCx - avatarR - 30);
  const textMaxW = Math.max(220, sideRight - textX);
  const speakerNameSize = 40;
  const speakerMetrics = measureSpeakerAttribution(
    ctx,
    state,
    sutonnyInstalled,
    textMaxW,
    speakerNameSize
  );
  const speakerBottom = contentBottom - 10;
  const speakerReservedH = speakerMetrics.empty
    ? state.isExporting
      ? 0
      : 108
    : speakerMetrics.totalH;
  const speakerCenterY = speakerMetrics.empty
    ? speakerBottom - 54
    : speakerBottom - speakerMetrics.totalH / 2;
  const speakerTop = speakerReservedH > 0 ? speakerBottom - speakerReservedH : contentBottom;

  const zoneTop = contentTop + 4;
  const splitY = Math.max(contentTop + 96, avatarCy - avatarR - 18);
  const zoneBottom = Math.max(
    splitY + 40,
    speakerReservedH > 0 ? speakerTop - 22 : contentBottom - 16
  );

  ctx.save();
  ctx.fillStyle = "rgba(255, 224, 102, 0.24)";
  ctx.font = "900 156px Georgia, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("“", 36, contentTop - 6);

  ctx.fillStyle = "rgba(255, 224, 102, 0.14)";
  ctx.font = "900 120px Georgia, serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "top";
  ctx.fillText("”", CARD_WIDTH - 46, Math.max(contentTop + 40, splitY - 96));
  ctx.restore();

  const hlSize = drawCircleQuoteLTextBlock(ctx, state, sutonnyInstalled, {
    topLeft: textX,
    topRight: CARD_WIDTH - 48,
    sideLeft: textX,
    sideRight,
    zoneTop,
    splitY,
    zoneBottom,
  });

  // Large circular speaker portrait on the bottom-right with soft drop shadow
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 6, 0, Math.PI * 2);
  ctx.fillStyle = "#FFFFFF";
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 6, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#FFE066";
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
    state.photoFitMode || "cover",
    Boolean(state.photoFlipX),
    "photo"
  );
  if (state.isDraggingPhoto === true) {
    drawPhotoDragGuide(ctx, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2, true);
  }
  ctx.restore();

  drawSpeakerAttribution(
    ctx,
    state,
    sutonnyInstalled,
    sideRight,
    speakerCenterY,
    textMaxW,
    speakerNameSize,
    "right"
  );

  return hlSize;
}

export function buildStaticCardOverlay(state, assets, sutonnyInstalled, exportScale = 1) {
  if (typeof document === "undefined") return null;
  const safeScale = Math.max(0.25, Math.min(2, Number(exportScale) || 1));
  const cardHeight = state.selectedAdId === "none" ? CARD_HEIGHT_NO_AD : CARD_HEIGHT;
  const targetW = Math.round(CARD_WIDTH * safeScale);
  const targetH = Math.round(cardHeight * safeScale);
  const redPanelH = Math.max(250, Math.min(460, Number(state.redPanelHeight) || 348));
  const panelTop = CARD_HEIGHT_NO_AD - redPanelH;

  const overlayCanvas = document.createElement("canvas");
  overlayCanvas.width = targetW;
  overlayCanvas.height = targetH;
  const ctx = overlayCanvas.getContext("2d");
  if (!ctx) return null;

  ctx.save();
  ctx.setTransform(safeScale, 0, 0, safeScale, 0, 0);
  ctx.clearRect(0, 0, CARD_WIDTH, cardHeight);

  // Solid fill beneath the red panel prevents any 1px subpixel seam at fractional scales
  ctx.fillStyle = "#8D0004";
  ctx.fillRect(0, panelTop, CARD_WIDTH, cardHeight - panelTop);

  drawNewsOverlayLayers(ctx, state, assets, sutonnyInstalled, panelTop, redPanelH);
  drawFooter(ctx, state, sutonnyInstalled, CARD_HEIGHT_NO_AD);
  drawCustomAdBanner(ctx, state, assets);
  ctx.restore();

  return { canvas: overlayCanvas, panelTop, cardHeight, targetW, targetH, safeScale };
}

export function renderVideoFrameWithOverlay(canvas, state, assets, overlay, exportScale = 1) {
  if (!canvas) return;
  if (!overlay?.canvas) {
    renderCard(canvas, state, assets, false, exportScale);
    return;
  }
  if (canvas.width !== overlay.targetW) canvas.width = overlay.targetW;
  if (canvas.height !== overlay.targetH) canvas.height = overlay.targetH;

  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.setTransform(overlay.safeScale, 0, 0, overlay.safeScale, 0, 0);
  ctx.beginPath();
  ctx.rect(0, 0, CARD_WIDTH, overlay.panelTop + 1);
  ctx.clip();
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(0, 0, CARD_WIDTH, overlay.panelTop + 1);
  drawCoverImage(
    ctx,
    assets.videoEl,
    0,
    0,
    CARD_WIDTH,
    overlay.panelTop,
    state.zoom,
    state.offsetX,
    state.offsetY,
    state.photoFitMode || "cover",
    Boolean(state.photoFlipX),
    state.isExporting ? "video-export" : "video"
  );
  if (state.isDraggingPhoto === true) {
    drawPhotoDragGuide(ctx, 0, 0, CARD_WIDTH, overlay.panelTop, false);
  }
  ctx.restore();

  // Composite pre-rendered static overlay 1:1 pixel-aligned
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(overlay.canvas, 0, 0);
  ctx.restore();
}

function drawNewsTopBox(ctx, state, sutonnyInstalled) {
  if (state.mode !== "news" || state.topBoxEnabled !== true) return null;

  const raw = String(state.topBoxText || "").trim();
  if (!raw && state.isExporting) return null;

  const displayText = raw || "বক্সের টেক্সট লিখুন";
  const textColor = raw ? state.topBoxTextColor || "#FFFFFF" : "rgba(255, 255, 255, 0.72)";
  const bgColor = state.topBoxBgColor || "#D9040B";
  const info = resolveFontAndText(
    displayText,
    state.headlineFont || "Hind Siliguri",
    sutonnyInstalled
  );
  const size = Math.max(18, Math.min(68, Number(state.topBoxFontSize) || 32));
  const maxContentW = 860;

  ctx.save();
  ctx.font = `700 ${size}px ${info.fontFamily}`;
  const lines = wrapStyledLines(ctx, info.text, maxContentW, textColor, textColor, false).slice(0, 4);
  const lineTexts = lines.map((tokens) => tokens.map((t) => t.word).join(" "));
  let actualTextW = 0;
  for (const lt of lineTexts) {
    actualTextW = Math.max(actualTextW, ctx.measureText(lt).width);
  }

  const padX = Math.max(22, Math.round(size * 0.85));
  const padY = Math.max(12, Math.round(size * 0.42));
  const lineH = Math.round(size * 1.28);

  ctx.textBaseline = "alphabetic";
  const firstMetrics = ctx.measureText(lineTexts[0] || "");
  const lastMetrics = ctx.measureText(lineTexts[lineTexts.length - 1] || "");
  const topAscent =
    Number.isFinite(firstMetrics.actualBoundingBoxAscent) &&
    firstMetrics.actualBoundingBoxAscent > 0
      ? firstMetrics.actualBoundingBoxAscent
      : size * 0.72;
  const botDescent =
    Number.isFinite(lastMetrics.actualBoundingBoxDescent) &&
    lastMetrics.actualBoundingBoxDescent >= 0
      ? lastMetrics.actualBoundingBoxDescent
      : size * 0.22;
  const visualBlockH = Math.max(0, lineTexts.length - 1) * lineH + topAscent + botDescent;

  const boxW = Math.min(CARD_WIDTH - 40, Math.max(110, Math.round(actualTextW + padX * 2)));
  const boxH = Math.max(48, Math.round(visualBlockH + padY * 2));

  const cx = Math.max(
    boxW / 2 + 12,
    Math.min(CARD_WIDTH - boxW / 2 - 12, Number(state.topBoxX ?? 540))
  );
  const cy = Math.max(
    boxH / 2 + 12,
    Math.min(CARD_HEIGHT_NO_AD - boxH / 2 - 12, Number(state.topBoxY ?? 650))
  );
  const bx = Math.round(cx - boxW / 2);
  const by = Math.round(cy - boxH / 2);

  // Soft drop shadow + filled rounded box
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  roundedRectPath(ctx, bx, by, boxW, boxH, 12);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.restore();

  // Crisp subtle white border
  ctx.save();
  roundedRectPath(ctx, bx, by, boxW, boxH, 12);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.80)";
  ctx.stroke();
  ctx.restore();

  // Dashed selection outline while dragging on preview canvas
  if (state.isDraggingTopBox === true && !state.isExporting) {
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#38BDF8";
    roundedRectPath(ctx, bx - 5, by - 5, boxW + 10, boxH + 10, 15);
    ctx.stroke();
    ctx.restore();
  }

  // Optically centered text lines inside box using real glyph ascent/descent metrics
  const boxCenterX = bx + boxW / 2;
  const boxCenterY = by + boxH / 2;
  const firstBaselineY = boxCenterY - visualBlockH / 2 + topAscent;
  ctx.fillStyle = textColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (let i = 0; i < lineTexts.length; i++) {
    ctx.fillText(lineTexts[i], boxCenterX, firstBaselineY + i * lineH, boxW - padX * 1.4);
  }
  ctx.restore();

  return { x: bx, y: by, w: boxW, h: boxH, cx, cy };
}

export function renderCard(canvas, state, assets, sutonnyInstalled, exportScale = 1) {
  if (!canvas) {
    return { usedSutonnyFallback: false, computedHeadlineFontSize: 0, topBoxRect: null };
  }
  const safeScale = Math.max(0.25, Math.min(2, Number(exportScale) || 1));
  const cardHeight = state.selectedAdId === "none" ? CARD_HEIGHT_NO_AD : CARD_HEIGHT;
  const targetW = Math.round(CARD_WIDTH * safeScale);
  const targetH = Math.round(cardHeight * safeScale);
  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;

  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.setTransform(safeScale, 0, 0, safeScale, 0, 0);
  ctx.clearRect(0, 0, CARD_WIDTH, cardHeight);

  ctx.fillStyle = "#8D0004";
  ctx.fillRect(0, 0, CARD_WIDTH, cardHeight);

  const mediaType = state.mode === "video" ? "video" : "photo";
  const computedHeadlineFontSize =
    state.mode === "quote"
      ? renderQuoteCard(ctx, state, assets, sutonnyInstalled)
      : renderNewsCard(ctx, state, assets, sutonnyInstalled, mediaType);

  drawFooter(ctx, state, sutonnyInstalled, CARD_HEIGHT_NO_AD);
  drawCustomAdBanner(ctx, state, assets);
  const topBoxRect = drawNewsTopBox(ctx, state, sutonnyInstalled);
  ctx.restore();

  const anySutonnySelected =
    state.subFont === "SutonnyMJ" ||
    state.headlineFont === "SutonnyMJ" ||
    state.urlFont === "SutonnyMJ" ||
    state.dateFont === "SutonnyMJ";

  return {
    usedSutonnyFallback: anySutonnySelected && !sutonnyInstalled,
    computedHeadlineFontSize,
    topBoxRect,
  };
}
