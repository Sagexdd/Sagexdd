import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const PROFILE_DIR = path.join(ROOT, "profile");
const CARDS_DIR = path.join(PROFILE_DIR, "cards");
const CONFIG_PATH = path.join(PROFILE_DIR, "config.json");
const DATA_PATH = path.join(PROFILE_DIR, "data", "github.json");
const AVATAR_PATH = path.join(PROFILE_DIR, "avatar.jpg");
const README_PATH = path.join(ROOT, "README.md");

const FONT_REG_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-400-normal.woff2"
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-700-normal.woff2"
);

const fontRegBuf = fs.readFileSync(FONT_REG_PATH);
const fontBoldBuf = fs.readFileSync(FONT_BOLD_PATH);
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));

function buildSampleData() {
  const weeks = [];
  const baseDate = new Date("2025-12-21T00:00:00Z");
  for (let w = 0; w < 52; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(baseDate.getTime() + (w * 7 + d) * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const hash = (w * 13 + d * 7) % 11;
      const inStreak = w >= 38 && w <= 41;
      const count = inStreak ? 5 + (d % 4) : hash > 6 ? hash - 4 : hash > 4 ? 1 : 0;
      const level =
        count === 0
          ? "NONE"
          : count <= 2
            ? "FIRST_QUARTILE"
            : count <= 4
              ? "SECOND_QUARTILE"
              : count <= 6
                ? "THIRD_QUARTILE"
                : "FOURTH_QUARTILE";
      contributionDays.push({ date: iso, contributionCount: count, contributionLevel: level });
    }
    weeks.push({ contributionDays });
  }
  return {
    isSample: true,
    stats: { commits: 420, prs: 18, issues: 12, stars: 19, repos: 10 },
    calendar: {
      totalContributions: 540,
      weeks,
      currentStreak: { count: 7, start: "2026-12-09", end: "2026-12-15" },
      longestStreak: { count: 28, start: "2026-09-13", end: "2026-10-10" },
    },
    languages: [
      { name: "TypeScript", color: "#3178C6", pct: 56 },
      { name: "JavaScript", color: "#F7DF1E", pct: 20 },
      { name: "Kotlin", color: "#7F52FF", pct: 12 },
      { name: "Go", color: "#00ADD8", pct: 7 },
      { name: "Python", color: "#3572A5", pct: 5 },
    ],
  };
}

let ghData = null;
if (fs.existsSync(DATA_PATH)) {
  try {
    ghData = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  } catch {
    ghData = null;
  }
}
if (!ghData) ghData = buildSampleData();

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

const FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

async function embedFonts(textContent) {
  const uniqueChars = Array.from(new Set(textContent + "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:-_()[]/#@$%&+>×→★ ")).join("");
  const regSub = await subsetFont(fontRegBuf, uniqueChars, { targetFormat: "woff2" });
  const boldSub = await subsetFont(fontBoldBuf, uniqueChars, { targetFormat: "woff2" });
  return `@font-face{font-family:'JetBrains Mono';font-weight:400;font-style:normal;src:url(data:font/woff2;base64,${regSub.toString("base64")}) format('woff2');}
@font-face{font-family:'JetBrains Mono';font-weight:700;font-style:normal;src:url(data:font/woff2;base64,${boldSub.toString("base64")}) format('woff2');}`;
}

async function loadPortraitGrid() {
  const raw = await sharp(AVATAR_PATH)
    .resize(40, 40, { fit: "cover", position: "centre" })
    .greyscale()
    .normalise()
    .raw()
    .toBuffer();

  const grid = [];
  for (let r = 0; r < 40; r++) {
    const row = [];
    for (let c = 0; c < 40; c++) {
      const lum = raw[r * 40 + c];
      // White / light plain backdrop -> empty square (level 0); dark ink/crown -> 1..6 intensity
      let level = 0;
      if (lum <= 228) {
        const darkness = (228 - lum) / 228; // 0..1
        level = Math.min(6, Math.max(1, Math.ceil(darkness * 6)));
      }
      row.push(level);
    }
    grid.push(row);
  }
  return grid;
}

function getIconPath(iconKey) {
  if (iconKey === "rhyvexa") {
    return {
      path: "M48 104h20v48H48zm32-24h20v96H80zm32-32h20v160h-20zm32 32h20v96h-20zm32 24h20v48h-20z",
      viewBox: "0 0 224 256",
    };
  }
  if (iconKey === "email") {
    return {
      path: "M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6zm2.5-.5L12 11.2 19.5 5.5h-15zm15.5 2.4-7.4 5.5a1 1 0 0 1-1.2 0L4 7.9V18h16V7.9z",
      viewBox: "0 0 24 24",
    };
  }
  const entry = simpleIcons[iconKey];
  if (entry) return { path: entry.path, viewBox: "0 0 24 24" };
  return { path: "M12 2L2 7l10 5 10-5-10-5zm0 7l10 5-10 5-10-5 10-5z", viewBox: "0 0 24 24" };
}

function wrapSvg({ width, height, fontCss, extraCss, body, theme }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>
    ${fontCss}
    svg { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .bg-card { fill: ${theme.card}; stroke: ${theme.border}; stroke-width: 1.5; }
    .txt-main { fill: ${theme.text}; }
    .txt-muted { fill: ${theme.muted}; }
    .txt-accent { fill: ${theme.squares[3]}; }
    @keyframes sqLoop {
      0% { opacity: 0.08; transform: scale(0.55); }
      7% { opacity: 1; transform: scale(1); }
      86% { opacity: 1; transform: scale(1); }
      94%, 100% { opacity: 0.08; transform: scale(0.55); }
    }
    @keyframes fadeLoop {
      0% { opacity: 0; }
      8%, 86% { opacity: 1; }
      95%, 100% { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
    ${extraCss || ""}
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="18" class="bg-card" />
  ${body}
</svg>`;
}

function sampleBadge(x, y, theme, isSample) {
  if (!isSample) return "";
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="94" height="22" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1" />
    <text x="47" y="14.5" text-anchor="middle" font-size="10" font-weight="700" class="txt-muted">Sample data</text>
  </g>`;
}

async function renderHeaderCard(mode, portraitGrid) {
  const theme = config.colors[mode];
  const width = 1280;
  const height = 420;
  const textAll = `${config.headerName.toUpperCase()} ${config.role} ${config.location} @${config.username} // READY`;
  const fontCss = await embedFonts(textAll);

  // Left: 40x40 portrait grid
  const pX0 = 36;
  const pY0 = 30;
  const cell = 7.5;
  const gap = 1.5;
  const step = cell + gap;
  let portraitRects = "";
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const lvl = portraitGrid[r][c];
      const fill = lvl === 0 ? theme.squares[0] : theme.portrait[lvl];
      const baseOp = lvl === 0 ? 0.35 : 1;
      const delay = ((r + c) * 0.018).toFixed(3);
      const cx = (pX0 + c * step + cell / 2).toFixed(1);
      const cy = (pY0 + r * step + cell / 2).toFixed(1);
      portraitRects += `<rect x="${(pX0 + c * step).toFixed(1)}" y="${(pY0 + r * step).toFixed(1)}" width="${cell}" height="${cell}" rx="2" fill="${fill}" style="opacity:${baseOp};transform-origin:${cx}px ${cy}px;animation:sqLoop 12s ease-out ${delay}s infinite;" />`;
    }
  }

  // Right: Name in 5x7 pixel font on backdrop graph
  const word = config.headerName.toUpperCase().slice(0, 8);
  const colsPerChar = 5;
  const charGap = 1;
  const totalWordCols = word.length * colsPerChar + (word.length - 1) * charGap;
  const gridCols = Math.max(totalWordCols + 4, 46);
  const gridRows = 11;
  const gCell = 14.5;
  const gGap = 3.5;
  const gStep = gCell + gGap;
  const gX0 = 434;
  const gY0 = 64;
  const startCol = Math.floor((gridCols - totalWordCols) / 2);
  const startRow = 2;

  const litSet = new Set();
  for (let ci = 0; ci < word.length; ci++) {
    const ch = word[ci];
    const mat = FONT_5X7[ch] || FONT_5X7[" "];
    const chCol0 = startCol + ci * (colsPerChar + charGap);
    for (let rr = 0; rr < 7; rr++) {
      for (let cc = 0; cc < 5; cc++) {
        if (mat[rr][cc] === "1") {
          litSet.add(`${startRow + rr},${chCol0 + cc}`);
        }
      }
    }
  }

  let nameRects = "";
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const isName = litSet.has(`${r},${c}`);
      const noise = (r * 19 + c * 31) % 7;
      const fill = isName
        ? theme.squares[4]
        : noise === 0
          ? theme.squares[1]
          : theme.squares[0];
      const rx = (gX0 + c * gStep).toFixed(1);
      const ry = (gY0 + r * gStep).toFixed(1);
      const cx = (gX0 + c * gStep + gCell / 2).toFixed(1);
      const cy = (gY0 + r * gStep + gCell / 2).toFixed(1);
      const delay = isName ? (0.4 + c * 0.032).toFixed(3) : ((r + c) * 0.015).toFixed(3);
      const anim = isName ? "namePop" : "bgSquareLoop";
      nameRects += `<rect x="${rx}" y="${ry}" width="${gCell}" height="${gCell}" rx="3.5" fill="${fill}" style="transform-origin:${cx}px ${cy}px;animation:${anim} 12s ease-out ${delay}s infinite;" />`;
    }
  }

  const extraCss = `
    @keyframes bgSquareLoop {
      0% { opacity: 0.12; transform: scale(0.6); }
      7%, 86% { opacity: 0.55; transform: scale(1); }
      94%, 100% { opacity: 0.12; transform: scale(0.6); }
    }
    @keyframes namePop {
      0% { opacity: 0.15; transform: scale(0.5); fill: ${theme.squares[1]}; }
      8%, 85% { opacity: 1; transform: scale(1); fill: ${theme.squares[3]}; }
      28% { fill: ${theme.squares[4]}; }
      94%, 100% { opacity: 0.15; transform: scale(0.5); }
    }
  `;

  const body = `
    <rect x="28" y="22" width="374" height="374" rx="14" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1" />
    ${portraitRects}
    <text x="436" y="46" font-size="12" font-weight="700" class="txt-accent" letter-spacing="1.6">@${esc(config.username)} // CONTRIBUTOR GRID</text>
    ${nameRects}
    <line x1="436" y1="286" x2="1244" y2="286" stroke="${theme.border}" stroke-width="1.2" />
    <text x="436" y="330" font-size="26" font-weight="700" class="txt-main">${esc(config.role)}</text>
    <rect x="436" y="352" width="14" height="14" rx="3" fill="${theme.squares[3]}" />
    <rect x="454" y="352" width="14" height="14" rx="3" fill="${theme.squares[2]}" />
    <rect x="472" y="352" width="14" height="14" rx="3" fill="${theme.squares[1]}" />
    <text x="498" y="364" font-size="16" font-weight="400" class="txt-muted">${esc(config.location)}  ·  Building systems in public &amp; mobile</text>
  `;

  return wrapSvg({ width, height, fontCss, extraCss, body, theme });
}

async function renderAboutCard(mode) {
  const theme = config.colors[mode];
  const width = 1280;
  const height = 250;
  const lines = config.about;
  const textAll = "git log --graph --oneline (HEAD -> main) " + lines.map((l) => `${shortHash(l.msg)} ${l.msg} ${l.date}`).join(" ");
  const fontCss = await embedFonts(textAll);

  const xRail = 54;
  const yStart = 84;
  const rowStep = 40;
  const lineLen = (lines.length - 1) * rowStep;

  let rowsSvg = "";
  lines.forEach((item, i) => {
    const y = yStart + i * rowStep;
    const hash = shortHash(item.msg);
    const delay = (0.18 + i * 0.22).toFixed(2);
    const dotFill = i === 0 ? theme.squares[4] : theme.squares[3];
    const headTag = i === 0 ? `  (HEAD -> main)` : "";
    rowsSvg += `
      <g style="animation:fadeLoop 12s ease-out ${delay}s infinite;">
        <rect x="${xRail - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${dotFill}" />
        <text x="82" y="${y + 4}" font-size="14" font-weight="700" class="txt-accent">${hash}</text>
        ${i === 0 ? `<text x="148" y="${y + 4}" font-size="14" font-weight="700" fill="${theme.squares[2]}">(HEAD -&gt; main)</text>` : ""}
        <text x="${i === 0 ? 286 : 152}" y="${y + 4}" font-size="14.5" font-weight="400" class="txt-main">${esc(item.msg)}</text>
        <text x="1244" y="${y + 4}" text-anchor="end" font-size="13" font-weight="400" class="txt-muted">${esc(item.date)}</text>
      </g>
    `;
  });

  const extraCss = `
    @keyframes drawLine {
      0% { stroke-dashoffset: ${lineLen}; }
      20%, 86% { stroke-dashoffset: 0; }
      95%, 100% { stroke-dashoffset: ${lineLen}; }
    }
  `;

  const body = `
    <text x="36" y="42" font-size="13" font-weight="700" class="txt-muted" letter-spacing="1.2">$ git log --graph --oneline -n 4</text>
    <line x1="${xRail}" y1="${yStart}" x2="${xRail}" y2="${yStart + lineLen}" stroke="${theme.squares[2]}" stroke-width="2.5" stroke-dasharray="${lineLen}" style="animation:drawLine 12s ease-out infinite;" />
    ${rowsSvg}
  `;
  return wrapSvg({ width, height, fontCss, extraCss, body, theme });
}

async function renderStackCard(mode) {
  const theme = config.colors[mode];
  const width = 1280;
  const height = 278;
  const items = config.stack.slice(0, 16);
  const textAll = "TECH STACK " + items.map((s) => s.name).join(" ");
  const fontCss = await embedFonts(textAll);

  const cols = 8;
  const tileW = 138;
  const tileH = 88;
  const gapX = 14.8;
  const gapY = 14;
  const x0 = 36;
  const y0 = 66;

  let tiles = "";
  items.forEach((item, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = (x0 + col * (tileW + gapX)).toFixed(1);
    const y = (y0 + row * (tileH + gapY)).toFixed(1);
    const cx = (Number(x) + tileW / 2).toFixed(1);
    const cy = (Number(y) + tileH / 2).toFixed(1);
    const delay = (0.06 * idx).toFixed(2);
    const icon = getIconPath(item.slug);
    tiles += `
      <g style="transform-origin:${cx}px ${cy}px;animation:sqLoop 12s ease-out ${delay}s infinite;">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2" />
        <g transform="translate(${(Number(x) + tileW / 2 - 14).toFixed(1)}, ${(Number(y) + 16).toFixed(1)}) scale(1.166)">
          <path d="${icon.path}" fill="${theme.squares[3]}" />
        </g>
        <text x="${cx}" y="${(Number(y) + 68).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" class="txt-main">${esc(item.name)}</text>
      </g>
    `;
  });

  const body = `
    <text x="36" y="42" font-size="13" font-weight="700" class="txt-muted" letter-spacing="1.2">STACK // VERIFIED ACROSS REPOSITORIES</text>
    ${tiles}
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

async function renderStatsCard(mode) {
  const theme = config.colors[mode];
  const width = 630;
  const height = 290;
  const s = ghData.stats;
  const items = [
    { label: "Commits", val: s.commits },
    { label: "PRs", val: s.prs },
    { label: "Issues", val: s.issues },
    { label: "Stars", val: s.stars },
    { label: "Repos", val: s.repos },
  ];
  const textAll = "STATS Sample data " + items.map((i) => `${i.label} ${i.val}`).join(" ");
  const fontCss = await embedFonts(textAll);

  const maxBlocks = 9;
  const maxLog = Math.max(...items.map((i) => Math.log10(i.val + 1)), 1);
  const colW = 92;
  const gap = 22;
  const x0 = 40;
  const baseY = 232;
  const blockW = 68;
  const blockH = 14;
  const blockGap = 4;

  let towers = "";
  items.forEach((item, idx) => {
    const cx = x0 + idx * (colW + gap) + colW / 2;
    const blocks = item.val === 0 ? 1 : Math.min(maxBlocks, Math.max(2, Math.round((Math.log10(item.val + 1) / maxLog) * maxBlocks)));
    let stackSvg = "";
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, Math.floor((b / maxBlocks) * 4) + 1);
      const delay = (0.12 * idx + 0.06 * b).toFixed(2);
      const bx = cx - blockW / 2;
      stackSvg += `<rect x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[shadeIdx]}" style="transform-origin:${cx}px ${by + blockH / 2}px;animation:sqLoop 12s ease-out ${delay}s infinite;" />`;
    }
    const numY = baseY - blocks * (blockH + blockGap) - 10;
    const numDelay = (0.12 * idx + 0.06 * blocks).toFixed(2);
    towers += `
      ${stackSvg}
      <text x="${cx}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" class="txt-main" style="animation:fadeLoop 12s ease-out ${numDelay}s infinite;">${item.val}</text>
      <text x="${cx}" y="${baseY + 24}" text-anchor="middle" font-size="12" font-weight="700" class="txt-muted">${item.label}</text>
    `;
  });

  const body = `
    <text x="28" y="38" font-size="13" font-weight="700" class="txt-muted" letter-spacing="1.2">STATS</text>
    ${sampleBadge(width - 118, 22, theme, ghData.isSample)}
    ${towers}
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

async function renderLanguagesCard(mode) {
  const theme = config.colors[mode];
  const width = 630;
  const height = 290;
  const langs = (ghData.languages || []).slice(0, 5);
  const textAll = "LANGUAGES Sample data " + langs.map((l) => `${l.name} ${l.pct}%`).join(" ");
  const fontCss = await embedFonts(textAll);

  // Build exact 100 squares allocating integer shares summing to 100
  const counts = langs.map((l) => Math.max(1, Math.round(l.pct)));
  let diff = 100 - counts.reduce((a, b) => a + b, 0);
  if (counts.length > 0) counts[0] = Math.max(1, counts[0] + diff);

  const langShades = [
    theme.squares[4],
    theme.squares[3],
    theme.squares[2],
    theme.squares[1],
    theme.muted,
  ];
  const squaresColors = [];
  langs.forEach((l, li) => {
    const shade = langShades[Math.min(langShades.length - 1, li)];
    for (let k = 0; k < counts[li] && squaresColors.length < 100; k++) {
      squaresColors.push(shade);
    }
  });
  while (squaresColors.length < 100) squaresColors.push(theme.squares[0]);

  const gX0 = 32;
  const gY0 = 66;
  const cSize = 16;
  const cGap = 3.5;
  const cStep = cSize + cGap;
  let gridSvg = "";
  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = (gX0 + col * cStep).toFixed(1);
    const y = (gY0 + row * cStep).toFixed(1);
    const cx = (Number(x) + cSize / 2).toFixed(1);
    const cy = (Number(y) + cSize / 2).toFixed(1);
    const delay = (i * 0.014).toFixed(3);
    gridSvg += `<rect x="${x}" y="${y}" width="${cSize}" height="${cSize}" rx="3.5" fill="${squaresColors[i]}" style="transform-origin:${cx}px ${cy}px;animation:sqLoop 12s ease-out ${delay}s infinite;" />`;
  }

  let legendSvg = "";
  langs.forEach((l, li) => {
    const y = 92 + li * 34;
    const shade = langShades[Math.min(langShades.length - 1, li)];
    const delay = (0.2 + li * 0.12).toFixed(2);
    legendSvg += `
      <g style="animation:fadeLoop 12s ease-out ${delay}s infinite;">
        <rect x="266" y="${y - 12}" width="14" height="14" rx="3.5" fill="${shade}" />
        <text x="290" y="${y}" font-size="14" font-weight="700" class="txt-main">${esc(l.name)}</text>
        <text x="594" y="${y}" text-anchor="end" font-size="14" font-weight="400" class="txt-muted">${l.pct}%</text>
      </g>
    `;
  });

  const body = `
    <text x="28" y="38" font-size="13" font-weight="700" class="txt-muted" letter-spacing="1.2">LANGUAGES (10×10 GRID)</text>
    ${sampleBadge(width - 118, 22, theme, ghData.isSample)}
    ${gridSvg}
    ${legendSvg}
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

async function renderStreakCard(mode) {
  const theme = config.colors[mode];
  const width = 1280;
  const height = 286;
  const cal = ghData.calendar;
  const cur = cal.currentStreak;
  const lng = cal.longestStreak;
  const textAll = `CONTRIBUTION STREAK Sample data ${cal.totalContributions} ${cur.count} ${lng.count} Total Current Streak Longest Streak ${cur.start} ${cur.end} ${lng.start} ${lng.end} days`;
  const fontCss = await embedFonts(textAll);

  const weeks = (cal.weeks || []).slice(-52);
  const gX0 = 36;
  const gY0 = 76;
  const cSize = 13.5;
  const cGap = 3.2;
  const cStep = cSize + cGap;

  const levelShade = (lvl) => {
    switch (lvl) {
      case "FIRST_QUARTILE":
        return theme.squares[1];
      case "SECOND_QUARTILE":
        return theme.squares[2];
      case "THIRD_QUARTILE":
        return theme.squares[3];
      case "FOURTH_QUARTILE":
        return theme.squares[4];
      default:
        return theme.squares[0];
    }
  };

  let calSvg = "";
  let streakStepIdx = 0;
  weeks.forEach((w, wi) => {
    (w.contributionDays || []).forEach((d, di) => {
      const x = (gX0 + wi * cStep).toFixed(1);
      const y = (gY0 + di * cStep).toFixed(1);
      const cx = (Number(x) + cSize / 2).toFixed(1);
      const cy = (Number(y) + cSize / 2).toFixed(1);
      const inLongest = lng.start && lng.end && d.date >= lng.start && d.date <= lng.end && d.contributionCount > 0;
      const fill = inLongest ? theme.squares[4] : levelShade(d.contributionLevel);
      const delay = inLongest
        ? (0.9 + (streakStepIdx++) * 0.03).toFixed(3)
        : (wi * 0.015).toFixed(3);
      const anim = inLongest ? "streakGlow" : "sqLoop";
      calSvg += `<rect x="${x}" y="${y}" width="${cSize}" height="${cSize}" rx="3" fill="${fill}" style="transform-origin:${cx}px ${cy}px;animation:${anim} 12s ease-out ${delay}s infinite;" />`;
    });
  });

  const extraCss = `
    @keyframes streakGlow {
      0% { opacity: 0.15; transform: scale(0.5); }
      10%, 86% { opacity: 1; transform: scale(1.06); }
      95%, 100% { opacity: 0.15; transform: scale(0.5); }
    }
  `;

  const metrics = [
    { label: "Total Contributions", val: `${cal.totalContributions}`, sub: "Last 12 months", x: 966, y: 84 },
    { label: "Current Streak", val: `${cur.count} days`, sub: cur.start ? `${cur.start} → ${cur.end}` : "Active", x: 966, y: 158 },
    { label: "Longest Streak", val: `${lng.count} days`, sub: lng.start ? `${lng.start} → ${lng.end}` : "Best run", x: 966, y: 232 },
  ];

  let metricsSvg = "";
  metrics.forEach((m, i) => {
    const delay = (0.3 + i * 0.2).toFixed(2);
    metricsSvg += `
      <g style="animation:fadeLoop 12s ease-out ${delay}s infinite;">
        <rect x="${m.x}" y="${m.y - 16}" width="6" height="44" rx="3" fill="${theme.squares[i === 2 ? 4 : 3]}" />
        <text x="${m.x + 18}" y="${m.y - 2}" font-size="11.5" font-weight="700" class="txt-muted">${m.label.toUpperCase()}</text>
        <text x="${m.x + 18}" y="${m.y + 20}" font-size="22" font-weight="700" class="txt-main">${esc(m.val)}</text>
        <text x="${m.x + 18}" y="${m.y + 35}" font-size="11" font-weight="400" class="txt-muted">${esc(m.sub)}</text>
      </g>
    `;
  });

  const body = `
    <text x="36" y="42" font-size="13" font-weight="700" class="txt-muted" letter-spacing="1.2">CONTRIBUTION CALENDAR &amp; STREAK</text>
    ${sampleBadge(width - 126, 22, theme, ghData.isSample)}
    ${calSvg}
    <line x1="944" y1="54" x2="944" y2="256" stroke="${theme.border}" stroke-width="1.2" />
    ${metricsSvg}
  `;
  return wrapSvg({ width, height, fontCss, extraCss, body, theme });
}

async function renderProjectsHeaderCard(mode) {
  const theme = config.colors[mode];
  const width = 1280;
  const height = 74;
  const textAll = "SELECTED PROJECTS // FEATURED WORK";
  const fontCss = await embedFonts(textAll);
  const squares = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        `<rect x="${36 + i * 20}" y="29" width="14" height="14" rx="3" fill="${theme.squares[i]}" style="transform-origin:${43 + i * 20}px 36px;animation:sqLoop 12s ease-out ${(i * 0.08).toFixed(2)}s infinite;" />`
    )
    .join("");
  const body = `
    ${squares}
    <text x="150" y="42" font-size="15" font-weight="700" class="txt-main" letter-spacing="1.4">SELECTED PROJECTS // FEATURED WORK</text>
    <text x="1244" y="41" text-anchor="end" font-size="12" font-weight="400" class="txt-muted">Click any card to open</text>
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

function wrapText(text, maxChars) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length <= maxChars) {
      line = (line + " " + w).trim();
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

async function renderProjectCard(mode, proj, idx) {
  const theme = config.colors[mode];
  const width = 630;
  const height = 180;
  const descLines = wrapText(proj.description, 58);
  const textAll = `${proj.name} ${proj.description} ${proj.language} ${proj.tags.map((t) => `#${t}`).join(" ")} ->`;
  const fontCss = await embedFonts(textAll);
  const delay = (0.15 * idx).toFixed(2);

  let tagsSvg = "";
  let tx = 148;
  for (const tag of proj.tags.slice(0, 3)) {
    const label = `#${tag}`;
    const w = label.length * 8.2 + 18;
    tagsSvg += `
      <rect x="${tx}" y="128" width="${w.toFixed(0)}" height="24" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1" />
      <text x="${(tx + w / 2).toFixed(1)}" y="144" text-anchor="middle" font-size="11" font-weight="700" class="txt-muted">${esc(label)}</text>
    `;
    tx += w + 8;
  }

  const body = `
    <g style="animation:fadeLoop 12s ease-out ${delay}s infinite;">
      <rect x="28" y="28" width="12" height="12" rx="3" fill="${theme.squares[3]}" />
      <text x="50" y="39" font-size="18" font-weight="700" class="txt-main">${esc(proj.name)}</text>
      <text x="598" y="39" text-anchor="end" font-size="14" font-weight="700" class="txt-accent">-&gt;</text>
      <text x="28" y="72" font-size="13.5" font-weight="400" class="txt-muted">${esc(descLines[0] || "")}</text>
      <text x="28" y="94" font-size="13.5" font-weight="400" class="txt-muted">${esc(descLines[1] || "")}</text>
      <circle cx="34" cy="140" r="5.5" fill="${proj.langColor || theme.squares[3]}" />
      <text x="46" y="144" font-size="12.5" font-weight="700" class="txt-main">${esc(proj.language)}</text>
      ${tagsSvg}
    </g>
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

async function renderLinkCard(mode, link, idx) {
  const theme = config.colors[mode];
  const width = 300;
  const height = 84;
  const textAll = `${link.label} ${link.handle}`;
  const fontCss = await embedFonts(textAll);
  const icon = getIconPath(link.icon);
  const delay = (0.1 * idx).toFixed(2);
  const scale = icon.viewBox === "0 0 224 256" ? "0.105" : "1.05";

  const body = `
    <g style="animation:fadeLoop 12s ease-out ${delay}s infinite;">
      <rect x="18" y="19" width="46" height="46" rx="11" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1" />
      <g transform="translate(28.5, 29.5) scale(${scale})">
        <path d="${icon.path}" fill="${theme.squares[3]}" />
      </g>
      <text x="78" y="38" font-size="15" font-weight="700" class="txt-main">${esc(link.label)}</text>
      <text x="78" y="57" font-size="12" font-weight="400" class="txt-muted">${esc(link.handle)}</text>
      <rect x="272" y="36" width="10" height="10" rx="2.5" fill="${theme.squares[3]}" />
    </g>
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

async function renderFooterCard(mode) {
  const theme = config.colors[mode];
  const width = 1280;
  const height = 114;
  const textAll = "$ git push origin main Everything up-to-date";
  const fontCss = await embedFonts(textAll);

  const count = 67;
  const bSize = 13;
  const bGap = 5.1;
  const bx0 = 36;
  let bar = "";
  for (let i = 0; i < count; i++) {
    const x = (bx0 + i * (bSize + bGap)).toFixed(1);
    const delay = (0.03 * i).toFixed(3);
    const shade = theme.squares[Math.min(4, Math.floor((i / count) * 4) + 1)];
    bar += `<rect x="${x}" y="68" width="${bSize}" height="${bSize}" rx="3" fill="${shade}" style="transform-origin:${(Number(x) + bSize / 2).toFixed(1)}px 74.5px;animation:sqLoop 12s ease-out ${delay}s infinite;" />`;
  }

  const body = `
    <text x="36" y="42" font-size="15" font-weight="700" class="txt-main">$ git push origin main</text>
    <text x="1244" y="42" text-anchor="end" font-size="14" font-weight="700" class="txt-accent" style="animation:fadeLoop 12s ease-out 1.8s infinite;">Everything up-to-date</text>
    ${bar}
  `;
  return wrapSvg({ width, height, fontCss, body, theme });
}

function writeAndValidate(fileName, svgContent) {
  if (!svgContent.includes("<svg ") || !svgContent.trim().endsWith("</svg>")) {
    throw new Error(`Invalid SVG output for ${fileName}`);
  }
  const dest = path.join(CARDS_DIR, fileName);
  fs.writeFileSync(dest, svgContent, "utf8");
  return dest;
}

function buildReadme() {
  const pic = (name, alt, widthPct) =>
    `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-dark.svg" alt="${alt}" width="${widthPct}%" /></picture>`;

  return `<div align="center">

${pic("header", `${config.headerName} — ${config.role}`, 100)}

${pic("about", `${config.username} recent commits log`, 100)}

${pic("stack", `Tech stack used across ${config.username} repositories`, 100)}

<p align="center">
${pic("stats", `${config.username} GitHub statistics`, 48.5)}
${pic("languages", `${config.username} language breakdown`, 48.5)}
</p>

${pic("streak", `${config.username} contribution graph and streak`, 100)}

${pic("projects-header", "Selected Projects", 100)}

<p align="center">
<a href="${config.projects[0].url}">${pic("project-0", config.projects[0].name, 48.5)}</a>
<a href="${config.projects[1].url}">${pic("project-1", config.projects[1].name, 48.5)}</a>
</p>
<p align="center">
<a href="${config.projects[2].url}">${pic("project-2", config.projects[2].name, 48.5)}</a>
<a href="${config.projects[3].url}">${pic("project-3", config.projects[3].name, 48.5)}</a>
</p>

<p align="center">
<a href="${config.links[0].url}">${pic("link-0", config.links[0].label, 23.5)}</a>
<a href="${config.links[1].url}">${pic("link-1", config.links[1].label, 23.5)}</a>
<a href="${config.links[2].url}">${pic("link-2", config.links[2].label, 23.5)}</a>
<a href="${config.links[3].url}">${pic("link-3", config.links[3].label, 23.5)}</a>
</p>

${pic("footer", "git push origin main — Everything up-to-date", 100)}

</div>
`;
}

async function main() {
  fs.mkdirSync(CARDS_DIR, { recursive: true });
  const portraitGrid = await loadPortraitGrid();
  const generated = [];

  for (const mode of ["light", "dark"]) {
    generated.push(writeAndValidate(`header-${mode}.svg`, await renderHeaderCard(mode, portraitGrid)));
    generated.push(writeAndValidate(`about-${mode}.svg`, await renderAboutCard(mode)));
    generated.push(writeAndValidate(`stack-${mode}.svg`, await renderStackCard(mode)));
    generated.push(writeAndValidate(`stats-${mode}.svg`, await renderStatsCard(mode)));
    generated.push(writeAndValidate(`languages-${mode}.svg`, await renderLanguagesCard(mode)));
    generated.push(writeAndValidate(`streak-${mode}.svg`, await renderStreakCard(mode)));
    generated.push(writeAndValidate(`projects-header-${mode}.svg`, await renderProjectsHeaderCard(mode)));

    for (let i = 0; i < config.projects.length; i++) {
      generated.push(writeAndValidate(`project-${i}-${mode}.svg`, await renderProjectCard(mode, config.projects[i], i)));
    }
    for (let i = 0; i < config.links.length; i++) {
      generated.push(writeAndValidate(`link-${i}-${mode}.svg`, await renderLinkCard(mode, config.links[i], i)));
    }
    generated.push(writeAndValidate(`footer-${mode}.svg`, await renderFooterCard(mode)));
  }

  fs.writeFileSync(README_PATH, buildReadme(), "utf8");
  console.log(`[profile:render] Rendered & validated ${generated.length} SVGs + wrote README.md (${ghData.isSample ? "Sample data" : "Live GitHub data"}).`);
}

await main();
