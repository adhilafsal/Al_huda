import type { PosterConfig, PosterEntry, PosterTemplateId } from '../types';

interface ThemePalette {
  bgTop: string;
  bgBottom: string;
  panelBg: string;
  panelBorder: string;
  accent: string;
  accentSoft: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  pillBg: string;
  pillText: string;
  decorLine: string;
  glow: string;
  avatarBg: string;
  avatarText: string;
}

const THEMES: Record<PosterTemplateId, ThemePalette> = {
  crimson_wave: {
    bgTop: '#ffffff',
    bgBottom: '#faf9f7',
    panelBg: 'rgba(255, 255, 255, 0.12)',
    panelBorder: 'rgba(242, 212, 134, 0.55)',
    accent: '#f0cf7b',
    accentSoft: '#fbe9b8',
    textPrimary: '#ffffff',
    textSecondary: '#fcecf1',
    textMuted: '#f3cad6',
    pillBg: 'rgba(255, 255, 255, 0.16)',
    pillText: '#fff5da',
    decorLine: 'rgba(201, 156, 63, 0.65)',
    glow: 'rgba(201, 156, 63, 0.12)',
    avatarBg: '#f0cf7b',
    avatarText: '#8f133b',
  },
  emerald_gold: {
    bgTop: '#0e4a38',
    bgBottom: '#072a20',
    panelBg: 'rgba(255, 255, 255, 0.06)',
    panelBorder: 'rgba(197, 154, 63, 0.45)',
    accent: '#d9b45b',
    accentSoft: '#f2e2b6',
    textPrimary: '#fdfbf6',
    textSecondary: '#dce8e2',
    textMuted: '#a6c0b4',
    pillBg: 'rgba(217, 180, 91, 0.18)',
    pillText: '#f4e3b5',
    decorLine: 'rgba(217, 180, 91, 0.34)',
    glow: 'rgba(217, 180, 91, 0.16)',
    avatarBg: '#d9b45b',
    avatarText: '#0b2f24',
  },
  warm_ivory: {
    bgTop: '#faf8f2',
    bgBottom: '#efeadd',
    panelBg: '#ffffff',
    panelBorder: '#d7ccb3',
    accent: '#0e4a38',
    accentSoft: '#b68c32',
    textPrimary: '#13221b',
    textSecondary: '#3b4e45',
    textMuted: '#6a7a72',
    pillBg: '#e4efe9',
    pillText: '#0e4a38',
    decorLine: 'rgba(197, 154, 63, 0.55)',
    glow: 'rgba(14, 74, 56, 0.07)',
    avatarBg: '#0e4a38',
    avatarText: '#faf8f2',
  },
  midnight_gold: {
    bgTop: '#0e1f19',
    bgBottom: '#050c09',
    panelBg: 'rgba(217, 176, 87, 0.06)',
    panelBorder: 'rgba(217, 176, 87, 0.42)',
    accent: '#e2bd68',
    accentSoft: '#f7e9c4',
    textPrimary: '#faf6ec',
    textSecondary: '#ddd5c2',
    textMuted: '#9e9784',
    pillBg: 'rgba(226, 189, 104, 0.16)',
    pillText: '#f7e6b8',
    decorLine: 'rgba(226, 189, 104, 0.32)',
    glow: 'rgba(226, 189, 104, 0.14)',
    avatarBg: '#e2bd68',
    avatarText: '#0b1914',
  },
  royal_sapphire: {
    bgTop: '#1b3d61',
    bgBottom: '#0d2034',
    panelBg: 'rgba(255, 255, 255, 0.06)',
    panelBorder: 'rgba(208, 170, 92, 0.45)',
    accent: '#dab564',
    accentSoft: '#f4e5c0',
    textPrimary: '#faf8f2',
    textSecondary: '#d8e2eb',
    textMuted: '#9fb4c7',
    pillBg: 'rgba(218, 181, 100, 0.18)',
    pillText: '#f6e6bf',
    decorLine: 'rgba(218, 181, 100, 0.35)',
    glow: 'rgba(218, 181, 100, 0.14)',
    avatarBg: '#dab564',
    avatarText: '#112840',
  },
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawEightPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string,
  lineWidth = 2,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;

  for (let i = 0; i < 2; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    const half = outerR * 0.72;
    ctx.strokeRect(-half, -half, half * 2, half * 2);
    ctx.restore();
  }
  ctx.restore();
}

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dt.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function fitFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  minSize: number,
  weight: string,
  family: string,
): number {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return size;
    size -= 2;
  }
  return minSize;
}

function drawCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  fill: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-26, 12);
  ctx.lineTo(-30, -14);
  ctx.lineTo(-12, -1);
  ctx.lineTo(0, -22);
  ctx.lineTo(12, -1);
  ctx.lineTo(30, -14);
  ctx.lineTo(26, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-26, 15, 52, 6);
  ctx.restore();
}

function drawWinnerSpotlight(
  ctx: CanvasRenderingContext2D,
  entry: PosterEntry,
  config: PosterConfig,
  theme: ThemePalette,
  W: number,
  startY: number,
  availH: number,
  isStory: boolean,
): void {
  const cx = W / 2;
  const cardW = W - (isStory ? 128 : 150);
  const cardX = (W - cardW) / 2;
  const cardY = startY;
  const cardH = Math.min(availH, isStory ? 890 : 545);

  // Inner showcase card
  ctx.save();
  drawRoundRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fillStyle = theme.panelBg;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.panelBorder;
  ctx.stroke();
  ctx.restore();

  // Crown + Avatar circle
  const avatarR = isStory ? 88 : 66;
  const avatarY = cardY + (isStory ? 150 : 108);

  drawCrown(ctx, cx, avatarY - avatarR - (isStory ? 28 : 22), isStory ? 1.1 : 0.85, theme.accent);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, avatarY, avatarR + 9, 0, Math.PI * 2);
  ctx.strokeStyle = theme.decorLine;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, avatarY, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = theme.avatarBg;
  ctx.fill();

  ctx.fillStyle = theme.avatarText;
  ctx.font = `700 ${isStory ? 60 : 46}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(entry.avatarInitials || 'TR', cx, avatarY + 2);
  ctx.restore();

  // Student Name
  const nameY = avatarY + avatarR + (isStory ? 72 : 52);
  const nameSize = fitFontSize(
    ctx,
    entry.studentName,
    cardW - 88,
    isStory ? 70 : 58,
    34,
    '700',
    '"Plus Jakarta Sans", sans-serif',
  );
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(entry.studentName, cx, nameY);

  // Class pill
  let nextY = nameY + (isStory ? 60 : 48);
  if (config.showClass && entry.className) {
    const classText = entry.className.toUpperCase();
    ctx.font = `700 ${isStory ? 24 : 20}px "Plus Jakarta Sans", sans-serif`;
    const pillW = Math.max(150, ctx.measureText(classText).width + 52);
    const pillH = isStory ? 46 : 38;
    drawRoundRect(ctx, cx - pillW / 2, nextY - pillH / 2, pillW, pillH, pillH / 2);
    ctx.fillStyle = theme.pillBg;
    ctx.fill();
    ctx.fillStyle = theme.pillText;
    ctx.fillText(classText, cx, nextY + 1);
    nextY += isStory ? 74 : 58;
  } else {
    nextY += isStory ? 28 : 18;
  }

  // Divider line
  ctx.save();
  ctx.strokeStyle = theme.decorLine;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 120, nextY);
  ctx.lineTo(cx + 120, nextY);
  ctx.stroke();
  ctx.restore();

  // Giant Juz Read Hero Metric
  const heroNumY = nextY + (isStory ? 115 : 88);
  const juzText = `${entry.juzRead}`;
  ctx.fillStyle = theme.accent;
  ctx.font = `700 ${isStory ? 176 : 128}px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(juzText, cx, heroNumY);

  const juzLabelY = heroNumY + (isStory ? 96 : 70);
  ctx.fillStyle = theme.textSecondary;
  ctx.font = `600 ${isStory ? 34 : 26}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText('JUZ RECITED TODAY', cx, juzLabelY);

  // Supporting stat chips
  const chips: string[] = [];
  if (config.showAyahs) chips.push(`${entry.ayahsRecited.toLocaleString()} Ayahs`);
  if (config.showStreak) chips.push(`${entry.streakDays} Day Streak`);
  if (entry.fullJuzCompleted > 0) {
    chips.push(`${entry.fullJuzCompleted} Full Juz`);
  }

  if (chips.length > 0) {
    const chipY = cardY + cardH - (isStory ? 84 : 56);
    ctx.font = `600 ${isStory ? 24 : 19}px "Plus Jakarta Sans", sans-serif`;
    const gap = 16;
    const widths = chips.map((c) => ctx.measureText(c).width + 44);
    const totalW = widths.reduce((a, b) => a + b, 0) + gap * (chips.length - 1);
    let cursorX = cx - totalW / 2;
    const chipH = isStory ? 50 : 40;

    chips.forEach((chip, i) => {
      const w = widths[i];
      drawRoundRect(ctx, cursorX, chipY - chipH / 2, w, chipH, chipH / 2);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();
      ctx.strokeStyle = theme.decorLine;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = theme.pillText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(chip, cursorX + w / 2, chipY + 1);
      cursorX += w + gap;
    });
  }
}

function drawTop3List(
  ctx: CanvasRenderingContext2D,
  entries: PosterEntry[],
  config: PosterConfig,
  theme: ThemePalette,
  W: number,
  startY: number,
  availH: number,
  isStory: boolean,
): void {
  const list = entries.slice(0, 3);
  const cardW = W - (isStory ? 120 : 140);
  const x = (W - cardW) / 2;
  const gap = isStory ? 28 : 20;
  const rowH = Math.min(isStory ? 235 : 158, (availH - gap * Math.max(0, list.length - 1)) / Math.max(1, list.length));

  const rankLabels = ['1ST', '2ND', '3RD'];

  list.forEach((entry, idx) => {
    const y = startY + idx * (rowH + gap);
    const isFirst = idx === 0;

    ctx.save();
    drawRoundRect(ctx, x, y, cardW, rowH, 28);
    ctx.fillStyle = theme.panelBg;
    ctx.fill();
    ctx.lineWidth = isFirst ? 3 : 1.8;
    ctx.strokeStyle = isFirst ? theme.accent : theme.panelBorder;
    ctx.stroke();
    ctx.restore();

    // Rank badge circle
    const badgeR = isStory ? 44 : 34;
    const badgeX = x + (isStory ? 74 : 58);
    const midY = y + rowH / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(badgeX, midY, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = isFirst ? theme.avatarBg : theme.pillBg;
    ctx.fill();
    ctx.fillStyle = isFirst ? theme.avatarText : theme.pillText;
    ctx.font = `700 ${isStory ? 26 : 20}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankLabels[idx] ?? `#${idx + 1}`, badgeX, midY + 1);
    ctx.restore();

    // Student Name + Class & meta
    const textX = badgeX + badgeR + (isStory ? 34 : 26);
    const maxNameW = cardW - (isStory ? 380 : 320);
    const nameSize = fitFontSize(
      ctx,
      entry.studentName,
      maxNameW,
      isStory ? 42 : 34,
      24,
      '700',
      '"Plus Jakarta Sans", sans-serif',
    );
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.textPrimary;
    ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(entry.studentName, textX, midY - (isStory ? 20 : 16));

    const metaParts: string[] = [];
    if (config.showClass && entry.className) metaParts.push(entry.className);
    if (config.showAyahs) metaParts.push(`${entry.ayahsRecited.toLocaleString()} ayahs`);
    if (config.showStreak) metaParts.push(`${entry.streakDays}d streak`);
    ctx.fillStyle = theme.textMuted;
    ctx.font = `500 ${isStory ? 24 : 19}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(metaParts.join('  ·  '), textX, midY + (isStory ? 26 : 20));

    // Right side Juz value
    const rightX = x + cardW - (isStory ? 44 : 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${isStory ? 64 : 48}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(`${entry.juzRead}`, rightX, midY - (isStory ? 12 : 10));

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 ${isStory ? 20 : 16}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('JUZ', rightX, midY + (isStory ? 30 : 24));
  });
}

function drawImageWithFit(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  fit: 'cover' | 'contain',
): void {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = targetW / targetH;

  let drawW = targetW;
  let drawH = targetH;
  let offsetX = 0;
  let offsetY = 0;

  if (fit === 'cover') {
    if (imgRatio > targetRatio) {
      drawH = targetH;
      drawW = drawH * imgRatio;
      offsetX = (targetW - drawW) / 2;
    } else {
      drawW = targetW;
      drawH = drawW / imgRatio;
      offsetY = (targetH - drawH) / 2;
    }
  } else {
    if (imgRatio > targetRatio) {
      drawW = targetW;
      drawH = drawW / imgRatio;
      offsetY = (targetH - drawH) / 2;
    } else {
      drawH = targetH;
      drawW = drawH * imgRatio;
      offsetX = (targetW - drawW) / 2;
    }
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawWavyLines(
  ctx: CanvasRenderingContext2D,
  W: number,
  startY: number,
  lineCount: number,
  stepY: number,
  amp: number,
  color: string,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < lineCount; i += 1) {
    const baseY = startY + i * stepY;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 24) {
      const wave =
        Math.sin((x / W) * Math.PI * 2.2 + i * 0.12) * amp +
        Math.cos((x / W) * Math.PI * 1.1 - i * 0.08) * (amp * 0.45);
      if (x === -20) ctx.moveTo(x, baseY + wave);
      else ctx.lineTo(x, baseY + wave);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Dedicated photo-free adaptation of the Crimson Wave congratulatory poster.
 * Clean white background with subtle flowing wave lines, bold diagonal
 * crimson-to-rose ribbon, offset gold geometric frame lines, and centered
 * institutional footer. Zero photo/portrait section — the full ribbon showcases
 * our Tharteel daily top reciter content cleanly.
 */
function renderCrimsonWavePoster(
  ctx: CanvasRenderingContext2D,
  config: PosterConfig,
  logoImage?: HTMLImageElement | null,
): void {
  const isStory = config.format === 'story';
  const W = 1080;
  const H = isStory ? 1920 : 1080;
  const cx = W / 2;

  const gold = '#c89b3c';
  const goldLight = '#f4d98e';
  const crimsonDeep = '#9c1643';
  const crimsonMid = '#c11e4e';
  const crimsonBright = '#df315e';
  const inkDark = '#18181b';
  const inkMuted = '#52525b';

  // Crisp pure white base
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Subtle flowing concentric gray wave lines across top and bottom thirds
  drawWavyLines(ctx, W, isStory ? 40 : 10, isStory ? 18 : 13, 18, 22, 'rgba(180, 178, 175, 0.28)');
  drawWavyLines(
    ctx,
    W,
    isStory ? H - 360 : H - 230,
    isStory ? 14 : 10,
    18,
    20,
    'rgba(180, 178, 175, 0.24)',
  );

  // === Top Header Bar ===
  const topY = isStory ? 105 : 68;
  const badgeText = (config.badgeText || 'DAILY TOP RECITER').toUpperCase();
  ctx.font = `700 ${isStory ? 22 : 17}px "Plus Jakarta Sans", sans-serif`;
  const badgeW = Math.max(210, ctx.measureText(badgeText).width + 48);
  const badgeH = isStory ? 48 : 38;
  drawRoundRect(ctx, 64, topY, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = '#fdf2f5';
  ctx.fill();
  ctx.strokeStyle = 'rgba(193, 30, 78, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = crimsonMid;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 64 + badgeW / 2, topY + badgeH / 2 + 1);

  // Top-right Huda calligraphic logo (preserves natural wide aspect ratio!)
  if (config.showLogo && logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const aspect = logoImage.naturalWidth / Math.max(1, logoImage.naturalHeight);
    const logoH = isStory ? 66 : 50;
    const logoW = Math.min(isStory ? 240 : 190, logoH * aspect);
    const padX = isStory ? 14 : 10;
    const padY = isStory ? 8 : 6;
    const boxW = logoW + padX * 2;
    const boxH = logoH + padY * 2;
    const lx = W - 64 - boxW;
    const ly = topY + (badgeH - boxH) / 2;

    ctx.save();
    drawRoundRect(ctx, lx, ly, boxW, boxH, 14);
    ctx.fillStyle = '#0b0b0b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 155, 60, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.drawImage(logoImage, lx + padX, ly + padY, logoW, logoH);
    ctx.restore();
  } else {
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkDark;
    ctx.font = `700 ${isStory ? 26 : 20}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(config.campaignName.toUpperCase(), W - 64, topY + badgeH / 2 + 1);
  }

  // === Signature Diagonal Curved Crimson Ribbon (Full Width, Photo-Free) ===
  const ribbonTopLeft = isStory ? 340 : 196;
  const ribbonTopRight = isStory ? 440 : 268;
  const ribbonBottomLeft = isStory ? H - 360 : H - 196;
  const ribbonBottomRight = isStory ? H - 430 : H - 242;

  // Offset thin gold geometric frame lines peeking cleanly behind the ribbon
  ctx.save();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  // Upper-right peeking gold corner bracket
  ctx.beginPath();
  ctx.moveTo(W - 340, ribbonTopRight - 36);
  ctx.lineTo(W - 110, ribbonTopRight - 58);
  ctx.lineTo(W - 94, ribbonTopRight + 70);
  ctx.stroke();

  // Lower-left peeking gold corner bracket
  ctx.beginPath();
  ctx.moveTo(92, ribbonBottomLeft - 48);
  ctx.lineTo(106, ribbonBottomLeft + 34);
  ctx.lineTo(310, ribbonBottomLeft + 10);
  ctx.stroke();
  ctx.restore();

  // Main Crimson-to-Rose sweeping curved ribbon
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, ribbonTopLeft);
  ctx.quadraticCurveTo(W * 0.42, ribbonTopLeft + 62, W, ribbonTopRight);
  ctx.lineTo(W, ribbonBottomRight);
  ctx.quadraticCurveTo(W * 0.56, ribbonBottomRight + 62, 0, ribbonBottomLeft);
  ctx.closePath();

  const ribbonGrad = ctx.createLinearGradient(0, ribbonTopLeft, W, ribbonBottomRight);
  ribbonGrad.addColorStop(0, crimsonDeep);
  ribbonGrad.addColorStop(0.55, crimsonMid);
  ribbonGrad.addColorStop(1, crimsonBright);
  ctx.fillStyle = ribbonGrad;
  ctx.fill();

  // Subtle decorative sheen / radial highlight inside the ribbon
  ctx.clip();
  const sheen = ctx.createRadialGradient(W * 0.72, (ribbonTopRight + ribbonBottomRight) / 2, 30, W * 0.72, (ribbonTopRight + ribbonBottomRight) / 2, 520);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();

  // Fine sweeping gold underline right below the ribbon (matching reference poster)
  ctx.save();
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, ribbonBottomLeft + 24);
  ctx.quadraticCurveTo(W * 0.55, ribbonBottomRight + 86, W, ribbonBottomRight + 24);
  ctx.stroke();
  ctx.restore();

  // Subtle subtle date & class line positioned cleanly above the ribbon left/right
  const metaParts: string[] = [];
  if (config.showDate && config.date) metaParts.push(formatDisplayDate(config.date));
  if (config.scopeLabel) metaParts.push(config.scopeLabel);
  if (metaParts.length > 0) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = inkMuted;
    ctx.font = `600 ${isStory ? 23 : 17}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(metaParts.join('  ·  '), 64, ribbonTopLeft - (isStory ? 54 : 36));
  }

  // === Main Content Inside the Ribbon ===
  const contentTop = Math.max(ribbonTopLeft, ribbonTopRight) + (isStory ? 90 : 54);
  const contentBottom = Math.min(ribbonBottomLeft, ribbonBottomRight) - (isStory ? 90 : 38);
  const contentH = contentBottom - contentTop;
  const contentMidY = contentTop + contentH / 2;

  if (config.entries.length === 0) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${isStory ? 38 : 30}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('No recitation logged for this date yet', cx, contentMidY - 18);
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `500 ${isStory ? 24 : 19}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('Select another date or class to generate a poster', cx, contentMidY + 26);
  } else if (config.layoutMode === 'top3' && config.entries.length >= 2) {
    // Top 3 leaderboard cleanly arranged inside the crimson wave band
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const headSize = fitFontSize(
      ctx,
      config.headline,
      W - 140,
      isStory ? 56 : 42,
      26,
      'italic 400',
      '"Instrument Serif", Georgia, serif',
    );
    ctx.fillStyle = goldLight;
    ctx.font = `italic 400 ${headSize}px "Instrument Serif", Georgia, serif`;
    ctx.fillText(config.headline, cx, contentTop + (isStory ? 50 : 28));

    const listTop = contentTop + (isStory ? 130 : 84);
    const listAvail = contentBottom - listTop - (config.duaNote.trim() ? (isStory ? 90 : 56) : 12);
    const list = config.entries.slice(0, 3);
    const gap = isStory ? 24 : 16;
    const rowH = Math.min(isStory ? 200 : 122, (listAvail - gap * (list.length - 1)) / list.length);
    const cardW = W - 128;
    const cardX = 64;
    const rankLabels = ['1ST', '2ND', '3RD'];

    list.forEach((entry, idx) => {
      const y = listTop + idx * (rowH + gap);
      const isFirst = idx === 0;
      drawRoundRect(ctx, cardX, y, cardW, rowH, 24);
      ctx.fillStyle = isFirst ? 'rgba(255, 255, 255, 0.18)' : 'rgba(255, 255, 255, 0.10)';
      ctx.fill();
      ctx.strokeStyle = isFirst ? goldLight : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isFirst ? 2.6 : 1.4;
      ctx.stroke();

      const midY = y + rowH / 2;
      const badgeR = isStory ? 40 : 30;
      const bx = cardX + (isStory ? 66 : 52);
      ctx.beginPath();
      ctx.arc(bx, midY, badgeR, 0, Math.PI * 2);
      ctx.fillStyle = isFirst ? goldLight : 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.fillStyle = isFirst ? crimsonDeep : '#ffffff';
      ctx.font = `700 ${isStory ? 24 : 18}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(rankLabels[idx] ?? `#${idx + 1}`, bx, midY + 1);

      const textX = bx + badgeR + (isStory ? 30 : 24);
      const nameSize = fitFontSize(
        ctx,
        entry.studentName,
        cardW - (isStory ? 330 : 280),
        isStory ? 40 : 30,
        22,
        '700',
        '"Plus Jakarta Sans", sans-serif',
      );
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(entry.studentName, textX, midY - (isStory ? 18 : 14));

      const sub: string[] = [];
      if (config.showClass && entry.className) sub.push(entry.className);
      if (config.showAyahs) sub.push(`${entry.ayahsRecited.toLocaleString()} ayahs`);
      if (config.showStreak) sub.push(`${entry.streakDays}d streak`);
      ctx.fillStyle = 'rgba(255, 240, 245, 0.85)';
      ctx.font = `500 ${isStory ? 22 : 17}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(sub.join('  ·  '), textX, midY + (isStory ? 22 : 17));

      const rx = cardX + cardW - 36;
      ctx.textAlign = 'right';
      ctx.fillStyle = goldLight;
      ctx.font = `700 ${isStory ? 56 : 42}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`${entry.juzRead}`, rx, midY - (isStory ? 10 : 8));
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${isStory ? 19 : 14}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText('JUZ', rx, midY + (isStory ? 28 : 22));
    });

    if (config.duaNote.trim()) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff5df';
      ctx.font = `italic 400 ${isStory ? 34 : 25}px "Instrument Serif", Georgia, serif`;
      const lines = wrapText(ctx, config.duaNote, W - 160, 2);
      lines.forEach((line, i) => {
        ctx.fillText(line, cx, contentBottom - (isStory ? 36 : 16) + i * 28);
      });
    }
  } else {
    // === #1 Winner Spotlight (Photo-Free Editorial Composition) ===
    const winner = config.entries[0];
    const chips: string[] = [];
    if (config.showAyahs) chips.push(`${winner.ayahsRecited.toLocaleString()} Ayahs`);
    if (config.showStreak) chips.push(`${winner.streakDays} Day Streak`);
    if (winner.fullJuzCompleted > 0) chips.push(`${winner.fullJuzCompleted} Full Juz`);

    if (!isStory) {
      // Square: Bold Left Editorial Copy + Right Sculptural Juz Metric Card (replaces photo cleanly!)
      const leftX = 72;
      const leftW = 540;
      const rightX = 640;
      const rightW = 368;

      // Left Column — Kicker, Headline, Large Gold Student Name, Class pill, Dua
      let ly = contentMidY - 148;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
      const kickerLines = wrapText(ctx, config.headline, leftW, 2);
      kickerLines.forEach((line) => {
        ctx.fillText(line, leftX, ly);
        ly += 30;
      });

      ly += 12;

      if (config.showClass && winner.className) {
        const clsText = winner.className.toUpperCase();
        ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
        const cw = Math.max(118, ctx.measureText(clsText).width + 38);
        drawRoundRect(ctx, leftX, ly - 17, cw, 34, 17);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(244, 217, 142, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = goldLight;
        ctx.textAlign = 'center';
        ctx.fillText(clsText, leftX + cw / 2, ly + 1);
        ctx.textAlign = 'left';
        ly += 54;
      }

      // Big sculptural gold student name (echoing the bold Malayalam name styling in reference!)
      const nameSize = fitFontSize(
        ctx,
        winner.studentName,
        leftW,
        68,
        38,
        '700',
        '"Plus Jakarta Sans", sans-serif',
      );
      const nameLines = wrapText(ctx, winner.studentName, leftW, 2);
      ctx.fillStyle = goldLight;
      ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
      nameLines.forEach((line) => {
        ctx.fillText(line, leftX, ly + nameSize * 0.25);
        ly += nameSize * 1.08;
      });

      if (config.duaNote.trim()) {
        ly += 16;
        ctx.fillStyle = 'rgba(255, 245, 223, 0.94)';
        ctx.font = 'italic 400 29px "Instrument Serif", Georgia, serif';
        const duaLines = wrapText(ctx, config.duaNote, leftW, 2);
        duaLines.forEach((line) => {
          ctx.fillText(line, leftX, ly);
          ly += 34;
        });
      }

      // Right Column — Glass Stat Panel replacing the removed photo cleanly!
      const panelH = 340;
      const panelY = contentMidY - panelH / 2 + 8;
      drawRoundRect(ctx, rightX, panelY, rightW, panelH, 32);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 217, 142, 0.65)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      const rcx = rightX + rightW / 2;
      drawCrown(ctx, rcx, panelY + 58, 0.95, goldLight);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 112px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${winner.juzRead}`, rcx, panelY + 158);

      ctx.fillStyle = goldLight;
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('JUZ RECITED TODAY', rcx, panelY + 224);

      if (chips.length > 0) {
        const chipSummary = chips.slice(0, 2).join('  ·  ');
        ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
        const sw = Math.min(rightW - 44, ctx.measureText(chipSummary).width + 36);
        drawRoundRect(ctx, rcx - sw / 2, panelY + 266, sw, 38, 19);
        ctx.fillStyle = 'rgba(156, 22, 67, 0.48)';
        ctx.fill();
        ctx.fillStyle = '#fff6e0';
        ctx.fillText(chipSummary, rcx, panelY + 286);
      }
    } else {
      // Story (1080×1920): Centered Vertical Editorial Layout (no photo!)
      let sy = contentTop + 40;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const headSize = fitFontSize(
        ctx,
        config.headline,
        W - 140,
        56,
        30,
        'italic 400',
        '"Instrument Serif", Georgia, serif',
      );
      ctx.fillStyle = '#ffffff';
      ctx.font = `italic 400 ${headSize}px "Instrument Serif", Georgia, serif`;
      const headLines = wrapText(ctx, config.headline, W - 140, 2);
      headLines.forEach((line) => {
        ctx.fillText(line, cx, sy);
        sy += headSize * 1.1;
      });

      sy += 34;

      // Prominent Glass Juz Hero Card
      const panelW = W - 160;
      const panelH = 420;
      drawRoundRect(ctx, cx - panelW / 2, sy, panelW, panelH, 38);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 217, 142, 0.65)';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      drawCrown(ctx, cx, sy + 72, 1.15, goldLight);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 156px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${winner.juzRead}`, cx, sy + 206);
      ctx.fillStyle = goldLight;
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('JUZ RECITED TODAY', cx, sy + 300);

      if (chips.length > 0) {
        const chipSummary = chips.join('  ·  ');
        ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
        const sw = Math.min(panelW - 60, ctx.measureText(chipSummary).width + 48);
        drawRoundRect(ctx, cx - sw / 2, sy + 344, sw, 46, 23);
        ctx.fillStyle = 'rgba(156, 22, 67, 0.5)';
        ctx.fill();
        ctx.fillStyle = '#fff6e0';
        ctx.fillText(chipSummary, cx, sy + 368);
      }

      sy += panelH + 88;

      const nameSize = fitFontSize(
        ctx,
        winner.studentName,
        W - 140,
        74,
        40,
        '700',
        '"Plus Jakarta Sans", sans-serif',
      );
      ctx.fillStyle = goldLight;
      ctx.font = `700 ${nameSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(winner.studentName, cx, sy);
      sy += 62;

      if (config.showClass && winner.className) {
        const clsText = winner.className.toUpperCase();
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        const cw = Math.max(150, ctx.measureText(clsText).width + 52);
        drawRoundRect(ctx, cx - cw / 2, sy - 22, cw, 44, 22);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(clsText, cx, sy + 1);
        sy += 74;
      }

      if (config.duaNote.trim()) {
        ctx.fillStyle = '#fff5df';
        ctx.font = 'italic 400 38px "Instrument Serif", Georgia, serif';
        const duaLines = wrapText(ctx, config.duaNote, W - 180, 2);
        duaLines.forEach((line) => {
          ctx.fillText(line, cx, sy);
          sy += 46;
        });
      }
    }
  }

  // === Centered White Institutional Footer (matching reference bottom bar) ===
  const footerParts = config.footerText.split(/[·|]/).map((s) => s.trim()).filter(Boolean);
  const footerOrg = (footerParts[0] || 'DARUL HASANATH').toUpperCase();
  const footerSub = footerParts.slice(1).join(' · ') || 'Huda · Quran Completion Campaign';
  const footerCenterY = isStory ? H - 155 : H - 82;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkDark;
  ctx.font = `700 ${isStory ? 34 : 26}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(footerOrg, cx, footerCenterY - (isStory ? 18 : 13));

  ctx.fillStyle = inkMuted;
  ctx.font = `500 ${isStory ? 22 : 16}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(footerSub, cx, footerCenterY + (isStory ? 20 : 16));
}

export function renderDailyPosterToCanvas(
  canvas: HTMLCanvasElement,
  config: PosterConfig,
  logoImage?: HTMLImageElement | null,
  customTemplateImage?: HTMLImageElement | null,
): void {
  const isStory = config.format === 'story';
  const W = 1080;
  const H = isStory ? 1920 : 1080;

  if (canvas.width !== W) canvas.width = W;
  if (canvas.height !== H) canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const baseTheme = THEMES[config.template];
  const hasCustomTemplate = Boolean(
    customTemplateImage &&
      customTemplateImage.complete &&
      customTemplateImage.naturalWidth > 0,
  );

  // Use dedicated photo-free Crimson Wave renderer when no custom image template is uploaded
  if (!hasCustomTemplate && config.template === 'crimson_wave') {
    renderCrimsonWavePoster(ctx, config, logoImage);
    return;
  }
  const textTone = config.customTemplateTextTone ?? 'theme';
  const theme: ThemePalette =
    hasCustomTemplate && textTone === 'light'
      ? {
          ...baseTheme,
          textPrimary: '#fdfbf6',
          textSecondary: '#e8e4da',
          textMuted: '#cbc4b4',
          accent: '#e2bd68',
          accentSoft: '#f6e6b8',
          pillBg: 'rgba(0, 0, 0, 0.38)',
          pillText: '#fdfbf6',
          panelBg: 'rgba(0, 0, 0, 0.36)',
          panelBorder: 'rgba(255, 255, 255, 0.30)',
          decorLine: 'rgba(255, 255, 255, 0.32)',
          avatarBg: '#e2bd68',
          avatarText: '#141a17',
        }
      : hasCustomTemplate && textTone === 'dark'
        ? {
            ...baseTheme,
            textPrimary: '#13221b',
            textSecondary: '#2d3f36',
            textMuted: '#53645b',
            accent: '#0e4a38',
            accentSoft: '#0e4a38',
            pillBg: 'rgba(255, 255, 255, 0.72)',
            pillText: '#0e4a38',
            panelBg: 'rgba(255, 255, 255, 0.72)',
            panelBorder: 'rgba(14, 74, 56, 0.25)',
            decorLine: 'rgba(14, 74, 56, 0.28)',
            avatarBg: '#0e4a38',
            avatarText: '#fdfbf6',
          }
        : baseTheme;

  const cx = W / 2;

  // Background gradient (also serves as letterbox fill for 'contain' mode)
  const grad = ctx.createLinearGradient(0, 0, W * 0.25, H);
  grad.addColorStop(0, baseTheme.bgTop);
  grad.addColorStop(1, baseTheme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (hasCustomTemplate && customTemplateImage) {
    drawImageWithFit(ctx, customTemplateImage, W, H, config.customTemplateFit ?? 'cover');

    const overlayAlpha = Math.max(0, Math.min(0.85, config.customTemplateOverlayOpacity ?? 0));
    if (overlayAlpha > 0) {
      ctx.fillStyle =
        textTone === 'dark'
          ? `rgba(255, 255, 255, ${overlayAlpha})`
          : `rgba(8, 22, 17, ${overlayAlpha})`;
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    // Ambient center glow on built-in templates
    const glow = ctx.createRadialGradient(cx, H * 0.42, 40, cx, H * 0.42, W * 0.65);
    glow.addColorStop(0, baseTheme.glow);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // Architectural double frame border & corner stars (toggleable for custom templates)
  const padOuter = isStory ? 44 : 38;
  const padInner = padOuter + 14;
  const shouldDrawFrame = config.showTemplateFrame ?? !hasCustomTemplate;
  if (shouldDrawFrame) {
    ctx.save();
    drawRoundRect(ctx, padOuter, padOuter, W - padOuter * 2, H - padOuter * 2, 32);
    ctx.strokeStyle = theme.decorLine;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawRoundRect(ctx, padInner, padInner, W - padInner * 2, H - padInner * 2, 24);
    ctx.strokeStyle = theme.decorLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    const starOffset = padInner + 28;
    drawEightPointStar(ctx, starOffset, starOffset, 18, theme.decorLine, 1.5);
    drawEightPointStar(ctx, W - starOffset, starOffset, 18, theme.decorLine, 1.5);
    drawEightPointStar(ctx, starOffset, H - starOffset, 18, theme.decorLine, 1.5);
    drawEightPointStar(ctx, W - starOffset, H - starOffset, 18, theme.decorLine, 1.5);
  }

  // Top Header: Logo + Campaign Name
  let y = isStory ? 128 : 96;

  if (config.showLogo && logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    const aspect = logoImage.naturalWidth / Math.max(1, logoImage.naturalHeight);
    const logoH = isStory ? 72 : 52;
    const logoW = Math.min(isStory ? 280 : 220, logoH * aspect);
    const padX = isStory ? 18 : 14;
    const padY = isStory ? 10 : 8;
    const boxW = logoW + padX * 2;
    const boxH = logoH + padY * 2;

    ctx.save();
    drawRoundRect(ctx, cx - boxW / 2, y, boxW, boxH, 16);
    ctx.fillStyle = '#0b0b0b';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.drawImage(logoImage, cx - logoW / 2, y + padY, logoW, logoH);
    ctx.restore();

    y += boxH + (isStory ? 28 : 18);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.accentSoft;
  ctx.font = `700 ${isStory ? 28 : 22}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(config.campaignName.toUpperCase(), cx, y);
  y += isStory ? 56 : 42;

  // Badge pill ("DAILY TOP RECITER")
  const badgeText = (config.badgeText || 'DAILY TOP RECITER').toUpperCase();
  ctx.font = `700 ${isStory ? 24 : 19}px "Plus Jakarta Sans", sans-serif`;
  const badgeW = Math.max(240, ctx.measureText(badgeText).width + 64);
  const badgeH = isStory ? 50 : 40;
  drawRoundRect(ctx, cx - badgeW / 2, y - badgeH / 2, badgeW, badgeH, badgeH / 2);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.strokeStyle = theme.decorLine;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = theme.pillText;
  ctx.fillText(badgeText, cx, y + 1);
  y += isStory ? 84 : 58;

  // Headline (editorial italic serif accent look)
  const headlineSize = fitFontSize(
    ctx,
    config.headline,
    W - 180,
    isStory ? 62 : 44,
    28,
    'italic 400',
    '"Instrument Serif", Georgia, serif',
  );
  ctx.fillStyle = theme.textPrimary;
  ctx.font = `italic 400 ${headlineSize}px "Instrument Serif", Georgia, serif`;
  ctx.fillText(config.headline, cx, y);
  y += isStory ? 56 : 42;

  // Date & Scope subline
  const subParts: string[] = [];
  if (config.showDate && config.date) subParts.push(formatDisplayDate(config.date));
  if (config.scopeLabel) subParts.push(config.scopeLabel);
  if (subParts.length > 0) {
    ctx.fillStyle = theme.textMuted;
    ctx.font = `500 ${isStory ? 24 : 19}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(subParts.join('  ·  '), cx, y);
    y += isStory ? 64 : 44;
  } else {
    y += isStory ? 34 : 24;
  }

  // Reserve footer space
  const footerReserve = isStory ? 225 : 145;
  const availH = H - footerReserve - y;

  // Center Body (Winner spotlight OR Top 3 podium OR empty placeholder)
  if (config.entries.length === 0) {
    ctx.save();
    const emptyW = W - 160;
    const emptyH = Math.min(availH, isStory ? 440 : 300);
    drawRoundRect(ctx, (W - emptyW) / 2, y + 20, emptyW, emptyH, 32);
    ctx.fillStyle = theme.panelBg;
    ctx.fill();
    ctx.strokeStyle = theme.panelBorder;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = theme.textSecondary;
    ctx.font = `600 ${isStory ? 32 : 26}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('No recitation logged for this date yet', cx, y + 20 + emptyH / 2 - 14);
    ctx.fillStyle = theme.textMuted;
    ctx.font = `400 ${isStory ? 22 : 18}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('Select another date or class to generate a poster', cx, y + 20 + emptyH / 2 + 24);
    ctx.restore();
  } else if (config.layoutMode === 'top3' && config.entries.length >= 2) {
    drawTop3List(ctx, config.entries, config, theme, W, y, availH, isStory);
  } else {
    drawWinnerSpotlight(ctx, config.entries[0], config, theme, W, y, availH, isStory);
  }

  // Bottom Dua / Note + Institution Footer
  const footerBottomY = H - (isStory ? 110 : 84);
  if (config.duaNote.trim()) {
    ctx.fillStyle = theme.textSecondary;
    ctx.font = `italic 400 ${isStory ? 34 : 25}px "Instrument Serif", Georgia, serif`;
    const lines = wrapText(ctx, config.duaNote, W - 200, 2);
    const lineStep = isStory ? 40 : 30;
    const startDuaY = footerBottomY - (isStory ? 96 : 64) - (lines.length - 1) * (lineStep / 2);
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, startDuaY + i * lineStep);
    });
  }

  ctx.save();
  ctx.strokeStyle = theme.decorLine;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 100, footerBottomY - (isStory ? 34 : 26));
  ctx.lineTo(cx + 100, footerBottomY - (isStory ? 34 : 26));
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = theme.accentSoft;
  ctx.font = `600 ${isStory ? 22 : 18}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(config.footerText, cx, footerBottomY);
}
