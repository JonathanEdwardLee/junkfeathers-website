export type ShareCardMode = "overall" | "daily" | "scale";

export interface ShareCardSnapshot {
  totalExp: number;
  overallLevel: number;
  overallNextExp: number;
  overallFloorExp: number;
  totalMinutes: number;
  practiceDays: number;
  todaySeconds: number;
  dailyGoalMinutes: number;
  dailyComplete: boolean;
  fastestText: string;
  topScaleName: string;
  topScaleLevel: number;
  topScaleSeconds: number;
  activeScaleName: string;
  activeScaleLevel: number;
  activeScaleSeconds: number;
  weekBars: { label: string; ratio: number }[];
}

// Curated 16-color OLED Monochrome + Gold palette for crisp, compact animated GIFs.
const GIF_PALETTE: [number, number, number][] = [
  [0, 0, 0],        // 0: #000000 pure OLED black
  [10, 10, 10],     // 1: #0a0a0a surface
  [22, 22, 22],     // 2: #161616 panel
  [40, 40, 40],     // 3: #282828 hairline
  [70, 70, 70],     // 4: #464646 dim
  [112, 112, 112],  // 5: #707070 mid-dark
  [150, 150, 150],  // 6: #969696 mid
  [192, 192, 192],  // 7: #c0c0c0 strong
  [226, 226, 226],  // 8: #e2e2e2 near-white
  [255, 255, 255],  // 9: #ffffff crisp white
  [92, 68, 18],     // 10: deep gold
  [158, 118, 32],   // 11: dark gold
  [214, 158, 46],   // 12: mid gold
  [237, 172, 53],   // 13: #edac35 gold
  [255, 215, 106],  // 14: #ffd76a bright gold
  [255, 239, 179],  // 15: #ffefb3 highlight gold
];

function nearestPaletteIndex(r: number, g: number, b: number): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < GIF_PALETTE.length; i++) {
    const [pr, pg, pb] = GIF_PALETTE[i];
    const dr = r - pr;
    const dg = g - pg;
    const db = b - pb;
    const dist = dr * dr + dg * dg + db * db;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
      if (dist === 0) break;
    }
  }
  return best;
}

function formatDuration(seconds: number) {
  const whole = Math.max(0, Math.round(seconds));
  const hours = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  return hours ? `${hours}h ${mins}m` : `${mins}m ${secs}s`;
}

function formatClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function drawShareCardFrame(
  ctx: CanvasRenderingContext2D,
  size: number,
  data: ShareCardSnapshot,
  mode: ShareCardMode,
  frame = 0,
  totalFrames = 1,
) {
  const s = size / 1080;
  const phase = totalFrames > 1 ? frame / totalFrames : 0;
  const gold = "#ffd76a";
  const goldMid = "#edac35";

  ctx.save();
  ctx.scale(s, s);

  // Pure OLED black canvas
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, 1080, 1080);

  // Subtle scanlines
  ctx.fillStyle = "#0a0a0a";
  for (let y = 0; y < 1080; y += 8) {
    ctx.fillRect(0, y, 1080, 2);
  }

  // Animated shimmering gold milestone pixels (for animated GIF & celebration feel)
  const confettiCount = mode === "daily" || data.dailyComplete ? 28 : 16;
  for (let i = 0; i < confettiCount; i++) {
    const seedX = ((i * 197 + 61) % 940) + 70;
    const seedY = ((i * 313 + 91) % 940) + 70;
    const yPos = ((seedY + phase * 320 * (0.6 + (i % 3) * 0.25)) % 980) + 50;
    const px = 6 + (i % 3) * 4;
    ctx.fillStyle = i % 3 === 0 ? gold : i % 3 === 1 ? goldMid : "#707070";
    ctx.fillRect(Math.round(seedX), Math.round(yPos), px, px);
  }

  // Outer Orpheus hardware frame
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, 1008, 1008);

  // Inner hairline frame
  ctx.strokeStyle = "#282828";
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, 968, 968);

  // Corner mounting bolts
  const bolts: [number, number][] = [
    [68, 68],
    [1012, 68],
    [68, 1012],
    [1012, 1012],
  ];
  ctx.fillStyle = "#ffffff";
  for (const [bx, by] of bolts) {
    ctx.fillRect(bx - 5, by - 5, 10, 10);
  }

  // Top Header Strip
  const ledLit = totalFrames === 1 || Math.sin(phase * Math.PI * 2) > -0.25;
  ctx.fillStyle = ledLit ? gold : "#464646";
  ctx.fillRect(92, 106, 28, 12);

  ctx.fillStyle = "#969696";
  ctx.font = "700 24px monospace";
  ctx.textBaseline = "middle";
  ctx.fillText("GUITAR DISCIPLINE MACHINE // GDM-01", 138, 112);

  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.fillText("EXP RECORD", 988, 112);
  ctx.textAlign = "left";

  // Header divider
  ctx.fillStyle = "#282828";
  ctx.fillRect(92, 148, 896, 2);

  // Hero Milestone Panel
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(92, 182, 896, 340);
  ctx.strokeStyle = mode === "daily" && data.dailyComplete ? gold : "#ffffff";
  ctx.lineWidth = 3;
  ctx.strokeRect(92, 182, 896, 340);

  // Sweeping scanline inside hero panel during animation
  if (totalFrames > 1) {
    const sweepY = 186 + Math.round(phase * 330);
    ctx.fillStyle = "#161616";
    ctx.fillRect(95, sweepY, 890, 14);
  }

  let kicker = "OVERALL DISCIPLINE";
  let heroBig = `LV ${String(data.overallLevel).padStart(2, "0")}`;
  let heroSub = `${data.totalExp} EXP · ${data.totalMinutes} MIN LOGGED`;
  let barLabel = `${Math.max(0, data.overallNextExp - data.totalExp)} EXP TO LV ${data.overallLevel + 1}`;
  let progress =
    data.overallNextExp > data.overallFloorExp
      ? Math.min(1, (data.totalExp - data.overallFloorExp) / (data.overallNextExp - data.overallFloorExp))
      : 1;

  if (mode === "daily") {
    kicker = data.dailyComplete ? "DAILY QUEST COMPLETE" : "DAILY QUEST PROGRESS";
    heroBig = formatClock(data.todaySeconds);
    heroSub = `TARGET ${data.dailyGoalMinutes} MIN · ${data.practiceDays} PRACTICE ${data.practiceDays === 1 ? "DAY" : "DAYS"}`;
    progress = Math.min(1, data.todaySeconds / Math.max(60, data.dailyGoalMinutes * 60));
    barLabel = data.dailyComplete
      ? "DAILY TARGET REACHED"
      : `${Math.round(progress * 100)}% OF DAILY GOAL`;
  } else if (mode === "scale") {
    const scaleName = (data.topScaleSeconds > 0 ? data.topScaleName : data.activeScaleName).toUpperCase();
    const scaleLevel = data.topScaleSeconds > 0 ? data.topScaleLevel : data.activeScaleLevel;
    const scaleSecs = data.topScaleSeconds > 0 ? data.topScaleSeconds : data.activeScaleSeconds;
    kicker = "SCALE MASTERY";
    heroBig = `LV ${String(Math.max(1, scaleLevel)).padStart(2, "0")}`;
    heroSub = `${scaleName.slice(0, 28)} · ${formatDuration(scaleSecs)}`;
    progress = Math.min(1, Math.max(0.08, (scaleLevel % 10) / 10 || 0.25));
    barLabel = `ACTIVE PRACTICE DISCIPLINE · ${data.totalExp} TOTAL EXP`;
  }

  // Kicker badge
  ctx.fillStyle = gold;
  ctx.font = "700 26px monospace";
  ctx.fillText(kicker, 130, 232);

  // Big hero text
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 118px monospace";
  ctx.fillText(heroBig, 126, 336);

  // Hero subtitle
  ctx.fillStyle = "#c0c0c0";
  ctx.font = "700 28px monospace";
  ctx.fillText(heroSub, 130, 422);

  // Progress bar track + gold/white fill
  ctx.fillStyle = "#161616";
  ctx.fillRect(130, 456, 820, 24);
  ctx.strokeStyle = "#464646";
  ctx.lineWidth = 2;
  ctx.strokeRect(130, 456, 820, 24);

  const animatedProgress =
    totalFrames > 1
      ? progress * (0.86 + 0.14 * Math.sin(phase * Math.PI * 2))
      : progress;
  const fillW = Math.max(8, Math.round(816 * Math.min(1, Math.max(0, animatedProgress))));
  ctx.fillStyle = mode === "daily" && data.dailyComplete ? gold : "#ffffff";
  ctx.fillRect(132, 458, fillW, 20);

  ctx.fillStyle = "#969696";
  ctx.font = "700 20px monospace";
  ctx.textAlign = "right";
  ctx.fillText(barLabel, 950, 502);
  ctx.textAlign = "left";

  // 2-Column Stat Blocks
  const stats: [string, string][] = [
    ["PRACTICE DAYS", `${data.practiceDays} ${data.practiceDays === 1 ? "DAY" : "DAYS"}`],
    ["FASTEST PACE", data.fastestText === "—" ? "READY TO LOG" : data.fastestText.toUpperCase().slice(0, 24)],
  ];
  stats.forEach(([label, val], idx) => {
    const x = 92 + idx * 462;
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(x, 548, 434, 126);
    ctx.strokeStyle = "#464646";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 548, 434, 126);

    ctx.fillStyle = "#969696";
    ctx.font = "700 20px monospace";
    ctx.fillText(label, x + 26, 588);

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px monospace";
    ctx.fillText(val, x + 26, 636);
  });

  // 7-Day Discipline Bar Graph
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(92, 700, 896, 212);
  ctx.strokeStyle = "#464646";
  ctx.lineWidth = 2;
  ctx.strokeRect(92, 700, 896, 212);

  ctx.fillStyle = "#969696";
  ctx.font = "700 20px monospace";
  ctx.fillText("LAST 7 DAYS // DISCIPLINE LOG", 122, 736);

  const bars = data.weekBars.length ? data.weekBars : Array.from({ length: 7 }, (_, i) => ({
    label: ["M", "T", "W", "T", "F", "S", "S"][i],
    ratio: 0,
  }));
  const barGap = 22;
  const graphW = 836;
  const barW = Math.floor((graphW - barGap * (bars.length - 1)) / bars.length);
  const baseY = 868;
  const maxBarH = 98;

  bars.forEach((b, i) => {
    const bx = 122 + i * (barW + barGap);
    ctx.fillStyle = "#161616";
    ctx.fillRect(bx, baseY - maxBarH, barW, maxBarH);
    ctx.strokeStyle = "#282828";
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, baseY - maxBarH, barW, maxBarH);

    const h = Math.round(maxBarH * Math.min(1, Math.max(0, b.ratio)));
    if (h > 0) {
      ctx.fillStyle = i === bars.length - 1 ? gold : "#ffffff";
      ctx.fillRect(bx, baseY - h, barW, h);
    }

    ctx.fillStyle = i === bars.length - 1 ? "#ffffff" : "#969696";
    ctx.font = "700 20px monospace";
    ctx.textAlign = "center";
    ctx.fillText(b.label.toUpperCase(), bx + barW / 2, 892);
  });
  ctx.textAlign = "left";

  // Footer Brand Stamp
  ctx.fillStyle = "#282828";
  ctx.fillRect(92, 938, 896, 2);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 24px monospace";
  ctx.fillText("JUNKFEATHERS.COM/GUITAR-PRACTICE", 92, 976);

  ctx.fillStyle = gold;
  ctx.textAlign = "right";
  ctx.fillText("GDM-01 // ORPHEUS DECK", 988, 976);
  ctx.textAlign = "left";

  ctx.restore();
}

/**
 * Pure TypeScript GIF89a LZW encoder (4-bit 16-color global palette).
 * Produces compact, spec-compliant animated GIF blobs with zero dependencies.
 */
function encodeLzw(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;

  const out: number[] = [minCodeSize];
  const block: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const flushBlock = () => {
    if (block.length) {
      out.push(block.length, ...block);
      block.length = 0;
    }
  };

  const emit = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      block.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
      if (block.length === 255) flushBlock();
    }
  };

  let dict = new Map<number, number>();
  const resetDict = () => {
    dict = new Map();
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
  };

  emit(clearCode);
  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 8) | k;
    const found = dict.get(key);
    if (found !== undefined) {
      prefix = found;
    } else {
      emit(prefix);
      if (nextCode < 4096) {
        dict.set(key, nextCode++);
        if (nextCode > 1 << codeSize && codeSize < 12) codeSize++;
      } else {
        emit(clearCode);
        resetDict();
      }
      prefix = k;
    }
  }
  emit(prefix);
  emit(eoiCode);
  if (bitCount > 0) block.push(bitBuffer & 0xff);
  flushBlock();
  out.push(0); // block terminator
  return new Uint8Array(out);
}

export function renderShareCardGif(
  data: ShareCardSnapshot,
  mode: ShareCardMode,
  size = 480,
  frameCount = 12,
  delayCs = 12,
): Blob {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

  const chunks: Uint8Array[] = [];
  const pushBytes = (...bytes: number[]) => chunks.push(new Uint8Array(bytes));
  const le16 = (v: number) => [v & 0xff, (v >> 8) & 0xff];

  // Header: GIF89a
  pushBytes(0x47, 0x49, 0x46, 0x38, 0x39, 0x61);
  // Logical Screen Descriptor: width, height, GCT flag (0x80) | 4-bit color res (0x30) | size-1 (0x03) = 0xB3
  pushBytes(...le16(size), ...le16(size), 0xb3, 0x00, 0x00);

  // Global Color Table (16 RGB triples = 48 bytes)
  const gct: number[] = [];
  for (const [r, g, b] of GIF_PALETTE) gct.push(r, g, b);
  chunks.push(new Uint8Array(gct));

  // Netscape 2.0 Looping Extension (infinite loop)
  pushBytes(
    0x21, 0xff, 0x0b,
    0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
    0x03, 0x01, 0x00, 0x00, 0x00,
  );

  for (let f = 0; f < frameCount; f++) {
    drawShareCardFrame(ctx, size, data, mode, f, frameCount);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const indices = new Uint8Array(size * size);
    for (let i = 0, p = 0; i < indices.length; i++, p += 4) {
      indices[i] = nearestPaletteIndex(pixels[p], pixels[p + 1], pixels[p + 2]);
    }

    // Graphic Control Extension
    pushBytes(0x21, 0xf9, 0x04, 0x04, ...le16(delayCs), 0x00, 0x00);
    // Image Descriptor
    pushBytes(0x2c, 0x00, 0x00, 0x00, 0x00, ...le16(size), ...le16(size), 0x00);
    // LZW Image Data
    chunks.push(encodeLzw(indices, 4));
  }

  // GIF Trailer
  pushBytes(0x3b);
  return new Blob(chunks as BlobPart[], { type: "image/gif" });
}

export async function renderShareCardPng(
  data: ShareCardSnapshot,
  mode: ShareCardMode,
  size = 1080,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  drawShareCardFrame(ctx, size, data, mode, 0, 1);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("PNG export unavailable"));
    }, "image/png");
  });
}
