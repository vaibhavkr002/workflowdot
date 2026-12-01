/**
 * video-upscaler.js
 * ---------------------------------------------------------------------------
 * Dedicated Video Upscaler (₹15 · Max 5 Min / 300s · 420p to 4K · STRICT ZERO AI).
 * Pure browser <canvas> + Web Audio/MediaRecorder scaling with Edge Sharpness,
 * Clarity/Contrast, and Softening. Wired to // [API_SLOT: POST /api/wallet/deduct]
 * and // [API_SLOT: POST /api/social/video-upscale].
 */

(function (global) {
  "use strict";

  const MAX_VIDEO_SECONDS = 300; // Strict 5-minute limit

  const state = {
    hasVideo: false,
    duration: 0,
    targetHeight: 1080,
    targetLabel: "1080p",
    sharpness: 40,
    clarity: 108,
    softness: 12,
    isExporting: false,
  };

  const el = {
    lowBalAlert: document.getElementById("lowBalAlert"),
    lowBalMsg: document.getElementById("lowBalMsg"),
    fileInput: document.getElementById("vidFileInput"),
    fileLabel: document.getElementById("vidFileLabel"),
    loadSampleBtn: document.getElementById("loadSampleVidBtn"),
    capError: document.getElementById("vidCapError"),
    resGroup: document.getElementById("vidResGroup"),
    sharpSlider: document.getElementById("vidSharpSlider"),
    claritySlider: document.getElementById("vidClaritySlider"),
    softSlider: document.getElementById("vidSoftSlider"),
    sharpVal: document.getElementById("vidSharpVal"),
    clarityVal: document.getElementById("vidClarityVal"),
    softVal: document.getElementById("vidSoftVal"),
    dimBadge: document.getElementById("vidDimBadge"),
    canvas: document.getElementById("vidUpscaleCanvas"),
    video: document.getElementById("vidSourceEl"),
    progressWrap: document.getElementById("vidProgressWrap"),
    progressLabel: document.getElementById("vidProgressLabel"),
    progressFill: document.getElementById("vidProgressFill"),
    exportBtn: document.getElementById("exportVidBtn"),
  };

  function showLowBalance(msg) {
    if (el.lowBalMsg) el.lowBalMsg.textContent = msg;
    if (el.lowBalAlert) el.lowBalAlert.classList.add("is-visible");
    if (global.PrepFlowUI) global.PrepFlowUI.showToast(msg, "error");
  }

  function hideLowBalance() {
    if (el.lowBalAlert) el.lowBalAlert.classList.remove("is-visible");
  }

  function computeTargetDims(srcW, srcH, targetHeight) {
    const aspect = srcW / Math.max(1, srcH);
    if (srcW >= srcH) {
      return { w: Math.round(targetHeight * aspect), h: targetHeight };
    }
    return { w: targetHeight, h: Math.round(targetHeight / Math.max(0.1, aspect)) };
  }

  function applyEdgeSharpening(ctx, w, h, amountPct) {
    const strength = (Number(amountPct) || 0) / 100;
    if (strength <= 0) return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const src = imgData.data;
    const out = new Uint8ClampedArray(src.length);
    const k = strength * 0.65;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
          out[idx] = src[idx];
          out[idx + 1] = src[idx + 1];
          out[idx + 2] = src[idx + 2];
          out[idx + 3] = src[idx + 3];
          continue;
        }
        const up = ((y - 1) * w + x) * 4;
        const dn = ((y + 1) * w + x) * 4;
        const lt = (y * w + (x - 1)) * 4;
        const rt = (y * w + (x + 1)) * 4;

        for (let c = 0; c < 3; c++) {
          const lap = 4 * src[idx + c] - src[up + c] - src[dn + c] - src[lt + c] - src[rt + c];
          out[idx + c] = Math.min(255, Math.max(0, src[idx + c] + lap * k));
        }
        out[idx + 3] = src[idx + 3];
      }
    }
    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
  }

  function renderFrame() {
    if (!el.canvas) return;
    const ctx = el.canvas.getContext("2d");

    if (!state.hasVideo || el.video.readyState < 2) {
      el.canvas.width = 960;
      el.canvas.height = 540;
      ctx.fillStyle = "#161b24";
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = "#94a3b8";
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Upload a video (Max 5 Min) or click Load Sample 420p Clip", 480, 260);
      ctx.fillStyle = "#ff4713";
      ctx.font = '700 12.5px "JetBrains Mono", monospace';
      ctx.fillText("420P → 4K · STRICT ZERO AI · ₹15 / VIDEO", 480, 290);
      return;
    }

    const vw = el.video.videoWidth || 640;
    const vh = el.video.videoHeight || 360;
    const { w, h } = computeTargetDims(vw, vh, state.targetHeight);
    if (el.canvas.width !== w || el.canvas.height !== h) {
      el.canvas.width = w;
      el.canvas.height = h;
    }

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const blurPx = (state.softness / 100) * 0.9;
    ctx.filter = `contrast(${state.clarity}%) saturate(106%) ${blurPx > 0 ? `blur(${blurPx.toFixed(2)}px)` : ""}`;
    ctx.drawImage(el.video, 0, 0, w, h);
    ctx.restore();

    if (state.sharpness > 0 && w * h <= 2200000) {
      applyEdgeSharpening(ctx, w, h, state.sharpness);
    }

    if (el.dimBadge) {
      el.dimBadge.textContent = `Source: ${vw}×${vh} (${state.duration.toFixed(1)}s) → Target: ${w}×${h}`;
    }
  }

  function loadVideoUrl(url, labelText) {
    if (el.capError) el.capError.style.display = "none";
    el.video.src = url;
    el.video.load();
    el.video.onloadedmetadata = () => {
      const dur = Number(el.video.duration) || 0;
      if (dur > MAX_VIDEO_SECONDS) {
        state.hasVideo = false;
        if (el.capError) el.capError.style.display = "block";
        if (global.PrepFlowUI) {
          global.PrepFlowUI.showToast("Video exceeds the strict 5-minute (300s) maximum duration limit.", "error");
        }
        renderFrame();
        return;
      }
      state.hasVideo = true;
      state.duration = dur;
      el.video.currentTime = Math.min(0.2, dur / 2);
      el.video.onseeked = () => {
        if (!state.isExporting) renderFrame();
      };
      if (el.fileLabel && labelText) el.fileLabel.textContent = labelText;
    };
  }

  function loadSample420pClip() {
    const c = document.createElement("canvas");
    c.width = 746;
    c.height = 420;
    const tctx = c.getContext("2d");
    const stream = c.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks = [];
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      loadVideoUrl(URL.createObjectURL(blob), "sample-420p-clip.webm");
      if (global.PrepFlowUI) global.PrepFlowUI.showToast("Loaded 3s 420p sample clip!", "success");
    };
    rec.start();
    let f = 0;
    const draw = () => {
      const p = f / 90;
      tctx.fillStyle = "#0c0f14";
      tctx.fillRect(0, 0, 746, 420);
      tctx.fillStyle = "#ff4713";
      tctx.beginPath();
      tctx.arc(140 + p * 460, 210, 64, 0, Math.PI * 2);
      tctx.fill();
      tctx.fillStyle = "#ffffff";
      tctx.font = '800 32px "Syne", sans-serif';
      tctx.fillText("WORKFLOW 420P", 220, 220);
      f += 1;
      if (f < 90) requestAnimationFrame(draw);
      else rec.stop();
    };
    draw();
  }

  async function handleExport() {
    if (!state.hasVideo || state.isExporting) {
      if (!state.hasVideo && global.PrepFlowUI) {
        global.PrepFlowUI.showToast("Upload a video (<= 5 min) or load the sample clip first.", "info");
      }
      return;
    }
    if (state.duration > MAX_VIDEO_SECONDS) {
      if (el.capError) el.capError.style.display = "block";
      return;
    }
    if (!global.HandwritingApiSlots || !global.HandwritingApiSlots.upscaleSocialVideoSlot) return;

    // // [API_SLOT: POST /api/wallet/deduct] + // [API_SLOT: POST /api/social/video-upscale]
    const slotRes = await global.HandwritingApiSlots.upscaleSocialVideoSlot({
      targetResolution: state.targetLabel,
      durationSec: state.duration,
    });
    if (!slotRes || !slotRes.ok) {
      showLowBalance((slotRes && slotRes.error) || "Insufficient balance (₹15 required).");
      return;
    }
    hideLowBalance();
    if (global.PrepFlowUI) global.PrepFlowUI.syncWalletDisplay();

    state.isExporting = true;
    if (el.exportBtn) {
      el.exportBtn.disabled = true;
      el.exportBtn.textContent = `Upscaling to ${state.targetLabel}...`;
    }
    if (el.progressWrap) el.progressWrap.classList.add("is-visible");

    renderFrame();
    const canvasStream = el.canvas.captureStream(30);
    const tracks = [...canvasStream.getVideoTracks()];

    try {
      if (el.video.captureStream) {
        const vStream = el.video.captureStream();
        tracks.push(...vStream.getAudioTracks());
      }
    } catch {
      // Video-only fallback
    }

    const combined = new MediaStream(tracks);
    const rec = new MediaRecorder(combined, { mimeType: "video/webm" });
    const chunks = [];
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);

    let active = true;
    const loop = () => {
      if (!active) return;
      renderFrame();
      const pct = Math.min(100, Math.round((el.video.currentTime / Math.max(0.1, state.duration)) * 100));
      if (el.progressLabel) el.progressLabel.textContent = `${pct}%`;
      if (el.progressFill) el.progressFill.style.width = `${pct}%`;
      requestAnimationFrame(loop);
    };

    rec.onstop = () => {
      active = false;
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `workflow-video-${state.targetLabel}-${Date.now()}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      state.isExporting = false;
      if (el.progressWrap) el.progressWrap.classList.remove("is-visible");
      if (el.progressFill) el.progressFill.style.width = "0%";
      if (el.exportBtn) {
        el.exportBtn.disabled = false;
        el.exportBtn.textContent = "Export Upscaled Video (.webm · ₹15) →";
      }
      if (global.PrepFlowUI) {
        global.PrepFlowUI.showToast(`Exported ${state.targetLabel} upscaled video (-₹15)!`, "success");
      }
    };

    el.video.currentTime = 0;
    rec.start();
    requestAnimationFrame(loop);
    await el.video.play();

    el.video.onended = () => {
      if (rec.state === "recording") rec.stop();
    };
  }

  function init() {
    renderFrame();

    if (el.fileInput) {
      el.fileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        loadVideoUrl(URL.createObjectURL(file), file.name);
      });
    }

    if (el.loadSampleBtn) el.loadSampleBtn.addEventListener("click", loadSample420pClip);

    if (el.resGroup) {
      el.resGroup.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-height]");
        if (!btn) return;
        state.targetHeight = Number(btn.dataset.height) || 1080;
        state.targetLabel = btn.dataset.label || `${state.targetHeight}p`;
        el.resGroup.querySelectorAll(".res-pill").forEach((p) => p.classList.toggle("is-active", p === btn));
        renderFrame();
      });
    }

    if (el.sharpSlider) {
      el.sharpSlider.addEventListener("input", () => {
        state.sharpness = Number(el.sharpSlider.value) || 0;
        if (el.sharpVal) el.sharpVal.textContent = `${state.sharpness}%`;
        renderFrame();
      });
    }
    if (el.claritySlider) {
      el.claritySlider.addEventListener("input", () => {
        state.clarity = Number(el.claritySlider.value) || 100;
        if (el.clarityVal) el.clarityVal.textContent = `${state.clarity}%`;
        renderFrame();
      });
    }
    if (el.softSlider) {
      el.softSlider.addEventListener("input", () => {
        state.softness = Number(el.softSlider.value) || 0;
        if (el.softVal) el.softVal.textContent = `${state.softness}%`;
        renderFrame();
      });
    }

    if (el.exportBtn) el.exportBtn.addEventListener("click", handleExport);
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
