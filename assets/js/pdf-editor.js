/**
 * pdf-editor.js
 * ---------------------------------------------------------------------------
 * 100% Deterministic, Zero-AI Client-Side Multi-Page Browser PDF Editor.
 * Supports 60–150+ page PDFs via vertical page stack, IntersectionObserver
 * lazy rendering, off-screen canvas buffer release (>25 pages), and
 * per-page editsByPage[pageNum] persistence. Zero uploads, zero AI.
 */

(function () {
  "use strict";

  const FONT_SANS = '"Inter", Arial, sans-serif';
  const FONT_SERIF = '"Libre Baskerville", Georgia, serif';
  const FONT_MONO = '"JetBrains Mono", monospace';
  const FONT_SCRIPT = '"Caveat", cursive';

  function mapPdfFontDeterministically(fontName, styleObj) {
    const raw = `${fontName || ""} ${styleObj?.fontFamily || ""}`.toLowerCase();
    if (/courier|mono|consolas|menlo|code/.test(raw)) return FONT_MONO;
    if (/times|serif|georgia|garamond|baskerville|cambria/.test(raw)) return FONT_SERIF;
    if (/script|hand|caveat|brush|cursive/.test(raw)) return FONT_SCRIPT;
    return FONT_SANS;
  }

  function triggerDownload(bytes, filename, mime = "application/pdf") {
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function ensurePdfJsWorker() {
    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const ed = {
      pdfBytes: null,
      pdfDoc: null,
      totalPages: 0,
      currentPage: 1,
      zoom: 1.0,
      baseScale: 1.25,
      tool: "select",
      editsByPage: {}, // { [pageNum]: [object, ...] }
      pageViews: {}, // { [pageNum]: { box, baseCanvas, overlayCanvas, hitLayer, unscaledW, unscaledH, renderedZoom, rendering } }
      observer: null,
      historyUndo: [],
      historyRedo: [],
      selectedPage: 1,
      selectedId: null,
      dragState: null,
    };

    const el = {
      pdfInput: document.getElementById("editorPdfInput"),
      fileName: document.getElementById("editorFileName"),
      undoBtn: document.getElementById("edUndoBtn"),
      redoBtn: document.getElementById("edRedoBtn"),
      prevBtn: document.getElementById("edPrevPageBtn"),
      nextBtn: document.getElementById("edNextPageBtn"),
      pageCounter: document.getElementById("edPageCounter"),
      zoomOutBtn: document.getElementById("edZoomOutBtn"),
      zoomInBtn: document.getElementById("edZoomInBtn"),
      zoomVal: document.getElementById("edZoomVal"),
      exportBtn: document.getElementById("edExportPdfBtn"),
      modeGroup: document.getElementById("edModeGroup"),
      insertImgInput: document.getElementById("edInsertImgInput"),

      inspText: document.getElementById("inspTextInput"),
      inspFont: document.getElementById("inspFontSelect"),
      inspSize: document.getElementById("inspSizeInput"),
      inspBold: document.getElementById("inspBoldBtn"),
      inspItalic: document.getElementById("inspItalicBtn"),
      inspUnderline: document.getElementById("inspUnderlineBtn"),
      inspAlignL: document.getElementById("inspAlignL"),
      inspAlignC: document.getElementById("inspAlignC"),
      inspAlignR: document.getElementById("inspAlignR"),
      inspColor: document.getElementById("inspColorInput"),
      inspBgToggle: document.getElementById("inspBgToggle"),
      inspBgColor: document.getElementById("inspBgColorInput"),
      inspMatchFont: document.getElementById("inspMatchFontBtn"),
      inspMovePage: document.getElementById("inspMovePageInput"),
      inspMoveBtn: document.getElementById("inspMovePageBtn"),
      inspDup: document.getElementById("inspDupBtn"),
      inspFwd: document.getElementById("inspFwdBtn"),
      inspBack: document.getElementById("inspBackBtn"),
      inspDelete: document.getElementById("inspDeleteBtn"),

      canvasStage: document.getElementById("edCanvasStage"),
      emptyState: document.getElementById("edEmptyState"),
      pageStack: document.getElementById("edPageStack"),
    };

    function getPageItems(pageNum = ed.selectedPage) {
      if (!ed.editsByPage[pageNum]) ed.editsByPage[pageNum] = [];
      return ed.editsByPage[pageNum];
    }

    function getSelectedObject() {
      return getPageItems(ed.selectedPage).find((o) => o.id === ed.selectedId) || null;
    }

    function clonePageMap(map) {
      const out = {};
      for (const [k, arr] of Object.entries(map)) {
        out[k] = arr.map((item) => ({
          ...item,
          points: item.points ? item.points.map((p) => ({ ...p })) : undefined,
        }));
      }
      return out;
    }

    function pushHistory() {
      ed.historyUndo.push(clonePageMap(ed.editsByPage));
      if (ed.historyUndo.length > 40) ed.historyUndo.shift();
      ed.historyRedo = [];
      updateHistoryButtons();
    }

    function updateHistoryButtons() {
      el.undoBtn.disabled = ed.historyUndo.length === 0;
      el.redoBtn.disabled = ed.historyRedo.length === 0;
    }

    function syncInspector() {
      const obj = getSelectedObject();
      const alignBtns = [el.inspAlignL, el.inspAlignC, el.inspAlignR];

      if (!obj) {
        el.inspText.value = "";
        el.inspText.disabled = true;
        el.inspFont.disabled = true;
        el.inspSize.disabled = true;
        el.inspBold.disabled = true;
        el.inspItalic.disabled = true;
        el.inspUnderline.disabled = true;
        alignBtns.forEach((b) => {
          b.disabled = true;
          b.classList.remove("active");
        });
        el.inspColor.disabled = true;
        el.inspBgToggle.disabled = true;
        el.inspBgColor.disabled = true;
        el.inspMatchFont.disabled = true;
        el.inspMovePage.disabled = true;
        el.inspMoveBtn.disabled = true;
        el.inspDup.disabled = true;
        el.inspFwd.disabled = true;
        el.inspBack.disabled = true;
        el.inspDelete.disabled = true;
        return;
      }

      const isTextLike = ["text_patch", "text", "diagram_box"].includes(obj.type);
      el.inspText.disabled = !isTextLike;
      el.inspText.value = isTextLike ? obj.text || "" : `[${obj.type.toUpperCase()}]`;

      el.inspFont.disabled = !isTextLike;
      el.inspFont.value = obj.fontFamily || FONT_SANS;

      el.inspSize.disabled = !isTextLike;
      el.inspSize.value = obj.fontSize || 16;

      el.inspBold.disabled = !isTextLike;
      el.inspItalic.disabled = !isTextLike;
      el.inspUnderline.disabled = !isTextLike;
      el.inspBold.classList.toggle("active", Boolean(obj.bold));
      el.inspItalic.classList.toggle("active", Boolean(obj.italic));
      el.inspUnderline.classList.toggle("active", Boolean(obj.underline));

      const align = obj.align || "left";
      alignBtns.forEach((b) => {
        b.disabled = !isTextLike;
        b.classList.toggle("active", isTextLike && b.dataset.align === align);
      });

      el.inspColor.disabled = obj.type === "image" || obj.type === "highlight";
      el.inspColor.value = obj.color || "#0c0f14";

      el.inspBgToggle.disabled = !isTextLike;
      el.inspBgToggle.checked = Boolean(obj.bgPatch);
      el.inspBgColor.disabled = !isTextLike || !obj.bgPatch;
      el.inspBgColor.value = obj.bgColor || "#ffffff";

      el.inspMatchFont.disabled = !obj.detectedFontFamily;
      el.inspMovePage.disabled = false;
      el.inspMovePage.max = String(Math.max(1, ed.totalPages));
      el.inspMovePage.value = String(ed.selectedPage);
      el.inspMoveBtn.disabled = false;
      el.inspDup.disabled = false;
      el.inspFwd.disabled = false;
      el.inspBack.disabled = false;
      el.inspDelete.disabled = false;
    }

    function drawObjectOnContext(ctx, obj, scaleRatio = 1) {
      ctx.save();
      const x = obj.x * scaleRatio;
      const y = obj.y * scaleRatio;
      const w = (obj.w || 140) * scaleRatio;
      const h = (obj.h || 36) * scaleRatio;
      const fontSize = Math.round((obj.fontSize || 16) * scaleRatio);
      const fontStyle = `${obj.italic ? "italic " : ""}${obj.bold ? "700 " : "500 "}${fontSize}px ${obj.fontFamily || FONT_SANS}`;

      if (obj.type === "text_patch" || obj.type === "text") {
        if (obj.bgPatch) {
          ctx.fillStyle = obj.bgColor || "#ffffff";
          ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        }
        ctx.fillStyle = obj.color || "#0c0f14";
        ctx.font = fontStyle;
        ctx.textBaseline = "top";
        const text = obj.text || "";
        const align = obj.align || "left";
        const tw = ctx.measureText(text).width;
        let tx = x + 2;
        if (align === "center") tx = x + Math.max(0, (w - tw) / 2);
        else if (align === "right") tx = x + Math.max(0, w - tw - 2);
        ctx.fillText(text, tx, y + 2);

        if (obj.underline && tw > 0) {
          ctx.strokeStyle = obj.color || "#0c0f14";
          ctx.lineWidth = Math.max(1, fontSize * 0.07);
          ctx.beginPath();
          ctx.moveTo(tx, y + fontSize + 2);
          ctx.lineTo(tx + tw, y + fontSize + 2);
          ctx.stroke();
        }
      } else if (obj.type === "diagram_box") {
        ctx.fillStyle = obj.bgPatch ? obj.bgColor || "#ffffff" : "rgba(255, 255, 255, 0.94)";
        ctx.strokeStyle = obj.color || "#0c0f14";
        ctx.lineWidth = 2 * scaleRatio;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 8 * scaleRatio);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = obj.color || "#0c0f14";
        ctx.font = fontStyle;
        ctx.textBaseline = "middle";
        const text = obj.text || "Node";
        const tw = ctx.measureText(text).width;
        const align = obj.align || "center";
        let tx = x + (w - tw) / 2;
        if (align === "left") tx = x + 10 * scaleRatio;
        else if (align === "right") tx = x + w - tw - 10 * scaleRatio;
        ctx.fillText(text, tx, y + h / 2);
      } else if (obj.type === "arrow") {
        const x2 = x + w;
        const y2 = y + h;
        const angle = Math.atan2(y2 - y, x2 - x);
        const head = 12 * scaleRatio;
        ctx.strokeStyle = obj.color || "#ff4713";
        ctx.fillStyle = obj.color || "#ff4713";
        ctx.lineWidth = 2.6 * scaleRatio;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      } else if (obj.type === "circle") {
        ctx.strokeStyle = obj.color || "#ff4713";
        ctx.lineWidth = 2.4 * scaleRatio;
        ctx.beginPath();
        ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (obj.type === "highlight") {
        ctx.fillStyle = "rgba(250, 204, 21, 0.36)";
        ctx.fillRect(x, y, w, h);
      } else if (obj.type === "pen" && obj.points && obj.points.length > 1) {
        ctx.strokeStyle = obj.color || "#ff4713";
        ctx.lineWidth = 2.5 * scaleRatio;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        obj.points.forEach((pt, idx) => {
          const px = pt.x * scaleRatio;
          const py = pt.y * scaleRatio;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      } else if (obj.type === "image" && obj.img) {
        ctx.drawImage(obj.img, x, y, w, h);
      }

      ctx.restore();
    }

    function renderOverlayForPage(pageNum) {
      const view = ed.pageViews[pageNum];
      if (!view || view.overlayCanvas.width === 0) return;

      const overCtx = view.overlayCanvas.getContext("2d");
      const scaleRatio = ed.zoom;
      overCtx.clearRect(0, 0, view.overlayCanvas.width, view.overlayCanvas.height);

      getPageItems(pageNum).forEach((obj) => {
        drawObjectOnContext(overCtx, obj, scaleRatio);

        if (pageNum === ed.selectedPage && obj.id === ed.selectedId && obj.type !== "pen") {
          const x = obj.x * scaleRatio;
          const y = obj.y * scaleRatio;
          const w = (obj.w || 140) * scaleRatio;
          const h = (obj.h || 36) * scaleRatio;
          overCtx.save();
          overCtx.strokeStyle = "#ff4713";
          overCtx.lineWidth = 1.5;
          overCtx.setLineDash([4, 3]);
          overCtx.strokeRect(x - 3, y - 3, w + 6, h + 6);
          overCtx.setLineDash([]);
          overCtx.fillStyle = "#ff4713";
          overCtx.fillRect(x + w - 4, y + h - 4, 10, 10);
          overCtx.restore();
        }
      });
    }

    function renderAllVisibleOverlays() {
      for (let p = 1; p <= ed.totalPages; p++) {
        const view = ed.pageViews[p];
        if (view && view.renderedZoom === ed.zoom) {
          renderOverlayForPage(p);
        }
      }
    }

    function releaseOffscreenPage(pageNum) {
      const view = ed.pageViews[pageNum];
      if (!view || view.renderedZoom === null) return;
      view.baseCanvas.width = 0;
      view.baseCanvas.height = 0;
      view.overlayCanvas.width = 0;
      view.overlayCanvas.height = 0;
      view.hitLayer.innerHTML = "";
      view.renderedZoom = null;
    }

    async function renderPageIntoView(pageNum) {
      const view = ed.pageViews[pageNum];
      if (!view || !ed.pdfDoc) return;
      if (view.renderedZoom === ed.zoom || view.rendering) return;

      view.rendering = true;
      try {
        const page = await ed.pdfDoc.getPage(pageNum);
        const viewport = page.getViewport({ scale: ed.baseScale * ed.zoom });

        view.baseCanvas.width = viewport.width;
        view.baseCanvas.height = viewport.height;
        view.overlayCanvas.width = viewport.width;
        view.overlayCanvas.height = viewport.height;

        const baseCtx = view.baseCanvas.getContext("2d");
        await page.render({ canvasContext: baseCtx, viewport }).promise;

        view.hitLayer.innerHTML = "";
        const textContent = await page.getTextContent();
        textContent.items.forEach((item) => {
          const str = String(item.str || "").trim();
          if (!str) return;
          const tx = window.pdfjsLib.Util.transform(viewport.transform, item.transform);
          const fontHeight = Math.hypot(tx[2], tx[3]) || 14;
          const left = tx[4];
          const top = tx[5] - fontHeight;
          const width = Math.max(24, item.width * viewport.scale);
          const height = Math.max(14, fontHeight * 1.15);

          const styleObj = textContent.styles?.[item.fontName] || {};
          const detectedFontFamily = mapPdfFontDeterministically(item.fontName, styleObj);
          const detectedFontSize = Math.max(10, Math.round(fontHeight / ed.zoom));

          const div = document.createElement("div");
          div.className = "pdf-text-hit";
          div.title = `Click to edit: "${str}"`;
          div.style.left = `${left}px`;
          div.style.top = `${top}px`;
          div.style.width = `${width}px`;
          div.style.height = `${height}px`;

          div.addEventListener("click", (e) => {
            e.stopPropagation();
            pushHistory();
            const normScale = ed.zoom;
            const newObj = {
              id: "obj_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
              type: "text_patch",
              x: left / normScale,
              y: top / normScale,
              w: width / normScale,
              h: height / normScale,
              text: str,
              fontFamily: detectedFontFamily,
              fontSize: detectedFontSize,
              detectedFontFamily,
              detectedFontSize,
              bold: /bold/i.test(item.fontName || ""),
              italic: /italic|oblique/i.test(item.fontName || ""),
              underline: false,
              align: "left",
              color: "#0c0f14",
              bgPatch: true,
              bgColor: "#ffffff",
            };
            getPageItems(pageNum).push(newObj);
            ed.selectedPage = pageNum;
            ed.selectedId = newObj.id;
            setActiveTool("select");
            syncInspector();
            renderOverlayForPage(pageNum);
            el.inspText.focus();
            el.inspText.select();
          });

          view.hitLayer.appendChild(div);
        });

        view.hitLayer.classList.toggle("hidden", ed.tool !== "edit_text");
        view.renderedZoom = ed.zoom;
        renderOverlayForPage(pageNum);
      } finally {
        view.rendering = false;
      }
    }

    function hitTestObject(pageNum, px, py) {
      const items = getPageItems(pageNum);
      for (let i = items.length - 1; i >= 0; i--) {
        const o = items[i];
        if (o.type === "pen") continue;
        const w = o.w || 140;
        const h = o.h || 36;
        if (px >= o.x - 6 && px <= o.x + w + 8 && py >= o.y - 6 && py <= o.y + h + 8) {
          const onResize = px >= o.x + w - 10 && py >= o.y + h - 10;
          return { obj: o, onResize };
        }
      }
      return null;
    }

    function canvasCoords(overlayCanvas, evt) {
      const rect = overlayCanvas.getBoundingClientRect();
      return {
        x: (evt.clientX - rect.left) / ed.zoom,
        y: (evt.clientY - rect.top) / ed.zoom,
      };
    }

    function attachPageEvents(pageNum, overlayCanvas) {
      overlayCanvas.addEventListener("mousedown", (e) => {
        if (!ed.pdfDoc) return;
        const pt = canvasCoords(overlayCanvas, e);
        const prevSelectedPage = ed.selectedPage;

        if (ed.tool === "pen") {
          pushHistory();
          const penObj = {
            id: "obj_" + Date.now(),
            type: "pen",
            color: el.inspColor.value || "#ff4713",
            points: [{ x: pt.x, y: pt.y }],
          };
          getPageItems(pageNum).push(penObj);
          ed.selectedPage = pageNum;
          ed.selectedId = penObj.id;
          ed.dragState = { mode: "pen", pageNum, overlayCanvas, obj: penObj };
          if (prevSelectedPage !== pageNum) renderOverlayForPage(prevSelectedPage);
          renderOverlayForPage(pageNum);
          return;
        }

        if (["add_text", "diagram_box", "arrow", "circle", "highlight"].includes(ed.tool)) {
          pushHistory();
          const defaults = {
            add_text: { type: "text", w: 190, h: 28, text: "New Sentence / Label", fontFamily: FONT_SANS, fontSize: 16, bold: true, align: "left", color: "#0c0f14", bgPatch: false, bgColor: "#ffffff" },
            diagram_box: { type: "diagram_box", w: 155, h: 52, text: "Process Step", fontFamily: FONT_SANS, fontSize: 14, bold: true, align: "center", color: "#0c0f14", bgPatch: true, bgColor: "#ffffff" },
            arrow: { type: "arrow", w: 110, h: 0, color: "#ff4713" },
            circle: { type: "circle", w: 90, h: 90, color: "#ff4713" },
            highlight: { type: "highlight", w: 160, h: 24, color: "#facc15" },
          };
          const spec = defaults[ed.tool];
          const created = { id: "obj_" + Date.now(), x: pt.x, y: pt.y, ...spec };
          getPageItems(pageNum).push(created);
          ed.selectedPage = pageNum;
          ed.selectedId = created.id;
          setActiveTool("select");
          syncInspector();
          if (prevSelectedPage !== pageNum) renderOverlayForPage(prevSelectedPage);
          renderOverlayForPage(pageNum);
          return;
        }

        const hit = hitTestObject(pageNum, pt.x, pt.y);
        if (hit) {
          pushHistory();
          ed.selectedPage = pageNum;
          ed.selectedId = hit.obj.id;
          ed.dragState = {
            mode: hit.onResize ? "resize" : "move",
            pageNum,
            overlayCanvas,
            obj: hit.obj,
            startX: pt.x,
            startY: pt.y,
            origX: hit.obj.x,
            origY: hit.obj.y,
            origW: hit.obj.w || 140,
            origH: hit.obj.h || 36,
            offsetX: pt.x - hit.obj.x,
            offsetY: pt.y - hit.obj.y,
            dropTargetPage: pageNum,
          };
        } else {
          ed.selectedId = null;
        }
        syncInspector();
        if (prevSelectedPage !== pageNum) renderOverlayForPage(prevSelectedPage);
        renderOverlayForPage(pageNum);
      });
    }

    function clearDropTargets() {
      for (let p = 1; p <= ed.totalPages; p++) {
        ed.pageViews[p]?.box.classList.remove("drop-target");
      }
    }

    function findPageAtClientPoint(clientX, clientY) {
      for (let p = 1; p <= ed.totalPages; p++) {
        const view = ed.pageViews[p];
        if (!view) continue;
        const rect = view.box.getBoundingClientRect();
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
          return p;
        }
      }
      return null;
    }

    window.addEventListener("mousemove", (e) => {
      if (!ed.dragState) return;
      const { mode, pageNum, overlayCanvas, obj, startX, startY, origX, origY, origW, origH } = ed.dragState;
      const pt = canvasCoords(overlayCanvas, e);

      if (mode === "pen") {
        obj.points.push({ x: pt.x, y: pt.y });
        renderOverlayForPage(pageNum);
      } else if (mode === "move") {
        obj.x = origX + (pt.x - startX);
        obj.y = origY + (pt.y - startY);
        renderOverlayForPage(pageNum);

        const hoverPage = findPageAtClientPoint(e.clientX, e.clientY);
        clearDropTargets();
        if (hoverPage && hoverPage !== pageNum) {
          ed.pageViews[hoverPage]?.box.classList.add("drop-target");
          ed.dragState.dropTargetPage = hoverPage;
        } else {
          ed.dragState.dropTargetPage = pageNum;
        }
      } else if (mode === "resize") {
        obj.w = obj.type === "arrow" ? origW + (pt.x - startX) : Math.max(24, origW + (pt.x - startX));
        obj.h = obj.type === "arrow" ? origH + (pt.y - startY) : Math.max(18, origH + (pt.y - startY));
        renderOverlayForPage(pageNum);
      }
    });

    window.addEventListener("mouseup", (e) => {
      if (!ed.dragState) return;
      const { mode, pageNum, obj, offsetX, offsetY, dropTargetPage } = ed.dragState;
      clearDropTargets();

      if (mode === "move" && dropTargetPage && dropTargetPage !== pageNum) {
        const targetView = ed.pageViews[dropTargetPage];
        if (targetView) {
          const rect = targetView.box.getBoundingClientRect();
          const dropX = Math.max(0, Math.min(targetView.unscaledW - 20, (e.clientX - rect.left) / ed.zoom - (offsetX || 0)));
          const dropY = Math.max(0, Math.min(targetView.unscaledH - 20, (e.clientY - rect.top) / ed.zoom - (offsetY || 0)));

          ed.editsByPage[pageNum] = getPageItems(pageNum).filter((o) => o.id !== obj.id);
          obj.x = dropX;
          obj.y = dropY;
          getPageItems(dropTargetPage).push(obj);

          ed.selectedPage = dropTargetPage;
          ed.selectedId = obj.id;
          renderOverlayForPage(pageNum);
          renderOverlayForPage(dropTargetPage);
          syncInspector();
          window.AppShell.showToast(`Moved item to Page ${dropTargetPage}.`, "info");
        }
      }

      ed.dragState = null;
    });

    function updatePageIndicatorUI() {
      el.pageCounter.textContent = `Page ${ed.currentPage} / ${ed.totalPages}`;
      el.prevBtn.disabled = ed.currentPage <= 1;
      el.nextBtn.disabled = ed.currentPage >= ed.totalPages;
      el.zoomVal.textContent = `${Math.round(ed.zoom * 100)}%`;
    }

    function applyZoomToAllPlaceholders() {
      for (let p = 1; p <= ed.totalPages; p++) {
        const view = ed.pageViews[p];
        if (!view) continue;
        view.box.style.width = `${Math.round(view.unscaledW * ed.zoom)}px`;
        view.box.style.height = `${Math.round(view.unscaledH * ed.zoom)}px`;
        view.renderedZoom = null;
      }
      updatePageIndicatorUI();
      // Re-render pages near currentPage immediately
      const start = Math.max(1, ed.currentPage - 1);
      const end = Math.min(ed.totalPages, ed.currentPage + 2);
      for (let p = start; p <= end; p++) {
        renderPageIntoView(p);
      }
    }

    async function buildFullPageStack() {
      if (ed.observer) ed.observer.disconnect();
      el.pageStack.innerHTML = "";
      ed.pageViews = {};

      // Pre-compute exact page dimensions for every page (1..numPages) so scrolling never jumps
      for (let p = 1; p <= ed.totalPages; p++) {
        const page = await ed.pdfDoc.getPage(p);
        const baseVp = page.getViewport({ scale: ed.baseScale });

        const box = document.createElement("div");
        box.className = "page-stage-box";
        box.dataset.page = String(p);
        box.style.width = `${Math.round(baseVp.width * ed.zoom)}px`;
        box.style.height = `${Math.round(baseVp.height * ed.zoom)}px`;

        const badge = document.createElement("span");
        badge.className = "page-corner-badge";
        badge.textContent = `Page ${p}`;

        const baseCanvas = document.createElement("canvas");
        baseCanvas.className = "pdf-base-canvas";

        const overlayCanvas = document.createElement("canvas");
        overlayCanvas.className = "pdf-overlay-canvas";

        const hitLayer = document.createElement("div");
        hitLayer.className = "text-hit-layer hidden";

        box.appendChild(badge);
        box.appendChild(baseCanvas);
        box.appendChild(overlayCanvas);
        box.appendChild(hitLayer);
        el.pageStack.appendChild(box);

        ed.pageViews[p] = {
          box,
          baseCanvas,
          overlayCanvas,
          hitLayer,
          unscaledW: baseVp.width,
          unscaledH: baseVp.height,
          renderedZoom: null,
          rendering: false,
        };

        attachPageEvents(p, overlayCanvas);
      }

      // Lazy IntersectionObserver with generous 450px rootMargin
      ed.observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const p = Number(entry.target.dataset.page);
            if (entry.isIntersecting) {
              renderPageIntoView(p);
            } else if (ed.totalPages > 25 && Math.abs(p - ed.currentPage) > 8) {
              releaseOffscreenPage(p);
            }
          });
        },
        { root: el.canvasStage, rootMargin: "450px 0px", threshold: 0.01 }
      );

      for (let p = 1; p <= ed.totalPages; p++) {
        ed.observer.observe(ed.pageViews[p].box);
      }

      updatePageIndicatorUI();
      renderPageIntoView(1);
    }

    // Scroll-aware Page X / Y indicator
    let scrollRaf = null;
    el.canvasStage.addEventListener("scroll", () => {
      if (scrollRaf || !ed.totalPages) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = null;
        const stageTop = el.canvasStage.getBoundingClientRect().top;
        let bestPage = ed.currentPage;
        let bestDist = Infinity;

        for (let p = 1; p <= ed.totalPages; p++) {
          const view = ed.pageViews[p];
          if (!view) continue;
          const rect = view.box.getBoundingClientRect();
          const dist = Math.abs(rect.top - stageTop - 24);
          if (dist < bestDist) {
            bestDist = dist;
            bestPage = p;
          }
        }

        if (bestPage !== ed.currentPage) {
          ed.currentPage = bestPage;
          updatePageIndicatorUI();
        }
      });
    });

    function setActiveTool(toolName) {
      ed.tool = toolName;
      el.modeGroup.querySelectorAll(".tool-btn[data-tool]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tool === toolName);
      });
      for (let p = 1; p <= ed.totalPages; p++) {
        ed.pageViews[p]?.hitLayer.classList.toggle("hidden", toolName !== "edit_text");
      }
    }

    // Load PDF
    el.pdfInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!window.pdfjsLib) {
        window.AppShell.showToast("PDF.js is still loading.", "error");
        return;
      }
      ensurePdfJsWorker();
      ed.pdfBytes = await file.arrayBuffer();
      ed.pdfDoc = await window.pdfjsLib.getDocument({ data: ed.pdfBytes.slice(0) }).promise;
      ed.totalPages = ed.pdfDoc.numPages;
      ed.currentPage = 1;
      ed.selectedPage = 1;
      ed.editsByPage = {};
      ed.historyUndo = [];
      ed.historyRedo = [];
      ed.selectedId = null;
      updateHistoryButtons();

      el.fileName.textContent = `${file.name} (${ed.totalPages} pages)`;
      el.emptyState.classList.add("hidden");
      el.pageStack.classList.remove("hidden");
      el.exportBtn.disabled = false;

      await buildFullPageStack();
      window.AppShell.showToast(`Loaded all ${ed.totalPages} pages of ${file.name} in browser memory.`, "success");
    });

    // Undo / Redo
    el.undoBtn.addEventListener("click", () => {
      if (!ed.historyUndo.length) return;
      ed.historyRedo.push(clonePageMap(ed.editsByPage));
      ed.editsByPage = ed.historyUndo.pop();
      ed.selectedId = null;
      updateHistoryButtons();
      syncInspector();
      renderAllVisibleOverlays();
    });

    el.redoBtn.addEventListener("click", () => {
      if (!ed.historyRedo.length) return;
      ed.historyUndo.push(clonePageMap(ed.editsByPage));
      ed.editsByPage = ed.historyRedo.pop();
      ed.selectedId = null;
      updateHistoryButtons();
      syncInspector();
      renderAllVisibleOverlays();
    });

    el.modeGroup.addEventListener("click", (e) => {
      const btn = e.target.closest(".tool-btn[data-tool]");
      if (!btn) return;
      setActiveTool(btn.dataset.tool);
    });

    // Smooth Prev / Next page scroll
    el.prevBtn.addEventListener("click", () => {
      if (ed.currentPage > 1) {
        ed.currentPage--;
        ed.pageViews[ed.currentPage]?.box.scrollIntoView({ behavior: "smooth", block: "start" });
        updatePageIndicatorUI();
      }
    });

    el.nextBtn.addEventListener("click", () => {
      if (ed.currentPage < ed.totalPages) {
        ed.currentPage++;
        ed.pageViews[ed.currentPage]?.box.scrollIntoView({ behavior: "smooth", block: "start" });
        updatePageIndicatorUI();
      }
    });

    el.zoomInBtn.addEventListener("click", () => {
      ed.zoom = Math.min(2.0, ed.zoom + 0.15);
      applyZoomToAllPlaceholders();
    });

    el.zoomOutBtn.addEventListener("click", () => {
      ed.zoom = Math.max(0.5, ed.zoom - 0.15);
      applyZoomToAllPlaceholders();
    });

    // Inspector Bindings
    el.inspText.addEventListener("input", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      obj.text = el.inspText.value;
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspFont.addEventListener("change", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      pushHistory();
      obj.fontFamily = el.inspFont.value;
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspSize.addEventListener("input", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      obj.fontSize = Math.max(8, Math.min(72, Number(el.inspSize.value) || 16));
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspBold.addEventListener("click", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      pushHistory();
      obj.bold = !obj.bold;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspItalic.addEventListener("click", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      pushHistory();
      obj.italic = !obj.italic;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspUnderline.addEventListener("click", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      pushHistory();
      obj.underline = !obj.underline;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
    });

    [el.inspAlignL, el.inspAlignC, el.inspAlignR].forEach((btn) => {
      btn.addEventListener("click", () => {
        const obj = getSelectedObject();
        if (!obj) return;
        pushHistory();
        obj.align = btn.dataset.align;
        syncInspector();
        renderOverlayForPage(ed.selectedPage);
      });
    });

    el.inspColor.addEventListener("input", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      obj.color = el.inspColor.value;
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspBgToggle.addEventListener("change", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      pushHistory();
      obj.bgPatch = el.inspBgToggle.checked;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspBgColor.addEventListener("input", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      obj.bgColor = el.inspBgColor.value;
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspMatchFont.addEventListener("click", () => {
      const obj = getSelectedObject();
      if (!obj || !obj.detectedFontFamily) return;
      pushHistory();
      obj.fontFamily = obj.detectedFontFamily;
      obj.fontSize = obj.detectedFontSize || obj.fontSize;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
      window.AppShell.showToast("Matched existing PDF font & size.", "info");
    });

    el.inspMoveBtn.addEventListener("click", async () => {
      const obj = getSelectedObject();
      if (!obj || !ed.totalPages) return;
      const targetPage = Math.max(1, Math.min(ed.totalPages, parseInt(el.inspMovePage.value, 10) || 1));
      if (targetPage === ed.selectedPage) return;

      pushHistory();
      const sourcePage = ed.selectedPage;
      ed.editsByPage[sourcePage] = getPageItems(sourcePage).filter((o) => o.id !== obj.id);
      getPageItems(targetPage).push(obj);

      ed.selectedPage = targetPage;
      ed.selectedId = obj.id;
      renderOverlayForPage(sourcePage);
      ed.pageViews[targetPage]?.box.scrollIntoView({ behavior: "smooth", block: "start" });
      await renderPageIntoView(targetPage);
      renderOverlayForPage(targetPage);
      syncInspector();
      window.AppShell.showToast(`Moved item to Page ${targetPage}.`, "success");
    });

    el.inspDup.addEventListener("click", () => {
      const obj = getSelectedObject();
      if (!obj) return;
      pushHistory();
      const copy = {
        ...obj,
        id: "obj_" + Date.now(),
        x: (obj.x || 0) + 14,
        y: (obj.y || 0) + 14,
        points: obj.points ? obj.points.map((p) => ({ x: p.x + 14, y: p.y + 14 })) : undefined,
      };
      getPageItems(ed.selectedPage).push(copy);
      ed.selectedId = copy.id;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspFwd.addEventListener("click", () => {
      const items = getPageItems(ed.selectedPage);
      const idx = items.findIndex((o) => o.id === ed.selectedId);
      if (idx < 0 || idx >= items.length - 1) return;
      pushHistory();
      const [item] = items.splice(idx, 1);
      items.splice(idx + 1, 0, item);
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspBack.addEventListener("click", () => {
      const items = getPageItems(ed.selectedPage);
      const idx = items.findIndex((o) => o.id === ed.selectedId);
      if (idx <= 0) return;
      pushHistory();
      const [item] = items.splice(idx, 1);
      items.splice(idx - 1, 0, item);
      renderOverlayForPage(ed.selectedPage);
    });

    el.inspDelete.addEventListener("click", () => {
      if (!ed.selectedId) return;
      pushHistory();
      ed.editsByPage[ed.selectedPage] = getPageItems(ed.selectedPage).filter((o) => o.id !== ed.selectedId);
      ed.selectedId = null;
      syncInspector();
      renderOverlayForPage(ed.selectedPage);
    });

    el.insertImgInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file || !ed.pdfDoc) return;
      const targetPage = ed.currentPage;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          pushHistory();
          const ratio = img.height / Math.max(1, img.width);
          const w = 180;
          const h = Math.round(w * ratio);
          const imgObj = { id: "obj_" + Date.now(), type: "image", x: 60, y: 60, w, h, img };
          getPageItems(targetPage).push(imgObj);
          ed.selectedPage = targetPage;
          ed.selectedId = imgObj.id;
          setActiveTool("select");
          syncInspector();
          renderOverlayForPage(targetPage);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    });

  const PDF_FREE_USED_KEY = "workflow_pdf_editor_free_used";
  const MAX_FREE_PDFS = 2;

  function getPdfFreeUsed() {
    try {
      const n = Number(localStorage.getItem(PDF_FREE_USED_KEY));
      return Number.isFinite(n) && n >= 0 ? Math.min(MAX_FREE_PDFS, Math.floor(n)) : 0;
    } catch {
      return 0;
    }
  }

  function setPdfFreeUsed(count) {
    try {
      localStorage.setItem(PDF_FREE_USED_KEY, String(Math.max(0, Math.floor(count))));
    } catch {
      // ignore storage quota errors
    }
  }

  function logFreePdfUsage(usedIndex) {
    try {
      const raw = localStorage.getItem("prepflow_wallet_tx_v1");
      const list = raw ? JSON.parse(raw) : [];
      list.unshift({
        id: "tx_" + Date.now(),
        type: "credit",
        label: `Interactive PDF Editor (Free #${usedIndex} of 2)`,
        amount: 0,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
      const trimmed = list.slice(0, 20);
      localStorage.setItem("prepflow_wallet_tx_v1", JSON.stringify(trimmed));
      localStorage.setItem("prepflow_activity_log", JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }

  function updatePdfUsageUI() {
    const used = getPdfFreeUsed();
    const remaining = Math.max(0, MAX_FREE_PDFS - used);
    const badge = document.getElementById("pdfFreeUsageBadge");
    const exportBtn = document.getElementById("edExportPdfBtn");
    if (badge) {
      if (remaining === 2) badge.textContent = "2 Free PDFs Remaining";
      else if (remaining === 1) badge.textContent = "1 Free PDF Remaining";
      else badge.textContent = "₹2 per PDF";
    }
    if (exportBtn && !exportBtn.disabled) {
      exportBtn.textContent =
        remaining > 0 ? "Download Edited PDF (Free) →" : "Download Edited PDF (₹2) →";
    }
  }

  // Export all pages (edited pages composited, untouched pages preserved cleanly)
    updatePdfUsageUI();

    el.exportBtn.addEventListener("click", async () => {
      if (!ed.pdfBytes || !window.PDFLib) return;

      const lowAlert = document.getElementById("pdfLowBalAlert");
      const lowMsg = document.getElementById("pdfLowBalMsg");
      if (lowAlert) lowAlert.style.display = "none";

      const freeUsed = getPdfFreeUsed();
      const isFreeExport = freeUsed < MAX_FREE_PDFS;

      if (!isFreeExport) {
        if (!window.HandwritingApiSlots || !window.HandwritingApiSlots.deductFlatFee) return;
        // // [API_SLOT: POST /api/wallet/deduct]
        const walletRes = await window.HandwritingApiSlots.deductFlatFee({
          amount: 2,
          label: "Interactive PDF Editor export",
        });
        if (window.AppShell) window.AppShell.refreshWallet();
        if (!walletRes || !walletRes.ok) {
          const errMsg =
            (walletRes && walletRes.error) ||
            "Insufficient wallet balance (₹2 required per PDF after 2 free uses).";
          if (lowMsg) lowMsg.textContent = errMsg;
          if (lowAlert) {
            lowAlert.classList.remove("hidden");
            lowAlert.style.display = "flex";
          }
          if (window.AppShell) window.AppShell.showToast(errMsg, "error");
          return;
        }
      }

      el.exportBtn.disabled = true;
      el.exportBtn.textContent = "Exporting...";

      try {
        const outPdf = await window.PDFLib.PDFDocument.load(ed.pdfBytes.slice(0));
        const pages = outPdf.getPages();

        for (let p = 1; p <= ed.totalPages; p++) {
          const items = ed.editsByPage[p];
          if (!items || items.length === 0) continue;

          const jsPage = await ed.pdfDoc.getPage(p);
          const exportScale = 2.0;
          const viewport = jsPage.getViewport({ scale: ed.baseScale * exportScale });

          const comp = document.createElement("canvas");
          comp.width = viewport.width;
          comp.height = viewport.height;
          const compCtx = comp.getContext("2d");

          await jsPage.render({ canvasContext: compCtx, viewport }).promise;
          items.forEach((obj) => drawObjectOnContext(compCtx, obj, exportScale));

          const embedded = await outPdf.embedPng(comp.toDataURL("image/png"));
          const targetPage = pages[p - 1];
          const { width, height } = targetPage.getSize();
          targetPage.drawImage(embedded, { x: 0, y: 0, width, height });
        }

        triggerDownload(await outPdf.save(), "edited-document.pdf");

        if (isFreeExport) {
          const nextUsed = freeUsed + 1;
          setPdfFreeUsed(nextUsed);
          logFreePdfUsage(nextUsed);
          const left = Math.max(0, MAX_FREE_PDFS - nextUsed);
          window.AppShell.showToast(
            `Downloaded edited PDF (Free! ${left} free ${left === 1 ? "PDF" : "PDFs"} remaining).`,
            "success"
          );
        } else {
          window.AppShell.showToast("Downloaded edited PDF (-₹2)!", "success");
        }
      } catch (err) {
        window.AppShell.showToast("Export failed: " + err.message, "error");
      } finally {
        el.exportBtn.disabled = false;
        updatePdfUsageUI();
      }
    });
  });
})();
