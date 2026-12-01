/**
 * handwriting-engine.js
 * ---------------------------------------------------------------------------
 * Client-side HTML5 Canvas Handwriting Renderer, Strict Page-Slab Lock,
 * Flowcharts/Charts Renderer, Page-Break Safety, and PNG/PDF Exporter.
 *
 * Zero-Storage: Uploaded handwriting samples, embedded images, prompts, and
 * generated pages live strictly in browser memory. Only student header fields
 * and demo wallet balance are persisted in localStorage.
 */

(function () {
  "use strict";

  const HEADER_STORAGE_KEY = "hw_studio_header_v1";

  // A4 Canvas dimensions (96 DPI equivalent)
  const PAGE_W = 794;
  const PAGE_H = 1123;
  const LINE_STEP = 32;
  const TOP_RULE_Y = 128;
  const BOTTOM_MARGIN_Y = 1055;

  const STYLE_FONTS = {
    neat: '"Patrick Hand", cursive',
    cursive: '"Caveat", cursive',
    fast: '"Indie Flower", "Shadows Into Light", cursive',
    print: '"Shadows Into Light", "Plus Jakarta Sans", sans-serif',
  };

  const INK_PALETTES = {
    blue_ballpoint: { r: 22, g: 55, b: 122, hex: "#16377a" },
    dark_navy: { r: 24, g: 40, b: 72, hex: "#182848" },
    black_gel: { r: 15, g: 23, b: 42, hex: "#0f172a" },
    royal_blue: { r: 37, g: 99, b: 235, hex: "#2563eb" },
    red_accent: { r: 185, g: 28, b: 28, hex: "#b91c1c" },
  };

  // In-memory application state (never sent to any DB)
  const state = {
    activeSlabPages: 8,
    currentPageIndex: 0,
    pages: [], // Array of page objects: { pageNumber, items: [...] }
    limitReached: false,
    lastBlocks: [],
    zoomMode: "fit", // "fit" or numeric scale e.g. 0.85
    zoomScale: 0.85,
    sampleImageInfo: null, // In-memory only
    embedImageObj: null, // HTMLImageElement in-memory only
    embedImageName: "",
  };

  // DOM References
  const el = {
    activeSlabText: document.getElementById("activeSlabText"),
    walletBalanceText: document.getElementById("walletBalanceText"),
    demoTopupBtn: document.getElementById("demoTopupBtn"),
    generateBtn: document.getElementById("generateBtn"),
    statusBanner: document.getElementById("statusBanner"),
    statusMessage: document.getElementById("statusMessage"),
    statusCloseBtn: document.getElementById("statusCloseBtn"),

    slabSelector: document.getElementById("slabSelector"),
    sampleUploadInput: document.getElementById("sampleUploadInput"),
    samplePreviewBox: document.getElementById("samplePreviewBox"),
    sampleThumbImg: document.getElementById("sampleThumbImg"),
    sampleFileName: document.getElementById("sampleFileName"),
    clearSampleBtn: document.getElementById("clearSampleBtn"),

    stylePreset: document.getElementById("stylePreset"),
    inkTone: document.getElementById("inkTone"),
    sheetType: document.getElementById("sheetType"),
    lineSpacingCtrl: document.getElementById("lineSpacingCtrl"),
    pageNumberPosCtrl: document.getElementById("pageNumberPosCtrl"),
    redMarginCtrl: document.getElementById("redMarginCtrl"),
    slantSlider: document.getElementById("slantSlider"),
    slantVal: document.getElementById("slantVal"),
    jitterSlider: document.getElementById("jitterSlider"),
    jitterVal: document.getElementById("jitterVal"),
    scaleSlider: document.getElementById("scaleSlider"),
    scaleVal: document.getElementById("scaleVal"),

    studentName: document.getElementById("studentName"),
    studentRoll: document.getElementById("studentRoll"),
    subjectName: document.getElementById("subjectName"),
    assignmentDate: document.getElementById("assignmentDate"),
    assignmentTitle: document.getElementById("assignmentTitle"),
    presetOsBtn: document.getElementById("presetOsBtn"),
    presetNetBtn: document.getElementById("presetNetBtn"),
    presetFinBtn: document.getElementById("presetFinBtn"),
    presetDbmsBtn: document.getElementById("presetDbmsBtn"),
    insertFlowChip: document.getElementById("insertFlowChip"),
    insertChartChip: document.getElementById("insertChartChip"),
    insertTableChip: document.getElementById("insertTableChip"),
    insertBoxChip: document.getElementById("insertBoxChip"),
    topicInput: document.getElementById("topicInput"),
    topicValidationMsg: document.getElementById("topicValidationMsg"),

    embedImageInput: document.getElementById("embedImageInput"),
    embedPreviewBox: document.getElementById("embedPreviewBox"),
    embedThumbImg: document.getElementById("embedThumbImg"),
    embedFileName: document.getElementById("embedFileName"),
    clearEmbedBtn: document.getElementById("clearEmbedBtn"),

    prevPageBtn: document.getElementById("prevPageBtn"),
    nextPageBtn: document.getElementById("nextPageBtn"),
    pageJumpInput: document.getElementById("pageJumpInput"),
    pageTotalLabel: document.getElementById("pageTotalLabel"),
    slabUsageMeter: document.getElementById("slabUsageMeter"),
    zoomOutBtn: document.getElementById("zoomOutBtn"),
    zoomInBtn: document.getElementById("zoomInBtn"),
    zoomFitBtn: document.getElementById("zoomFitBtn"),
    zoomVal: document.getElementById("zoomVal"),
    downloadPngBtn: document.getElementById("downloadPngBtn"),
    downloadPdfBtn: document.getElementById("downloadPdfBtn"),
    downloadWordBtn: document.getElementById("downloadWordBtn"),

    pageLimitBanner: document.getElementById("pageLimitBanner"),
    limitBannerTitle: document.getElementById("limitBannerTitle"),
    limitBannerDesc: document.getElementById("limitBannerDesc"),
    limitUpgradeActions: document.getElementById("limitUpgradeActions"),

    canvasStage: document.getElementById("canvasStage"),
    canvasFrame: document.getElementById("canvasFrame"),
    pageCanvas: document.getElementById("pageCanvas"),
  };

  const ctx = el.pageCanvas.getContext("2d");

  // -------------------------------------------------------------------------
  // Deterministic PRNG for consistent natural jitter per character
  // -------------------------------------------------------------------------
  function seededRandom(seed) {
    let x = Math.sin(seed + 1) * 10000;
    return x - Math.floor(x);
  }

  function showStatus(msg, type = "info") {
    el.statusMessage.textContent = msg;
    el.statusBanner.className = `status-banner ${type}`;
  }

  function hideStatus() {
    el.statusBanner.classList.add("hidden");
  }

  // -------------------------------------------------------------------------
  // Header Info (localStorage only) & Wallet Sync
  // -------------------------------------------------------------------------
  function loadHeaderInfo() {
    try {
      const raw = localStorage.getItem(HEADER_STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        el.studentName.value = data.name || "";
        el.studentRoll.value = data.roll || "";
        el.subjectName.value = data.subject || "";
        el.assignmentDate.value = data.date || "";
        if (el.assignmentTitle) el.assignmentTitle.value = data.title || "";
        return;
      }
    } catch {
      // ignore
    }
    el.assignmentDate.value = "";
  }

  function saveHeaderInfo() {
    const data = getHeaderInfo();
    const compact = {};
    if (data.name) compact.name = data.name;
    if (data.roll) compact.roll = data.roll;
    if (data.subject) compact.subject = data.subject;
    if (data.date) compact.date = data.date;
    if (data.title) compact.title = data.title;

    try {
      if (Object.keys(compact).length === 0) {
        localStorage.removeItem(HEADER_STORAGE_KEY);
      } else {
        localStorage.setItem(HEADER_STORAGE_KEY, JSON.stringify(compact));
      }
    } catch {
      // ignore
    }
  }

  function hasAnyHeaderInfo(info) {
    return Boolean(info.name || info.roll || info.subject || info.date || info.title);
  }

  function getHeaderInfo() {
    return {
      name: el.studentName.value.trim(),
      roll: el.studentRoll.value.trim(),
      subject: el.subjectName.value.trim(),
      date: el.assignmentDate.value,
      title: el.assignmentTitle ? el.assignmentTitle.value.trim() : "",
    };
  }

  function refreshWalletUI() {
    const bal = window.HandwritingApiSlots.getWalletBalance();
    el.walletBalanceText.textContent = `₹${bal}`;
  }

  function selectSlab(slabPages) {
    const config = window.HandwritingApiSlots.SLAB_CONFIG[slabPages];
    if (!config) return;
    state.activeSlabPages = config.pages;
    el.activeSlabText.textContent = `${config.pages} Pages · ₹${config.price}`;

    const cards = el.slabSelector.querySelectorAll(".slab-card");
    cards.forEach((card) => {
      const isMatch = Number(card.dataset.slab) === config.pages;
      card.classList.toggle("active", isMatch);
      card.setAttribute("aria-checked", isMatch ? "true" : "false");
    });
    updateSlabUsageMeter(state.pages.length || 1);
  }

  // -------------------------------------------------------------------------
  // Style Options Helper
  // -------------------------------------------------------------------------
  function getStyleOptions() {
    return {
      stylePreset: el.stylePreset.value,
      inkTone: el.inkTone.value,
      sheetType: el.sheetType.value,
      lineSpacing: el.lineSpacingCtrl ? el.lineSpacingCtrl.value : "standard",
      pageNumberPos: el.pageNumberPosCtrl ? el.pageNumberPosCtrl.value : "top_right",
      redMargin: el.redMarginCtrl ? el.redMarginCtrl.value === "on" : true,
      slantDeg: Number(el.slantSlider.value),
      jitterPct: Number(el.jitterSlider.value),
      textScalePct: Number(el.scaleSlider.value),
    };
  }

  function getFontString(sizePx, isBold = false) {
    const preset = el.stylePreset.value;
    const family = STYLE_FONTS[preset] || STYLE_FONTS.neat;
    return `${isBold ? "700 " : ""}${Math.round(sizePx)}px ${family}`;
  }

  // -------------------------------------------------------------------------
  // Pagination & Strict Page-Cap Enforcement (with Page-Break Safety)
  // -------------------------------------------------------------------------
  function wrapTextToLines(text, maxWidth, fontStr) {
    ctx.save();
    ctx.font = fontStr;
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let current = "";

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    ctx.restore();
    return lines;
  }

  function getLineSpacingMult(style) {
    if (style.lineSpacing === "compact") return 0.86;
    if (style.lineSpacing === "spacious") return 1.22;
    return 1.0;
  }

  function getContentLeftX(style) {
    const hasMargin = style.redMargin && ["ruled", "wide_ruled", "lab_margin"].includes(style.sheetType);
    return hasMargin ? 114 : 64;
  }

  function measureBlockHeight(block, maxWidth, textScale, style) {
    const baseFontSize = 21 * textScale;
    const spacingMult = getLineSpacingMult(style);
    const lineHeight = Math.max(24, Math.round(LINE_STEP * spacingMult * (textScale >= 1.1 ? 1.12 : 1)));

    if (block.type === "heading") {
      const lines = wrapTextToLines(block.text, maxWidth, getFontString(baseFontSize + 3, true));
      return {
        height: lines.length * lineHeight + 12,
        lines,
        lineHeight,
        fontSize: baseFontSize + 3,
      };
    }

    if (block.type === "paragraph") {
      const lines = wrapTextToLines(block.text, maxWidth, getFontString(baseFontSize, false));
      return {
        height: lines.length * lineHeight + 10,
        lines,
        lineHeight,
        fontSize: baseFontSize,
      };
    }

    if (block.type === "box") {
      const lines = wrapTextToLines(block.text, maxWidth - 28, getFontString(baseFontSize - 1, true));
      return {
        height: Math.max(54, lines.length * lineHeight + 26),
        lines,
        lineHeight,
        fontSize: baseFontSize - 1,
      };
    }

    if (block.type === "table") {
      const rowCount = 1 + (block.rows ? block.rows.length : 0);
      return { height: rowCount * 34 + 20 };
    }

    if (block.type === "flow") {
      const rows = Math.ceil(block.steps.length / 3);
      return { height: 54 + rows * 74 + 16 };
    }

    if (block.type === "chart") {
      return { height: 220 };
    }

    if (block.type === "figure" && block.img) {
      const maxImgW = Math.min(maxWidth - 20, 460);
      const ratio = block.img.height / Math.max(1, block.img.width);
      const drawH = Math.min(280, Math.round(maxImgW * ratio));
      return { height: drawH + 44, drawW: Math.round(drawH / Math.max(0.01, ratio)), drawH };
    }

    return { height: lineHeight };
  }

  const HARD_MAX_PAGES = 50;

  function paginateBlocks(blocks, maxPages) {
    const cappedMaxPages = Math.min(HARD_MAX_PAGES, Math.max(1, Number(maxPages) || 8));
    const style = getStyleOptions();
    const textScale = style.textScalePct / 100;
    const leftX = getContentLeftX(style);
    const rightMargin = 48;
    const maxWidth = PAGE_W - leftX - rightMargin;

    const pages = [];
    let limitReached = false;

    function createNewPage() {
      if (pages.length >= cappedMaxPages) {
        return null;
      }
      const page = {
        pageNumber: pages.length + 1,
        items: [],
      };
      pages.push(page);
      return page;
    }

    let currentPage = createNewPage();
    const headerPresent = hasAnyHeaderInfo(getHeaderInfo());
    let cursorY = headerPresent ? TOP_RULE_Y + 54 : TOP_RULE_Y + 14;

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      const metrics = measureBlockHeight(block, maxWidth, textScale, style);

      // Page-break safety: never clip a block, diagram, chart, or figure mid-box
      if (cursorY + metrics.height > BOTTOM_MARGIN_Y) {
        // For paragraphs, we can split cleanly line-by-line if it's tall,
        // while keeping flowcharts, charts, headings, and figures atomic.
        if (block.type === "paragraph" && metrics.lines.length > 3) {
          const fittingLines = [];
          const remainingLines = [...metrics.lines];
          while (
            remainingLines.length > 0 &&
            cursorY + (fittingLines.length + 1) * metrics.lineHeight <= BOTTOM_MARGIN_Y
          ) {
            fittingLines.push(remainingLines.shift());
          }

          if (fittingLines.length > 0) {
            currentPage.items.push({
              type: "paragraph_lines",
              lines: fittingLines,
              y: cursorY,
              lineHeight: metrics.lineHeight,
              fontSize: metrics.fontSize,
            });
          }

          if (remainingLines.length > 0) {
            const nextPage = createNewPage();
            if (!nextPage) {
              limitReached = true;
              break;
            }
            currentPage = nextPage;
            cursorY = TOP_RULE_Y + 14;
            // Re-queue remaining text onto next iteration
            blocks = [
              ...blocks.slice(0, i + 1),
              { type: "paragraph", text: remainingLines.join(" ") },
              ...blocks.slice(i + 1),
            ];
            continue;
          }
        } else {
          const nextPage = createNewPage();
          if (!nextPage) {
            limitReached = true;
            break;
          }
          currentPage = nextPage;
          cursorY = TOP_RULE_Y + 14;
        }
      }

      if (block.type === "heading") {
        currentPage.items.push({
          type: "heading",
          lines: metrics.lines,
          y: cursorY,
          lineHeight: metrics.lineHeight,
          fontSize: metrics.fontSize,
        });
      } else if (block.type === "paragraph") {
        currentPage.items.push({
          type: "paragraph_lines",
          lines: metrics.lines,
          y: cursorY,
          lineHeight: metrics.lineHeight,
          fontSize: metrics.fontSize,
        });
      } else if (
        block.type === "flow" ||
        block.type === "chart" ||
        block.type === "figure" ||
        block.type === "table" ||
        block.type === "box"
      ) {
        currentPage.items.push({
          ...block,
          y: cursorY,
          metrics,
        });
      }

      cursorY += metrics.height;
    }

    return { pages, limitReached };
  }

  // -------------------------------------------------------------------------
  // Canvas Drawing: Paper, Margin, Per-Char Handwriting, Flowcharts, Charts
  // -------------------------------------------------------------------------
  function drawPaperBackground(targetCtx, style, pageNumber) {
    const sheetType = style.sheetType;
    // Base warm paper
    targetCtx.fillStyle = sheetType === "plain" ? "#fcfcfa" : "#fdfbf7";
    targetCtx.fillRect(0, 0, PAGE_W, PAGE_H);

    // Subtle paper grain dots
    targetCtx.fillStyle = "rgba(120, 113, 108, 0.03)";
    for (let i = 0; i < 240; i++) {
      const gx = seededRandom(i * 13 + pageNumber) * PAGE_W;
      const gy = seededRandom(i * 29 + pageNumber) * PAGE_H;
      targetCtx.fillRect(gx, gy, 1.5, 1.5);
    }

    if (sheetType === "ruled" || sheetType === "wide_ruled" || sheetType === "lab_margin") {
      const step = sheetType === "wide_ruled" ? 40 : LINE_STEP;
      targetCtx.strokeStyle = "rgba(59, 130, 246, 0.22)";
      targetCtx.lineWidth = 1;
      for (let y = TOP_RULE_Y; y <= BOTTOM_MARGIN_Y + 16; y += step) {
        targetCtx.beginPath();
        targetCtx.moveTo(0, y);
        targetCtx.lineTo(PAGE_W, y);
        targetCtx.stroke();
      }

      // Double pink top header rule
      targetCtx.strokeStyle = "rgba(239, 68, 68, 0.35)";
      targetCtx.lineWidth = 1.2;
      targetCtx.beginPath();
      targetCtx.moveTo(0, TOP_RULE_Y - 4);
      targetCtx.lineTo(PAGE_W, TOP_RULE_Y - 4);
      targetCtx.stroke();

      if (sheetType === "lab_margin") {
        targetCtx.beginPath();
        targetCtx.moveTo(0, TOP_RULE_Y - 8);
        targetCtx.lineTo(PAGE_W, TOP_RULE_Y - 8);
        targetCtx.stroke();
      }

      if (style.redMargin) {
        targetCtx.strokeStyle = "rgba(225, 29, 72, 0.42)";
        targetCtx.lineWidth = 1.25;
        targetCtx.beginPath();
        targetCtx.moveTo(92, 0);
        targetCtx.lineTo(92, PAGE_H);
        targetCtx.stroke();
        targetCtx.strokeStyle = "rgba(225, 29, 72, 0.34)";
        targetCtx.beginPath();
        targetCtx.moveTo(96, 0);
        targetCtx.lineTo(96, PAGE_H);
        targetCtx.stroke();
      }
    } else if (sheetType === "grid") {
      targetCtx.strokeStyle = "rgba(59, 130, 246, 0.14)";
      targetCtx.lineWidth = 0.9;
      for (let x = 24; x < PAGE_W; x += 26) {
        targetCtx.beginPath();
        targetCtx.moveTo(x, 0);
        targetCtx.lineTo(x, PAGE_H);
        targetCtx.stroke();
      }
      for (let y = 24; y < PAGE_H; y += 26) {
        targetCtx.beginPath();
        targetCtx.moveTo(0, y);
        targetCtx.lineTo(PAGE_W, y);
        targetCtx.stroke();
      }
      if (style.redMargin) {
        targetCtx.strokeStyle = "rgba(239, 68, 68, 0.36)";
        targetCtx.lineWidth = 1.3;
        targetCtx.beginPath();
        targetCtx.moveTo(96, 0);
        targetCtx.lineTo(96, PAGE_H);
        targetCtx.stroke();
      }
    } else {
      // Plain A4 border frame
      targetCtx.strokeStyle = "rgba(148, 163, 184, 0.2)";
      targetCtx.lineWidth = 1;
      targetCtx.strokeRect(24, 24, PAGE_W - 48, PAGE_H - 48);
    }

    // Page number stamp
    if (style.pageNumberPos !== "off") {
      targetCtx.save();
      targetCtx.font = getFontString(17, false);
      targetCtx.fillStyle = "rgba(71, 85, 105, 0.78)";
      if (style.pageNumberPos === "bottom_center") {
        const lbl = `— ${pageNumber} —`;
        const tw = targetCtx.measureText(lbl).width;
        targetCtx.fillText(lbl, (PAGE_W - tw) / 2, PAGE_H - 28);
      } else {
        targetCtx.fillText(`Page ${pageNumber}`, PAGE_W - 102, 54);
      }
      targetCtx.restore();
    }
  }

  function drawHandwrittenText(targetCtx, text, startX, baselineY, fontSize, isBold, seedOffset, style) {
    const palette = INK_PALETTES[style.inkTone] || INK_PALETTES.blue_ballpoint;
    const jitterAmp = (style.jitterPct / 100) * 1.25; // ±1.2px at 100%
    const slantRad = (style.slantDeg * Math.PI) / 180;

    targetCtx.save();
    targetCtx.font = getFontString(fontSize, isBold);
    let cursorX = startX;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const seed = seedOffset + i * 17;
      const yJitter = (seededRandom(seed) - 0.5) * 2 * jitterAmp;
      const xJitter = (seededRandom(seed + 3) - 0.5) * 0.6 * (style.jitterPct / 100);
      const microTilt = ((seededRandom(seed + 7) - 0.5) * 0.04) * (style.jitterPct / 100);
      const inkAlpha = 0.85 + seededRandom(seed + 11) * 0.15;

      targetCtx.save();
      targetCtx.translate(cursorX + xJitter, baselineY + yJitter);
      targetCtx.transform(1, 0, Math.tan(slantRad + microTilt), 1, 0, 0);
      targetCtx.shadowColor = `rgba(${palette.r}, ${palette.g}, ${palette.b}, 0.24)`;
      targetCtx.shadowBlur = 0.65;
      targetCtx.fillStyle = `rgba(${palette.r}, ${palette.g}, ${palette.b}, ${inkAlpha.toFixed(2)})`;
      targetCtx.fillText(ch, 0, 0);
      targetCtx.restore();

      const charW = targetCtx.measureText(ch).width;
      cursorX += charW + (seededRandom(seed + 19) - 0.5) * 0.45;
    }

    targetCtx.restore();
  }

  function drawStudentHeader(targetCtx, headerInfo, style) {
    if (!hasAnyHeaderInfo(headerInfo)) return;

    const startX = getContentLeftX(style);
    const rows = [];

    const row1 = [];
    if (headerInfo.name) row1.push({ text: `Name: ${headerInfo.name}`, bold: true, seed: 101 });
    if (headerInfo.roll) row1.push({ text: `ID: ${headerInfo.roll}`, bold: false, seed: 202 });
    if (row1.length) rows.push(row1);

    const row2 = [];
    if (headerInfo.subject) row2.push({ text: `Subject: ${headerInfo.subject}`, bold: true, seed: 303 });
    if (headerInfo.date) row2.push({ text: `Date: ${headerInfo.date}`, bold: false, seed: 404 });
    if (row2.length) rows.push(row2);

    if (headerInfo.title && rows.length < 2) {
      rows.push([{ text: headerInfo.title, bold: true, seed: 505 }]);
    } else if (headerInfo.title) {
      drawHandwrittenText(targetCtx, headerInfo.title, startX, 30, 17, true, 505, style);
    }

    rows.forEach((rowItems, rIdx) => {
      const y = rIdx === 0 ? 58 : 92;
      rowItems.forEach((item, cIdx) => {
        const x = cIdx === 0 ? startX : startX + 280;
        drawHandwrittenText(targetCtx, item.text, x, y, 19, item.bold, item.seed, style);
      });
    });
  }

  function drawFlowchart(targetCtx, item, startX, maxWidth, style) {
    const palette = INK_PALETTES[style.inkTone] || INK_PALETTES.blue_ballpoint;
    const steps = item.steps || [];
    const yTop = item.y + 8;

    drawHandwrittenText(targetCtx, `Flowchart: ${item.title || "Process"}`, startX, yTop + 14, 18, true, 500 + yTop, style);

    const cols = Math.min(3, steps.length);
    const boxW = Math.min(180, Math.floor((maxWidth - (cols - 1) * 34) / cols));
    const boxH = 46;

    targetCtx.save();
    targetCtx.strokeStyle = palette.hex;
    targetCtx.lineWidth = 1.6;

    steps.forEach((stepLabel, idx) => {
      const row = Math.floor(idx / 3);
      const col = idx % 3;
      const bx = startX + col * (boxW + 34);
      const by = yTop + 28 + row * (boxH + 26);

      // Hand-drawn style rounded box
      targetCtx.fillStyle = "rgba(255, 255, 255, 0.72)";
      targetCtx.beginPath();
      targetCtx.roundRect(bx, by, boxW, boxH, 8);
      targetCtx.fill();
      targetCtx.stroke();

      // Label centered
      targetCtx.font = getFontString(15, true);
      targetCtx.fillStyle = palette.hex;
      const truncated = stepLabel.length > 20 ? stepLabel.slice(0, 19) + "…" : stepLabel;
      const tw = targetCtx.measureText(truncated).width;
      targetCtx.fillText(truncated, bx + Math.max(6, (boxW - tw) / 2), by + 28);

      // Arrow to next box in same row
      if (idx < steps.length - 1 && col < 2) {
        const ax1 = bx + boxW + 4;
        const ax2 = bx + boxW + 30;
        const ay = by + boxH / 2;
        targetCtx.beginPath();
        targetCtx.moveTo(ax1, ay);
        targetCtx.lineTo(ax2, ay);
        targetCtx.lineTo(ax2 - 6, ay - 5);
        targetCtx.moveTo(ax2, ay);
        targetCtx.lineTo(ax2 - 6, ay + 5);
        targetCtx.stroke();
      }
    });

    targetCtx.restore();
  }

  function drawChart(targetCtx, item, startX, maxWidth, style) {
    const palette = INK_PALETTES[style.inkTone] || INK_PALETTES.blue_ballpoint;
    const data = item.data || [];
    const yTop = item.y + 8;

    drawHandwrittenText(targetCtx, `Chart: ${item.title || "Data Comparison"}`, startX, yTop + 14, 18, true, 700 + yTop, style);

    const chartX = startX + 36;
    const chartY = yTop + 32;
    const chartW = Math.min(480, maxWidth - 52);
    const chartH = 140;

    targetCtx.save();
    targetCtx.strokeStyle = palette.hex;
    targetCtx.lineWidth = 1.6;

    // Axes
    targetCtx.beginPath();
    targetCtx.moveTo(chartX, chartY);
    targetCtx.lineTo(chartX, chartY + chartH);
    targetCtx.lineTo(chartX + chartW, chartY + chartH);
    targetCtx.stroke();

    const maxVal = Math.max(10, ...data.map((d) => d.value));
    const slotW = chartW / Math.max(1, data.length);
    const barW = Math.min(54, slotW * 0.56);

    data.forEach((d, idx) => {
      const barH = Math.round((d.value / maxVal) * (chartH - 22));
      const bx = chartX + idx * slotW + (slotW - barW) / 2;
      const by = chartY + chartH - barH;

      targetCtx.fillStyle = `rgba(${palette.r}, ${palette.g}, ${palette.b}, 0.22)`;
      targetCtx.fillRect(bx, by, barW, barH);
      targetCtx.strokeRect(bx, by, barW, barH);

      // Value above bar
      targetCtx.font = getFontString(14, true);
      targetCtx.fillStyle = palette.hex;
      targetCtx.fillText(String(d.value), bx + barW / 2 - 8, by - 6);

      // Label below X-axis
      targetCtx.font = getFontString(14, false);
      const lbl = d.label.length > 10 ? d.label.slice(0, 9) + "…" : d.label;
      targetCtx.fillText(lbl, bx, chartY + chartH + 18);
    });

    targetCtx.restore();
  }

  function drawTable(targetCtx, item, startX, maxWidth, style) {
    const palette = INK_PALETTES[style.inkTone] || INK_PALETTES.blue_ballpoint;
    const headers = item.headers || [];
    const rows = item.rows || [];
    const cols = Math.max(1, headers.length);
    const colW = Math.floor(Math.min(maxWidth, 620) / cols);
    const rowH = 34;
    const yTop = item.y + 8;

    targetCtx.save();
    targetCtx.strokeStyle = palette.hex;
    targetCtx.lineWidth = 1.4;

    // Header row
    targetCtx.fillStyle = `rgba(${palette.r}, ${palette.g}, ${palette.b}, 0.1)`;
    targetCtx.fillRect(startX, yTop, colW * cols, rowH);
    targetCtx.strokeRect(startX, yTop, colW * cols, rowH);

    headers.forEach((h, cIdx) => {
      const cx = startX + cIdx * colW;
      if (cIdx > 0) {
        targetCtx.beginPath();
        targetCtx.moveTo(cx, yTop);
        targetCtx.lineTo(cx, yTop + rowH);
        targetCtx.stroke();
      }
      drawHandwrittenText(targetCtx, h.slice(0, 22), cx + 10, yTop + 23, 17, true, 800 + cIdx, style);
    });

    // Body rows
    rows.forEach((row, rIdx) => {
      const ry = yTop + (rIdx + 1) * rowH;
      targetCtx.strokeRect(startX, ry, colW * cols, rowH);
      for (let cIdx = 0; cIdx < cols; cIdx++) {
        const cx = startX + cIdx * colW;
        if (cIdx > 0) {
          targetCtx.beginPath();
          targetCtx.moveTo(cx, ry);
          targetCtx.lineTo(cx, ry + rowH);
          targetCtx.stroke();
        }
        drawHandwrittenText(targetCtx, String(row[cIdx] || "").slice(0, 26), cx + 10, ry + 23, 16, false, 900 + rIdx * 11 + cIdx, style);
      }
    });

    targetCtx.restore();
  }

  function drawHighlightBox(targetCtx, item, startX, maxWidth, style) {
    const palette = INK_PALETTES[style.inkTone] || INK_PALETTES.blue_ballpoint;
    const yTop = item.y + 6;
    const boxW = Math.min(maxWidth, 620);
    const boxH = item.metrics.height - 14;

    targetCtx.save();
    targetCtx.fillStyle = `rgba(${palette.r}, ${palette.g}, ${palette.b}, 0.08)`;
    targetCtx.strokeStyle = palette.hex;
    targetCtx.lineWidth = 1.6;
    targetCtx.beginPath();
    targetCtx.roundRect(startX, yTop, boxW, boxH, 8);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.restore();

    item.metrics.lines.forEach((line, lIdx) => {
      drawHandwrittenText(
        targetCtx,
        line,
        startX + 14,
        yTop + 26 + lIdx * item.metrics.lineHeight,
        item.metrics.fontSize,
        true,
        1200 + lIdx * 19,
        style
      );
    });
  }

  function renderPageToCanvas(pageObj, targetCtx) {
    const style = getStyleOptions();
    const headerInfo = getHeaderInfo();
    const startX = getContentLeftX(style);
    const maxWidth = PAGE_W - startX - 48;

    drawPaperBackground(targetCtx, style, pageObj.pageNumber);

    if (pageObj.pageNumber === 1) {
      drawStudentHeader(targetCtx, headerInfo, style);
    }

    pageObj.items.forEach((item, idx) => {
      const seedBase = pageObj.pageNumber * 1000 + idx * 97;

      if (item.type === "heading") {
        item.lines.forEach((line, lIdx) => {
          drawHandwrittenText(
            targetCtx,
            line,
            startX,
            item.y + lIdx * item.lineHeight + 20,
            item.fontSize,
            true,
            seedBase + lIdx * 31,
            style
          );
        });
      } else if (item.type === "paragraph_lines") {
        item.lines.forEach((line, lIdx) => {
          drawHandwrittenText(
            targetCtx,
            line,
            startX,
            item.y + lIdx * item.lineHeight + 20,
            item.fontSize,
            false,
            seedBase + lIdx * 41,
            style
          );
        });
      } else if (item.type === "flow") {
        drawFlowchart(targetCtx, item, startX, maxWidth, style);
      } else if (item.type === "chart") {
        drawChart(targetCtx, item, startX, maxWidth, style);
      } else if (item.type === "table") {
        drawTable(targetCtx, item, startX, maxWidth, style);
      } else if (item.type === "box") {
        drawHighlightBox(targetCtx, item, startX, maxWidth, style);
      } else if (item.type === "figure" && item.img) {
        const { drawW, drawH } = item.metrics;
        targetCtx.save();
        targetCtx.drawImage(item.img, startX, item.y + 8, drawW, drawH);
        targetCtx.strokeStyle = "rgba(100, 116, 139, 0.5)";
        targetCtx.strokeRect(startX, item.y + 8, drawW, drawH);
        targetCtx.restore();
        drawHandwrittenText(
          targetCtx,
          `Fig: ${item.caption || "Attached Diagram"}`,
          startX,
          item.y + drawH + 30,
          16,
          false,
          seedBase,
          style
        );
      }
    });
  }

  // -------------------------------------------------------------------------
  // UI Refresh: Page Navigation, Limit Banner, Zoom
  // -------------------------------------------------------------------------
  function updateLimitBanner() {
    if (!state.limitReached) {
      el.pageLimitBanner.classList.add("hidden");
      return;
    }

    const maxPages = state.activeSlabPages;
    el.limitBannerTitle.textContent = `Page Limit Reached (${maxPages} pages)`;
    el.limitUpgradeActions.innerHTML = "";

    if (maxPages === 8) {
      el.limitBannerDesc.textContent =
        "Remaining notes were locked at 8 pages. Upgrade your slab to unlock the rest immediately:";
      el.limitUpgradeActions.appendChild(createUpgradeBtn(15, 9));
      el.limitUpgradeActions.appendChild(createUpgradeBtn(30, 25));
    } else if (maxPages === 15) {
      el.limitBannerDesc.textContent =
        "Remaining notes were locked at 15 pages. Upgrade your slab to unlock more pages:";
      el.limitUpgradeActions.appendChild(createUpgradeBtn(30, 16));
      el.limitUpgradeActions.appendChild(createUpgradeBtn(50, 40));
    } else if (maxPages === 30) {
      el.limitBannerDesc.textContent =
        "Remaining notes were locked at 30 pages. Upgrade to the 50-page max cap:";
      el.limitUpgradeActions.appendChild(createUpgradeBtn(50, 24));
    } else {
      el.limitBannerDesc.textContent =
        "Hard maximum 50-page cap reached. Reduce text scale or trim prompt sections to fit within 50 pages.";
    }

    el.pageLimitBanner.classList.remove("hidden");
  }

  function createUpgradeBtn(targetPages, deltaCost) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn-upgrade";
    btn.textContent = `Upgrade to ${targetPages} Pages (+₹${deltaCost})`;
    btn.addEventListener("click", () => handleUpgradeSlab(targetPages));
    return btn;
  }

  function updateSlabUsageMeter(renderedCount) {
    if (!el.slabUsageMeter) return;
    const cfg = window.HandwritingApiSlots.SLAB_CONFIG[state.activeSlabPages] || { pages: state.activeSlabPages, label: "Slab" };
    el.slabUsageMeter.textContent = `${renderedCount} / ${cfg.pages} Pages · ${cfg.label}`;
  }

  function renderCurrentPage() {
    const style = getStyleOptions();
    if (state.pages.length === 0) {
      drawPaperBackground(ctx, style, 1);
      drawStudentHeader(ctx, getHeaderInfo(), style);
      drawHandwrittenText(
        ctx,
        "Click 'Generate Assignment' or choose a preset to preview your handwritten notes.",
        getContentLeftX(style),
        180,
        21,
        false,
        1,
        style
      );
      if (el.pageJumpInput) {
        el.pageJumpInput.value = "1";
        el.pageJumpInput.max = "1";
      }
      if (el.pageTotalLabel) el.pageTotalLabel.textContent = "of 1";
      updateSlabUsageMeter(1);
      el.prevPageBtn.disabled = true;
      el.nextPageBtn.disabled = true;
      return;
    }

    const idx = Math.max(0, Math.min(state.currentPageIndex, state.pages.length - 1));
    state.currentPageIndex = idx;

    renderPageToCanvas(state.pages[idx], ctx);
    if (el.pageJumpInput) {
      el.pageJumpInput.value = String(idx + 1);
      el.pageJumpInput.max = String(state.pages.length);
    }
    if (el.pageTotalLabel) el.pageTotalLabel.textContent = `of ${state.pages.length}`;
    updateSlabUsageMeter(state.pages.length);
    el.prevPageBtn.disabled = idx === 0;
    el.nextPageBtn.disabled = idx >= state.pages.length - 1;
    updateLimitBanner();
  }

  function applyZoom() {
    if (state.zoomMode === "fit") {
      const stageW = Math.max(320, el.canvasStage.clientWidth - 48);
      const fitScale = Math.min(1, stageW / PAGE_W);
      state.zoomScale = fitScale;
      el.zoomVal.textContent = "Fit";
    } else {
      el.zoomVal.textContent = `${Math.round(state.zoomScale * 100)}%`;
    }
    el.canvasFrame.style.transform = `scale(${state.zoomScale})`;
  }

  // -------------------------------------------------------------------------
  // Generation & Upgrade Handlers
  // -------------------------------------------------------------------------
  function buildBlocksWithOptionalEmbed(rawBlocks) {
    const blocks = [...rawBlocks];
    if (state.embedImageObj) {
      const insertIdx = Math.min(2, blocks.length);
      blocks.splice(insertIdx, 0, {
        type: "figure",
        img: state.embedImageObj,
        caption: state.embedImageName || "Attached Diagram",
      });
    }
    return blocks;
  }

  function clearTopicError() {
    if (el.topicValidationMsg) el.topicValidationMsg.classList.add("hidden");
    el.topicInput.classList.remove("input-error");
  }

  async function handleGenerate() {
    const topic = el.topicInput.value.trim();
    if (!topic) {
      if (el.topicValidationMsg) el.topicValidationMsg.classList.remove("hidden");
      el.topicInput.classList.add("input-error");
      el.topicInput.focus();
      showStatus("Please enter a topic, syllabus points, or questions before generating.", "error");
      return;
    }
    clearTopicError();

    saveHeaderInfo();
    el.generateBtn.disabled = true;

    try {
      // 1. Deduct slab price from simulated wallet
      const walletRes = await window.HandwritingApiSlots.deductWallet({
        slabPages: state.activeSlabPages,
      });

      refreshWalletUI();

      if (!walletRes.ok) {
        showStatus(
          `${walletRes.error} Use '+₹50' in the top bar to top up your demo wallet.`,
          "error"
        );
        return;
      }

      // 2. Call API slot to generate structured content
      const genRes = await window.HandwritingApiSlots.generateAssignment({
        slabPages: state.activeSlabPages,
        topic,
        headerInfo: getHeaderInfo(),
        styleOptions: getStyleOptions(),
      });

      state.lastBlocks = buildBlocksWithOptionalEmbed(genRes.blocks);

      // 3. Paginate with strict maxPages lock
      const { pages, limitReached } = paginateBlocks(state.lastBlocks, state.activeSlabPages);
      state.pages = pages;
      state.limitReached = limitReached;
      state.currentPageIndex = 0;

      renderCurrentPage();
      applyZoom();

      showStatus(
        `Generated ${pages.length} page(s) under ${state.activeSlabPages}-page slab (₹${walletRes.charged} deducted).`,
        "success"
      );
    } finally {
      el.generateBtn.disabled = false;
    }
  }

  async function handleUpgradeSlab(targetPages) {
    const res = await window.HandwritingApiSlots.upgradeSlab({
      fromSlabPages: state.activeSlabPages,
      toSlabPages: targetPages,
    });

    refreshWalletUI();

    if (!res.ok) {
      showStatus(`${res.error} Click '+₹50' to top up your demo wallet.`, "error");
      return;
    }

    selectSlab(res.toSlabPages);

    // Re-paginate existing content under new slab cap
    const { pages, limitReached } = paginateBlocks(state.lastBlocks, state.activeSlabPages);
    state.pages = pages;
    state.limitReached = limitReached;
    renderCurrentPage();

    showStatus(
      `Upgraded to ${res.toSlabPages} pages (+₹${res.deltaPaid}). Unlocked ${pages.length} total page(s).`,
      "success"
    );
  }

  function reRenderLiveStyleChanges() {
    if (state.lastBlocks.length > 0) {
      const { pages, limitReached } = paginateBlocks(state.lastBlocks, state.activeSlabPages);
      state.pages = pages;
      state.limitReached = limitReached;
      if (state.currentPageIndex >= pages.length) {
        state.currentPageIndex = Math.max(0, pages.length - 1);
      }
    }
    renderCurrentPage();
  }

  // -------------------------------------------------------------------------
  // Exports: PNG & Multi-Page PDF (jsPDF)
  // -------------------------------------------------------------------------
  function downloadCurrentPagePng() {
    const pageNum = state.pages.length ? state.currentPageIndex + 1 : 1;
    const link = document.createElement("a");
    link.download = `handwritten-page-${pageNum}.png`;
    link.href = el.pageCanvas.toDataURL("image/png");
    link.click();
  }

  function downloadAllPagesPdf() {
    if (!window.jspdf || !window.jspdf.jsPDF) {
      showStatus("PDF library (jsPDF) is still loading or unavailable offline.", "error");
      return;
    }

    const pagesToExport = state.pages.length > 0 ? state.pages : [];
    if (pagesToExport.length === 0) {
      showStatus("Generate an assignment first before exporting to PDF.", "error");
      return;
    }

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();

    const offscreen = document.createElement("canvas");
    offscreen.width = PAGE_W;
    offscreen.height = PAGE_H;
    const offCtx = offscreen.getContext("2d");

    pagesToExport.forEach((pageObj, i) => {
      if (i > 0) pdf.addPage();
      renderPageToCanvas(pageObj, offCtx);
      const imgData = offscreen.toDataURL("image/jpeg", 0.92);
      pdf.addImage(imgData, "JPEG", 0, 0, pdfW, pdfH);
    });

    pdf.save("same-handwriting-assignment.pdf");
    showStatus(`Exported ${pagesToExport.length} page(s) to PDF.`, "success");
  }

  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(",")[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  async function downloadAllPagesWord() {
    if (!window.JSZip) {
      showStatus("Word exporter (JSZip) is still loading or unavailable offline.", "error");
      return;
    }

    const pagesToExport = state.pages.length > 0 ? state.pages.slice(0, HARD_MAX_PAGES) : [];
    if (pagesToExport.length === 0) {
      showStatus("Generate an assignment first before exporting to Word (.docx).", "error");
      return;
    }

    const originalLabel = el.downloadWordBtn.textContent;
    el.downloadWordBtn.disabled = true;
    el.downloadWordBtn.textContent = `Packaging ${pagesToExport.length}p...`;

    try {
      const zip = new window.JSZip();

      // A4 size in EMUs (1 inch = 914400 EMUs; A4 = 8.27 x 11.69 in; fitted cleanly inside 0.3in margins)
      const emuW = 7010400;
      const emuH = 9914000;

      const offscreen = document.createElement("canvas");
      offscreen.width = PAGE_W;
      offscreen.height = PAGE_H;
      const offCtx = offscreen.getContext("2d");

      const relsEntries = [];
      const bodyParagraphs = [];

      for (let i = 0; i < pagesToExport.length; i++) {
        const pageNum = i + 1;
        const rId = `rId${pageNum}`;
        const mediaName = `page${pageNum}.jpg`;

        renderPageToCanvas(pagesToExport[i], offCtx);
        const jpgBytes = dataUrlToUint8Array(offscreen.toDataURL("image/jpeg", 0.9));
        zip.file(`word/media/${mediaName}`, jpgBytes);

        relsEntries.push(
          `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${mediaName}"/>`
        );

        const pageBreakXml =
          i < pagesToExport.length - 1 ? `<w:r><w:br w:type="page"/></w:r>` : "";

        bodyParagraphs.push(`
          <w:p>
            <w:r>
              <w:drawing>
                <wp:inline distT="0" distB="0" distL="0" distR="0"
                  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
                  <wp:extent cx="${emuW}" cy="${emuH}"/>
                  <wp:docPr id="${pageNum}" name="Handwritten Page ${pageNum}"/>
                  <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
                    <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                      <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                        <pic:nvPicPr>
                          <pic:cNvPr id="${pageNum}" name="${mediaName}"/>
                          <pic:cNvPicPr/>
                        </pic:nvPicPr>
                        <pic:blipFill>
                          <a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                          <a:stretch><a:fillRect/></a:stretch>
                        </pic:blipFill>
                        <pic:spPr>
                          <a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuW}" cy="${emuH}"/></a:xfrm>
                          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                        </pic:spPr>
                      </pic:pic>
                    </a:graphicData>
                  </a:graphic>
                </wp:inline>
              </w:drawing>
            </w:r>
            ${pageBreakXml}
          </w:p>
        `);
      }

      zip.file(
        "[Content_Types].xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
      );

      zip.file(
        "_rels/.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
      );

      zip.file(
        "word/_rels/document.xml.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relsEntries.join("\n  ")}
</Relationships>`
      );

      zip.file(
        "word/document.xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParagraphs.join("\n")}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="432" w:right="432" w:bottom="432" w:left="432"/>
    </w:sectPr>
  </w:body>
</w:document>`
      );

      const blob = await zip.generateAsync({
        type: "blob",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "assignment-handwritten.docx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);

      showStatus(`Exported ${pagesToExport.length} page(s) to Word (.docx).`, "success");
    } catch (err) {
      showStatus("Failed to export Word (.docx): " + err.message, "error");
    } finally {
      el.downloadWordBtn.disabled = false;
      el.downloadWordBtn.textContent = originalLabel;
    }
  }

  // -------------------------------------------------------------------------
  // One-Click Sample Presets
  // -------------------------------------------------------------------------
  function loadPresetOs() {
    el.subjectName.value = "Operating Systems";
    el.topicInput.value = [
      "1. CPU Scheduling Algorithms & Process Lifecycle",
      "CPU scheduling determines which ready process is allocated the CPU next. Key goals include maximizing CPU utilization, throughput, and minimizing turnaround and waiting time.",
      "[FLOW: New Process -> Ready Queue -> CPU Execution -> I/O Wait -> Terminated]",
      "2. Comparison of Scheduling Policies",
      "First-Come First-Served (FCFS) is simple but suffers from the convoy effect. Shortest Job First (SJF) minimizes average waiting time, while Round Robin ensures fair time-slicing for interactive systems.",
      "[CHART: Average Throughput Score | FCFS:54, SJF:84, RoundRobin:78, MLFQ:91]",
    ].join("\n");
    saveHeaderInfo();
    showStatus("Loaded OS Scheduling preset with Flowchart & Chart.", "info");
  }

  function loadPresetNetworksMultiPage() {
    el.subjectName.value = "Computer Networks";
    el.topicInput.value = [
      "1. OSI Reference Model & Encapsulation",
      "The Open Systems Interconnection (OSI) model partitions network communication into seven modular layers. Each layer adds control headers during encapsulation on the sender side and strips them on the receiver side.",
      "[FLOW: Application -> Transport -> Network -> Data Link -> Physical]",
      "2. TCP Congestion Control & Flow Mechanics",
      "TCP uses Slow Start, Congestion Avoidance, Fast Retransmit, and Fast Recovery to adapt transmission rates dynamically. The congestion window (cwnd) grows exponentially until a threshold is reached, then linearly to avoid packet loss.",
      "[CHART: Link Utilization (%) | UDP:68, TCP-Tahoe:74, TCP-Reno:83, BBR:95]",
      "3. DNS Resolution & Caching Hierarchy",
      "Domain Name System (DNS) translates human-readable hostnames into IP addresses using a distributed hierarchy of Recursive Resolvers, Root Servers, TLD Servers, and Authoritative Name Servers.",
      "[FLOW: Client Stub -> Recursive Resolver -> Root Server -> TLD Server -> Authoritative]",
      "4. HTTP/2 vs HTTP/3 (QUIC) Performance",
      "HTTP/2 introduced stream multiplexing over a single TCP connection, eliminating application-level head-of-line blocking. HTTP/3 goes further by running over QUIC (UDP), removing transport-level head-of-line blocking and enabling 0-RTT handshakes.",
      "[CHART: Page Load Latency (ms) | HTTP/1.1:420, HTTP/2:260, HTTP/3:175]",
      "5. Routing Protocols: Distance Vector vs Link State",
      "Distance Vector protocols (such as RIP) exchange routing tables with immediate neighbors periodically and rely on Bellman-Ford updates. Link State protocols (such as OSPF) flood topology advertisements across the area and compute shortest paths independently via Dijkstra's algorithm.",
      "6. Network Security: TLS 1.3 Handshake",
      "TLS 1.3 streamlines encrypted session establishment to a single round-trip (1-RTT) by removing legacy cipher suites and encrypting server certificates immediately after the ServerHello message.",
      "7. Quality of Service (QoS) & Traffic Shaping",
      "Token Bucket and Leaky Bucket algorithms regulate bursty traffic, ensuring latency-sensitive voice and video streams receive bounded jitter while bulk transfers utilize remaining bandwidth.",
      "8. Summary & Exam Revision Notes",
      "Always distinguish between transport-layer reliability (TCP) and network-layer best-effort delivery (IP). Understanding encapsulation, congestion windows, and DNS caching accounts for the majority of system design questions.",
    ].join("\n");
    saveHeaderInfo();
    showStatus(
      "Loaded Multi-Page Networks Deep-Dive preset. Generate on 8-page slab to test strict page-cap & upgrade!",
      "info"
    );
  }

  function loadPresetFinance() {
    el.subjectName.value = "Financial Accounting & Costing";
    el.topicInput.value = [
      "1. Cost Variance & Budgetary Control",
      "Standard costing compares predetermined budget benchmarks against actual operational expenditure to isolate material, labor, and overhead variances.",
      "[BOX: Variance Formula — Total Variance = Actual Cost - Standard Cost (Favorable if < 0)]",
      "[TABLE: Department | Variance % || Engineering | -5.7% Favorable, Cloud Infra | +22.3% Review, Marketing | -3.1% Favorable]",
      "2. Departmental Spend Comparison",
      "[CHART: Q4 Budget Utilization (%) | Eng:94, Cloud:122, Ops:113, Support:95]",
    ].join("\n");
    saveHeaderInfo();
    showStatus("Loaded Financial Variance & Costing preset.", "info");
  }

  function loadPresetDbms() {
    el.subjectName.value = "Database Management Systems";
    el.topicInput.value = [
      "1. Relational Normalization Pipeline (1NF to BCNF)",
      "Normalization decomposes redundant relation schemas into lossless, dependency-preserving tables to eliminate insertion, update, and deletion anomalies.",
      "[FLOW: Unnormalized -> 1NF Atomic -> 2NF Full Key -> 3NF No Transitive -> BCNF]",
      "[BOX: Key Rule — Every determinant in BCNF must be a candidate superkey]",
      "[TABLE: Normal Form | Eliminates || 1NF | Repeating Groups, 2NF | Partial Dependency, 3NF | Transitive Dependency]",
    ].join("\n");
    saveHeaderInfo();
    showStatus("Loaded DBMS & Normalization Flow preset.", "info");
  }

  function insertHelperBlock(snippet) {
    const ta = el.topicInput;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    const prefix = start > 0 && ta.value[start - 1] !== "\n" ? "\n" : "";
    const suffix = "\n";
    ta.value = ta.value.slice(0, start) + prefix + snippet + suffix + ta.value.slice(end);
    ta.focus();
    clearTopicError();
  }

  // -------------------------------------------------------------------------
  // Event Wiring
  // -------------------------------------------------------------------------
  function bindEvents() {
    el.statusCloseBtn.addEventListener("click", hideStatus);

    el.demoTopupBtn.addEventListener("click", () => {
      const next = window.HandwritingApiSlots.topUpDemoWallet(50);
      refreshWalletUI();
      showStatus(`Added ₹50 demo balance. Current wallet: ₹${next}.`, "info");
    });

    el.slabSelector.addEventListener("click", (e) => {
      const card = e.target.closest(".slab-card");
      if (!card) return;
      selectSlab(Number(card.dataset.slab));
    });

    // Handwriting Sample Upload (In-Memory Only)
    el.sampleUploadInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.sampleImageInfo = { name: file.name, dataUrl: reader.result };
        el.sampleThumbImg.src = reader.result;
        el.sampleFileName.textContent = `${file.name} (Matched)`;
        el.samplePreviewBox.classList.remove("hidden");
        showStatus("Handwriting sample loaded in memory (zero server storage).", "info");
      };
      reader.readAsDataURL(file);
    });

    el.clearSampleBtn.addEventListener("click", () => {
      state.sampleImageInfo = null;
      el.sampleUploadInput.value = "";
      el.samplePreviewBox.classList.add("hidden");
    });

    // Embedded Custom Image Upload (In-Memory Only)
    el.embedImageInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          state.embedImageObj = img;
          state.embedImageName = file.name;
          el.embedThumbImg.src = reader.result;
          el.embedFileName.textContent = file.name;
          el.embedPreviewBox.classList.remove("hidden");
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    el.clearEmbedBtn.addEventListener("click", () => {
      state.embedImageObj = null;
      state.embedImageName = "";
      el.embedImageInput.value = "";
      el.embedPreviewBox.classList.add("hidden");
    });

    // Live style controls
    [
      el.stylePreset,
      el.inkTone,
      el.sheetType,
      el.lineSpacingCtrl,
      el.pageNumberPosCtrl,
      el.redMarginCtrl,
    ]
      .filter(Boolean)
      .forEach((ctrl) => {
        ctrl.addEventListener("change", reRenderLiveStyleChanges);
      });

    el.slantSlider.addEventListener("input", () => {
      el.slantVal.textContent = `${el.slantSlider.value}°`;
      reRenderLiveStyleChanges();
    });

    el.jitterSlider.addEventListener("input", () => {
      el.jitterVal.textContent = `${el.jitterSlider.value}%`;
      reRenderLiveStyleChanges();
    });

    el.scaleSlider.addEventListener("input", () => {
      el.scaleVal.textContent = `${el.scaleSlider.value}%`;
      reRenderLiveStyleChanges();
    });

    // Header localStorage sync
    [el.studentName, el.studentRoll, el.subjectName, el.assignmentDate, el.assignmentTitle]
      .filter(Boolean)
      .forEach((inp) => {
        inp.addEventListener("input", () => {
          saveHeaderInfo();
          renderCurrentPage();
        });
      });

    // Presets, Quick Insert Chips & Required Topic Validation Clear
    el.presetOsBtn.addEventListener("click", () => {
      loadPresetOs();
      clearTopicError();
    });
    el.presetNetBtn.addEventListener("click", () => {
      loadPresetNetworksMultiPage();
      clearTopicError();
    });
    el.presetFinBtn?.addEventListener("click", () => {
      loadPresetFinance();
      clearTopicError();
    });
    el.presetDbmsBtn?.addEventListener("click", () => {
      loadPresetDbms();
      clearTopicError();
    });

    el.insertFlowChip?.addEventListener("click", () =>
      insertHelperBlock("[FLOW: Input -> Processing -> Validation -> Output]")
    );
    el.insertChartChip?.addEventListener("click", () =>
      insertHelperBlock("[CHART: Performance Comparison | Module A: 78, Module B: 91, Module C: 64]")
    );
    el.insertTableChip?.addEventListener("click", () =>
      insertHelperBlock("[TABLE: Aspect | Summary || Approach A | Fast & Lightweight, Approach B | Structured & Detailed]")
    );
    el.insertBoxChip?.addEventListener("click", () =>
      insertHelperBlock("[BOX: Key Takeaway — Summarize core rule or formula here]")
    );

    el.topicInput.addEventListener("input", () => {
      if (el.topicInput.value.trim()) clearTopicError();
    });

    // Generate
    el.generateBtn.addEventListener("click", handleGenerate);

    // Pagination & Direct Page Jump
    el.prevPageBtn.addEventListener("click", () => {
      if (state.currentPageIndex > 0) {
        state.currentPageIndex--;
        renderCurrentPage();
      }
    });

    el.nextPageBtn.addEventListener("click", () => {
      if (state.currentPageIndex < state.pages.length - 1) {
        state.currentPageIndex++;
        renderCurrentPage();
      }
    });

    el.pageJumpInput?.addEventListener("change", () => {
      if (state.pages.length === 0) {
        el.pageJumpInput.value = "1";
        return;
      }
      const target = Math.max(1, Math.min(state.pages.length, parseInt(el.pageJumpInput.value, 10) || 1));
      state.currentPageIndex = target - 1;
      renderCurrentPage();
    });

    // Zoom
    el.zoomInBtn.addEventListener("click", () => {
      state.zoomMode = "manual";
      state.zoomScale = Math.min(1.4, state.zoomScale + 0.1);
      applyZoom();
    });

    el.zoomOutBtn.addEventListener("click", () => {
      state.zoomMode = "manual";
      state.zoomScale = Math.max(0.4, state.zoomScale - 0.1);
      applyZoom();
    });

    el.zoomFitBtn.addEventListener("click", () => {
      state.zoomMode = "fit";
      applyZoom();
    });

    window.addEventListener("resize", () => {
      if (state.zoomMode === "fit") applyZoom();
    });

    // Exports
    el.downloadPngBtn.addEventListener("click", downloadCurrentPagePng);
    el.downloadPdfBtn.addEventListener("click", downloadAllPagesPdf);
    el.downloadWordBtn.addEventListener("click", downloadAllPagesWord);
  }

  // -------------------------------------------------------------------------
  // Init
  // -------------------------------------------------------------------------
  async function init() {
    loadHeaderInfo();
    refreshWalletUI();

    const params = new URLSearchParams(window.location.search);
    const requestedSlab = Number(params.get("slab"));
    const initialSlab = [8, 15, 30, 50].includes(requestedSlab) ? requestedSlab : 8;
    selectSlab(initialSlab);

    bindEvents();

    // Wait for Google Fonts before initial canvas draw so handwriting fonts render cleanly
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    renderCurrentPage();
    applyZoom();
  }

  init();
})();
