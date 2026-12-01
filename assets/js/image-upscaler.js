/**
 * image-upscaler.js
 * ---------------------------------------------------------------------------
 * Dedicated Image Upscaler (₹2 / image · STRICT ZERO AI · Zero Server Storage).
 * Pure mathematical browser <canvas> scaling, multi-radius unsharp edge mask,
 * clarity/contrast, and noise softening. Wired to // [API_SLOT: POST /api/wallet/deduct]
 * and // [API_SLOT: POST /api/social/image-upscale].
 */

(function (global) {
  "use strict";

  const state = {
    sourceImg: null,
    preset: "2x",
    sharpness: 45,
    clarity: 108,
    softness: 10,
    viewMode: "split", // "split" | "side" | "crop"
    splitPct: 50,
    edgeBoost: false,
    isUnlocked: false,
  };

  // Offscreen full-resolution canvases for exact export & fast preview
  const offscreenBefore = document.createElement("canvas");
  const offscreenAfter = document.createElement("canvas");

  const el = {
    lowBalAlert: document.getElementById("lowBalAlert"),
    lowBalMsg: document.getElementById("lowBalMsg"),
    fileInput: document.getElementById("imgFileInput"),
    fileLabel: document.getElementById("imgFileLabel"),
    loadSampleBtn: document.getElementById("loadSampleImgBtn"),
    presetGroup: document.getElementById("imgPresetGroup"),
    sharpSlider: document.getElementById("imgSharpSlider"),
    claritySlider: document.getElementById("imgClaritySlider"),
    softSlider: document.getElementById("imgSoftSlider"),
    sharpVal: document.getElementById("imgSharpVal"),
    clarityVal: document.getElementById("imgClarityVal"),
    softVal: document.getElementById("imgSoftVal"),
    dimBadge: document.getElementById("imgDimBadge"),
    unlockBadge: document.getElementById("unlockStatusBadge"),
    viewModeGroup: document.getElementById("viewModeGroup"),
    edgeBoostToggle: document.getElementById("edgeBoostToggle"),
    splitWrap: document.getElementById("splitCompareWrap"),
    splitCanvas: document.getElementById("splitCompareCanvas"),
    splitHandle: document.getElementById("splitHandle"),
    splitRange: document.getElementById("splitRangeSlider"),
    splitRightLabel: document.getElementById("splitRightLabel"),
    sideGrid: document.getElementById("sideCompareGrid"),
    beforeDims: document.getElementById("beforeDims"),
    afterDims: document.getElementById("afterDims"),
    beforeCanvas: document.getElementById("beforeImgCanvas"),
    afterCanvas: document.getElementById("afterImgCanvas"),
    exportPngBtn: document.getElementById("exportImgPngBtn"),
    exportJpgBtn: document.getElementById("exportImgJpgBtn"),
  };

  function showLowBalance(msg) {
    if (el.lowBalMsg) el.lowBalMsg.textContent = msg;
    if (el.lowBalAlert) el.lowBalAlert.classList.add("is-visible");
    if (global.PrepFlowUI) global.PrepFlowUI.showToast(msg, "error");
  }

  function hideLowBalance() {
    if (el.lowBalAlert) el.lowBalAlert.classList.remove("is-visible");
  }

  function computeTargetSize(srcW, srcH, preset) {
    if (preset === "3x") {
      return { w: Math.min(3840, srcW * 3), h: Math.min(3840, srcH * 3) };
    }
    if (preset === "4k") {
      const scale = 3840 / Math.max(srcW, srcH);
      return { w: Math.round(srcW * scale), h: Math.round(srcH * scale) };
    }
    return { w: Math.min(3840, srcW * 2), h: Math.min(3840, srcH * 2) };
  }

  /**
   * Multi-radius Unsharp Mask + Optional Edge Difference Boost (Zero AI).
   * Subtracts a blurred copy of the upscaled image to extract real multi-pixel
   * edges and adds them back scaled by Edge Sharpness.
   */
  function applyUnsharpMask(targetCanvas, amountPct, showEdgeBoost) {
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    const amount = (Number(amountPct) || 0) / 100;
    if (amount <= 0 && !showEdgeBoost) return;

    const ctx = targetCanvas.getContext("2d");
    const origData = ctx.getImageData(0, 0, w, h);
    const orig = origData.data;

    // Create blurred reference using fast Canvas filter
    const blurCanvas = document.createElement("canvas");
    blurCanvas.width = w;
    blurCanvas.height = h;
    const bCtx = blurCanvas.getContext("2d");
    bCtx.filter = "blur(1.8px)";
    bCtx.drawImage(targetCanvas, 0, 0);
    const blur = bCtx.getImageData(0, 0, w, h).data;

    const gain = amount * 1.9;
    if (showEdgeBoost) {
      for (let i = 0; i < orig.length; i += 4) {
        const dr = Math.abs(orig[i] - blur[i]);
        const dg = Math.abs(orig[i + 1] - blur[i + 1]);
        const db = Math.abs(orig[i + 2] - blur[i + 2]);
        const edge = Math.min(255, (dr + dg + db) * 2.2);
        orig[i] = Math.min(255, orig[i] * 0.25 + edge);
        orig[i + 1] = Math.min(255, orig[i + 1] * 0.25 + edge * 0.35);
        orig[i + 2] = Math.min(255, orig[i + 2] * 0.25 + edge * 0.15);
      }
    } else {
      for (let i = 0; i < orig.length; i += 4) {
        orig[i] = Math.min(255, Math.max(0, orig[i] + (orig[i] - blur[i]) * gain));
        orig[i + 1] = Math.min(255, Math.max(0, orig[i + 1] + (orig[i + 1] - blur[i + 1]) * gain));
        orig[i + 2] = Math.min(255, Math.max(0, orig[i + 2] + (orig[i + 2] - blur[i + 2]) * gain));
      }
    }
    ctx.putImageData(origData, 0, 0);
  }

  function rebuildOffscreenBuffers() {
    if (!state.sourceImg) return;
    const src = state.sourceImg;
    const { w, h } = computeTargetSize(src.width, src.height, state.preset);

    // Before buffer: pixelated nearest-neighbor upscale to target dims for honest pixel comparison
    offscreenBefore.width = w;
    offscreenBefore.height = h;
    const bCtx = offscreenBefore.getContext("2d");
    bCtx.imageSmoothingEnabled = false;
    bCtx.drawImage(src, 0, 0, w, h);

    // After buffer: high-quality bicubic scaling + softness + clarity + unsharp mask
    offscreenAfter.width = w;
    offscreenAfter.height = h;
    const aCtx = offscreenAfter.getContext("2d");
    aCtx.save();
    aCtx.imageSmoothingEnabled = true;
    aCtx.imageSmoothingQuality = "high";
    const blurPx = (state.softness / 100) * 0.85;
    aCtx.filter = `contrast(${state.clarity}%) saturate(108%) ${blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : ""}`;
    aCtx.drawImage(src, 0, 0, w, h);
    aCtx.restore();

    applyUnsharpMask(offscreenAfter, state.sharpness, state.edgeBoost);

    if (el.beforeDims) el.beforeDims.textContent = `${src.width}×${src.height}`;
    if (el.afterDims) el.afterDims.textContent = `${w}×${h}`;
    if (el.dimBadge) el.dimBadge.textContent = `Source: ${src.width}×${src.height} → Target: ${w}×${h}`;
    if (el.splitRightLabel) {
      el.splitRightLabel.textContent = state.edgeBoost ? "EDGE DIFFERENCE BOOST" : `AFTER (${w}×${h})`;
    }
  }

  function updateUnlockUI() {
    if (el.unlockBadge) {
      el.unlockBadge.textContent = state.isUnlocked
        ? "UNLOCKED · WATERMARK-FREE"
        : "PREVIEW · ₹2 TO UNLOCK";
      el.unlockBadge.className = state.isUnlocked ? "badge badge-vermilion" : "badge";
    }
    if (el.exportPngBtn) {
      el.exportPngBtn.textContent = state.isUnlocked
        ? "Download Unlocked PNG →"
        : "Unlock & Download PNG (₹2) →";
    }
    if (el.exportJpgBtn) {
      el.exportJpgBtn.textContent = state.isUnlocked
        ? "Download Unlocked JPG →"
        : "Unlock & Download JPG (₹2) →";
    }
  }

  function drawPreviewWatermark(ctx, w, h) {
    if (state.isUnlocked) return;
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-0.35);
    const fontSize = Math.max(16, Math.round(Math.min(w, h) * 0.055));
    ctx.font = `800 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const stepX = Math.max(240, fontSize * 12);
    const stepY = Math.max(95, fontSize * 4.2);
    for (let y = -h; y <= h; y += stepY) {
      for (let x = -w; x <= w; x += stepX) {
        ctx.fillStyle = "rgba(12, 15, 20, 0.35)";
        ctx.fillText("PREVIEW · UNLOCK FOR ₹2", x + 2, y + 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
        ctx.fillText("PREVIEW · UNLOCK FOR ₹2", x, y);
      }
    }
    ctx.restore();
  }

  function renderView() {
    updateUnlockUI();
    const isSplit = state.viewMode === "split";
    if (el.splitWrap) el.splitWrap.hidden = !isSplit;
    if (el.splitRange) el.splitRange.hidden = !isSplit;
    if (el.sideGrid) el.sideGrid.hidden = isSplit;

    if (!state.sourceImg) {
      if (el.splitCanvas) {
        el.splitCanvas.width = 840;
        el.splitCanvas.height = 480;
        const sCtx = el.splitCanvas.getContext("2d");
        sCtx.fillStyle = "#161b24";
        sCtx.fillRect(0, 0, 840, 480);
        sCtx.fillStyle = "#94a3b8";
        sCtx.font = '600 17px "Plus Jakarta Sans", sans-serif';
        sCtx.textAlign = "center";
        sCtx.fillText("Upload an image or click Load Sample Low-Res Image", 420, 230);
        sCtx.fillStyle = "#ff4713";
        sCtx.font = '700 12px "JetBrains Mono", monospace';
        sCtx.fillText("STRICT ZERO AI · ₹2 / IMAGE", 420, 260);
      }
      return;
    }

    const w = offscreenAfter.width;
    const h = offscreenAfter.height;

    if (isSplit && el.splitCanvas) {
      el.splitCanvas.width = w;
      el.splitCanvas.height = h;
      const sCtx = el.splitCanvas.getContext("2d");
      const splitX = Math.round((state.splitPct / 100) * w);

      sCtx.clearRect(0, 0, w, h);
      sCtx.drawImage(offscreenBefore, 0, 0, w, h);
      sCtx.save();
      sCtx.beginPath();
      sCtx.rect(splitX, 0, w - splitX, h);
      sCtx.clip();
      sCtx.drawImage(offscreenAfter, 0, 0, w, h);
      drawPreviewWatermark(sCtx, w, h);
      sCtx.restore();

      if (el.splitHandle) el.splitHandle.style.left = `${state.splitPct}%`;
    } else if (el.beforeCanvas && el.afterCanvas) {
      if (state.viewMode === "crop") {
        const cropW = Math.min(w, 360);
        const cropH = Math.min(h, 240);
        const sx = Math.max(0, Math.round((w - cropW) / 2));
        const sy = Math.max(0, Math.round((h - cropH) / 2));
        el.beforeCanvas.width = cropW;
        el.beforeCanvas.height = cropH;
        el.afterCanvas.width = cropW;
        el.afterCanvas.height = cropH;
        el.beforeCanvas.getContext("2d").drawImage(offscreenBefore, sx, sy, cropW, cropH, 0, 0, cropW, cropH);
        const aCtx = el.afterCanvas.getContext("2d");
        aCtx.drawImage(offscreenAfter, sx, sy, cropW, cropH, 0, 0, cropW, cropH);
        drawPreviewWatermark(aCtx, cropW, cropH);
      } else {
        el.beforeCanvas.width = w;
        el.beforeCanvas.height = h;
        el.afterCanvas.width = w;
        el.afterCanvas.height = h;
        el.beforeCanvas.getContext("2d").drawImage(offscreenBefore, 0, 0);
        const aCtx = el.afterCanvas.getContext("2d");
        aCtx.drawImage(offscreenAfter, 0, 0);
        drawPreviewWatermark(aCtx, w, h);
      }
    }
  }

  function refreshAll() {
    rebuildOffscreenBuffers();
    renderView();
  }

  function loadSampleImage() {
    const tmp = document.createElement("canvas");
    tmp.width = 420;
    tmp.height = 240;
    const tctx = tmp.getContext("2d");
    const grad = tctx.createLinearGradient(0, 0, 420, 240);
    grad.addColorStop(0, "#0c0f14");
    grad.addColorStop(1, "#334155");
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, 420, 240);
    tctx.fillStyle = "#ff4713";
    tctx.beginPath();
    tctx.arc(320, 90, 50, 0, Math.PI * 2);
    tctx.fill();
    tctx.fillStyle = "#ffffff";
    tctx.font = '800 28px "Syne", sans-serif';
    tctx.fillText("WORKFLOW.", 28, 122);
    tctx.fillStyle = "#cbd5e1";
    tctx.font = '600 13px "JetBrains Mono", monospace';
    tctx.fillText("420P SAMPLE -> UPSCALE", 28, 150);

    const img = new Image();
    img.onload = () => {
      state.sourceImg = img;
      state.isUnlocked = false;
      if (el.fileLabel) el.fileLabel.textContent = "sample-420px.png";
      refreshAll();
    };
    img.src = tmp.toDataURL("image/png");
  }

  async function handleExport(mimeType, ext) {
    if (!state.sourceImg) {
      if (global.PrepFlowUI) global.PrepFlowUI.showToast("Upload an image or load the sample first.", "info");
      return;
    }
    if (!global.HandwritingApiSlots || !global.HandwritingApiSlots.upscaleSocialImageSlot) return;

    // Ensure clean non-debug export even if Edge Boost preview is toggled on
    const prevBoost = state.edgeBoost;
    if (prevBoost) {
      state.edgeBoost = false;
      rebuildOffscreenBuffers();
    }

    const targetDims = `${offscreenAfter.width}×${offscreenAfter.height}`;

    if (!state.isUnlocked) {
      // // [API_SLOT: POST /api/wallet/deduct] + // [API_SLOT: POST /api/social/image-upscale]
      const res = await global.HandwritingApiSlots.upscaleSocialImageSlot({
        preset: state.preset.toUpperCase(),
        targetDims,
      });
      if (!res || !res.ok) {
        if (prevBoost) {
          state.edgeBoost = true;
          refreshAll();
        }
        showLowBalance((res && res.error) || "Insufficient balance (₹2 required).");
        return;
      }
      state.isUnlocked = true;
      hideLowBalance();
      if (global.PrepFlowUI) global.PrepFlowUI.syncWalletDisplay();
    }

    const a = document.createElement("a");
    a.href = offscreenAfter.toDataURL(mimeType, 0.95);
    a.download = `workflow-image-${state.preset}-${Date.now()}.${ext}`;
    a.click();

    if (prevBoost) {
      state.edgeBoost = true;
    }
    renderView();

    if (global.PrepFlowUI) {
      global.PrepFlowUI.showToast(
        `Downloaded clean ${ext.toUpperCase()} (${targetDims})!`,
        "success"
      );
    }
  }

  function init() {
    refreshAll();

    [el.splitWrap, el.splitCanvas, el.sideGrid, el.beforeCanvas, el.afterCanvas].forEach((node) => {
      if (!node) return;
      node.addEventListener("contextmenu", (e) => e.preventDefault());
      node.addEventListener("dragstart", (e) => e.preventDefault());
    });

    if (el.fileInput) {
      el.fileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const img = new Image();
        img.onload = () => {
          state.sourceImg = img;
          state.isUnlocked = false;
          if (el.fileLabel) el.fileLabel.textContent = file.name;
          refreshAll();
        };
        img.src = URL.createObjectURL(file);
      });
    }

    if (el.loadSampleBtn) el.loadSampleBtn.addEventListener("click", loadSampleImage);

    if (el.presetGroup) {
      el.presetGroup.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-preset]");
        if (!btn) return;
        state.preset = btn.dataset.preset;
        el.presetGroup.querySelectorAll(".res-pill").forEach((p) => p.classList.toggle("is-active", p === btn));
        refreshAll();
      });
    }

    if (el.viewModeGroup) {
      el.viewModeGroup.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-view]");
        if (!btn) return;
        state.viewMode = btn.dataset.view;
        el.viewModeGroup.querySelectorAll(".filter-pill").forEach((p) => p.classList.toggle("active", p === btn));
        renderView();
      });
    }

    if (el.edgeBoostToggle) {
      el.edgeBoostToggle.addEventListener("change", () => {
        state.edgeBoost = el.edgeBoostToggle.checked;
        refreshAll();
      });
    }

    if (el.splitRange) {
      el.splitRange.addEventListener("input", () => {
        state.splitPct = Number(el.splitRange.value) || 50;
        renderView();
      });
    }

    if (el.splitWrap) {
      let draggingSplit = false;
      const updateSplitFromPointer = (e) => {
        const rect = el.splitWrap.getBoundingClientRect();
        const pct = Math.min(95, Math.max(5, ((e.clientX - rect.left) / rect.width) * 100));
        state.splitPct = Math.round(pct);
        if (el.splitRange) el.splitRange.value = String(state.splitPct);
        renderView();
      };
      el.splitWrap.addEventListener("pointerdown", (e) => {
        draggingSplit = true;
        updateSplitFromPointer(e);
      });
      window.addEventListener("pointermove", (e) => {
        if (draggingSplit) updateSplitFromPointer(e);
      });
      window.addEventListener("pointerup", () => {
        draggingSplit = false;
      });
    }

    if (el.sharpSlider) {
      el.sharpSlider.addEventListener("input", () => {
        state.sharpness = Number(el.sharpSlider.value) || 0;
        if (el.sharpVal) el.sharpVal.textContent = `${state.sharpness}%`;
        refreshAll();
      });
    }
    if (el.claritySlider) {
      el.claritySlider.addEventListener("input", () => {
        state.clarity = Number(el.claritySlider.value) || 100;
        if (el.clarityVal) el.clarityVal.textContent = `${state.clarity}%`;
        refreshAll();
      });
    }
    if (el.softSlider) {
      el.softSlider.addEventListener("input", () => {
        state.softness = Number(el.softSlider.value) || 0;
        if (el.softVal) el.softVal.textContent = `${state.softness}%`;
        refreshAll();
      });
    }

    if (el.exportPngBtn) el.exportPngBtn.addEventListener("click", () => handleExport("image/png", "png"));
    if (el.exportJpgBtn) el.exportJpgBtn.addEventListener("click", () => handleExport("image/jpeg", "jpg"));
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
