/**
 * social-video-editor.js
 * ---------------------------------------------------------------------------
 * 100% Client-Side Browser Social Video Editor (STRICT ZERO AI, Zero Server Storage).
 * Uses HTML5 <video>, <canvas>, Web Audio API, and MediaRecorder.
 * Wired cleanly to // [API_SLOT: POST /api/social/video-export]
 * and // [API_SLOT: POST /api/wallet/deduct].
 */

(function (global) {
  "use strict";

  const ASPECT_DIMS = {
    "9:16": { w: 540, h: 960, label: "9:16 · 540×960" },
    "4:5": { w: 640, h: 800, label: "4:5 · 640×800" },
    "1:1": { w: 720, h: 720, label: "1:1 · 720×720" },
    "16:9": { w: 960, h: 540, label: "16:9 · 960×540" },
  };

  const GRADE_PRESETS = {
    natural: { brightness: 100, contrast: 100, saturation: 100, vignette: 0, sepia: 0 },
    reelpop: { brightness: 104, contrast: 112, saturation: 138, vignette: 12, sepia: 0 },
    obsidian: { brightness: 94, contrast: 132, saturation: 90, vignette: 34, sepia: 0 },
    warm: { brightness: 102, contrast: 106, saturation: 116, vignette: 18, sepia: 22 },
    bw: { brightness: 102, contrast: 124, saturation: 0, vignette: 24, sepia: 0 },
  };

  const state = {
    aspectRatio: "9:16",
    bgFill: "blur",
    safeZone: true,
    zoom: 100,
    panX: 0,
    panY: 0,
    flipH: false,
    grade: "natural",
    brightness: 100,
    contrast: 100,
    saturation: 100,
    vignette: 0,
    sepia: 0,
    speed: 1,
    videoFade: 0,
    musicFade: 0.5,
    duration: 10,
    trimIn: 0,
    trimOut: 10,
    loopSegment: false,
    clipMuted: false,
    musicMuted: false,
    hasVideo: false,
    hasMusic: false,
    isPlaying: false,
    isExporting: false,
    segments: [{ id: "seg_1", start: 0, end: 10 }],
    activeSegmentId: "seg_1",
    overlays: [
      {
        id: "ov_1",
        text: "NEW DROP",
        x: 0.5,
        y: 0.18,
        font: "Space Grotesk",
        size: 34,
        color: "#ffffff",
        pill: true,
        bgColor: "#ff4713",
      },
    ],
    activeOverlayId: "ov_1",
    draggingOverlayId: null,
  };

  const el = {
    canvas: document.getElementById("socialCanvas"),
    video: document.getElementById("sourceVideo"),
    audio: document.getElementById("bgAudio"),
    videoInput: document.getElementById("videoFileInput"),
    audioInput: document.getElementById("audioFileInput"),
    videoLabel: document.getElementById("videoFileLabel"),
    audioLabel: document.getElementById("audioFileLabel"),
    loadDemoBtn: document.getElementById("loadDemoClipBtn"),
    loadJsonInput: document.getElementById("loadProjectJsonInput"),
    saveJsonBtn: document.getElementById("saveProjectJsonBtn"),
    aspectGroup: document.getElementById("aspectRatioGroup"),
    bgFillSelect: document.getElementById("bgFillSelect"),
    safeZoneToggle: document.getElementById("safeZoneToggle"),
    flipHorizBtn: document.getElementById("flipHorizBtn"),
    zoomSlider: document.getElementById("zoomSlider"),
    panXSlider: document.getElementById("panXSlider"),
    panYSlider: document.getElementById("panYSlider"),
    zoomVal: document.getElementById("zoomVal"),
    panXVal: document.getElementById("panXVal"),
    panYVal: document.getElementById("panYVal"),
    speedGroup: document.getElementById("speedGroup"),
    clipVol: document.getElementById("clipVolSlider"),
    musicVol: document.getElementById("musicVolSlider"),
    muteClipBtn: document.getElementById("muteClipBtn"),
    muteMusicBtn: document.getElementById("muteMusicBtn"),
    videoFadeSlider: document.getElementById("videoFadeSlider"),
    musicFadeSlider: document.getElementById("musicFadeSlider"),
    videoFadeVal: document.getElementById("videoFadeVal"),
    musicFadeVal: document.getElementById("musicFadeVal"),
    gradeGroup: document.getElementById("gradeGroup"),
    brightSlider: document.getElementById("brightSlider"),
    contrastSlider: document.getElementById("contrastSlider"),
    satSlider: document.getElementById("satSlider"),
    vigSlider: document.getElementById("vigSlider"),
    brightVal: document.getElementById("brightVal"),
    contrastVal: document.getElementById("contrastVal"),
    satVal: document.getElementById("satVal"),
    vigVal: document.getElementById("vigVal"),
    addOverlayBtn: document.getElementById("addOverlayBtn"),
    ovText: document.getElementById("overlayTextInput"),
    ovFont: document.getElementById("overlayFontSelect"),
    ovSize: document.getElementById("overlaySizeInput"),
    ovColor: document.getElementById("overlayColorInput"),
    ovPill: document.getElementById("overlayPillCheck"),
    ovBg: document.getElementById("overlayBgInput"),
    dupOverlayBtn: document.getElementById("dupOverlayBtn"),
    frontOverlayBtn: document.getElementById("frontOverlayBtn"),
    backOverlayBtn: document.getElementById("backOverlayBtn"),
    delOverlayBtn: document.getElementById("delOverlayBtn"),
    stickerGrid: document.getElementById("stickerQuickGrid"),
    overlayList: document.getElementById("overlayList"),
    stageBadge: document.getElementById("stageRatioBadge"),
    playBtn: document.getElementById("playPauseBtn"),
    stepBackBtn: document.getElementById("stepBackBtn"),
    stepFwdBtn: document.getElementById("stepFwdBtn"),
    loopToggle: document.getElementById("loopSegmentToggle"),
    timecode: document.getElementById("timecodeDisplay"),
    scrubber: document.getElementById("timelineScrubber"),
    trimInSlider: document.getElementById("trimInSlider"),
    trimOutSlider: document.getElementById("trimOutSlider"),
    trimInVal: document.getElementById("trimInVal"),
    trimOutVal: document.getElementById("trimOutVal"),
    setTrimInBtn: document.getElementById("setTrimInBtn"),
    setTrimOutBtn: document.getElementById("setTrimOutBtn"),
    splitBtn: document.getElementById("splitSegmentBtn"),
    segmentsStrip: document.getElementById("segmentsStrip"),
    capturePngBtn: document.getElementById("capturePngBtn"),
    exportWebmBtn: document.getElementById("exportWebmBtn"),
  };

  const ctx = el.canvas ? el.canvas.getContext("2d") : null;

  function formatTime(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(s / 60);
    const rem = (s % 60).toFixed(1).padStart(4, "0");
    return `${String(mins).padStart(2, "0")}:${rem}`;
  }

  function getActiveOverlay() {
    return state.overlays.find((o) => o.id === state.activeOverlayId) || null;
  }

  function syncOverlayInputs() {
    const ov = getActiveOverlay();
    if (!ov) return;
    if (el.ovText) el.ovText.value = ov.text;
    if (el.ovFont) el.ovFont.value = ov.font;
    if (el.ovSize) el.ovSize.value = ov.size;
    if (el.ovColor) el.ovColor.value = ov.color;
    if (el.ovPill) el.ovPill.checked = ov.pill;
    if (el.ovBg) el.ovBg.value = ov.bgColor;
  }

  function syncToneSliders() {
    if (el.brightSlider) el.brightSlider.value = String(state.brightness);
    if (el.contrastSlider) el.contrastSlider.value = String(state.contrast);
    if (el.satSlider) el.satSlider.value = String(state.saturation);
    if (el.vigSlider) el.vigSlider.value = String(state.vignette);
    if (el.brightVal) el.brightVal.textContent = `${state.brightness}%`;
    if (el.contrastVal) el.contrastVal.textContent = `${state.contrast}%`;
    if (el.satVal) el.satVal.textContent = `${state.saturation}%`;
    if (el.vigVal) el.vigVal.textContent = `${state.vignette}%`;
  }

  function syncTransformUI() {
    if (el.zoomSlider) el.zoomSlider.value = String(state.zoom);
    if (el.panXSlider) el.panXSlider.value = String(state.panX);
    if (el.panYSlider) el.panYSlider.value = String(state.panY);
    if (el.zoomVal) el.zoomVal.textContent = `${state.zoom}%`;
    if (el.panXVal) el.panXVal.textContent = `${state.panX}%`;
    if (el.panYVal) el.panYVal.textContent = `${state.panY}%`;
    if (el.flipHorizBtn) {
      el.flipHorizBtn.textContent = `Mirror: ${state.flipH ? "On" : "Off"}`;
      el.flipHorizBtn.classList.toggle("is-active", state.flipH);
    }
  }

  function applyAspectRatio(ratio) {
    if (!ASPECT_DIMS[ratio] || !el.canvas) return;
    state.aspectRatio = ratio;
    el.canvas.width = ASPECT_DIMS[ratio].w;
    el.canvas.height = ASPECT_DIMS[ratio].h;
    if (el.stageBadge) el.stageBadge.textContent = ASPECT_DIMS[ratio].label;
    if (el.aspectGroup) {
      el.aspectGroup.querySelectorAll(".mini-chip").forEach((c) => {
        c.classList.toggle("is-active", c.dataset.ratio === ratio);
      });
    }
  }

  function renderOverlayList() {
    if (!el.overlayList) return;
    el.overlayList.innerHTML = state.overlays
      .map(
        (ov, idx) => `
      <div class="overlay-row ${ov.id === state.activeOverlayId ? "is-active" : ""}" data-id="${ov.id}">
        <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${idx + 1}. ${ov.text || "(Empty)"}</span>
        <button type="button" class="segment-del" data-del-ov="${ov.id}" title="Remove overlay">&times;</button>
      </div>`
      )
      .join("");
  }

  function renderSegments() {
    if (!el.segmentsStrip) return;
    el.segmentsStrip.innerHTML = state.segments
      .map(
        (seg, i) => `
      <div class="segment-chip ${seg.id === state.activeSegmentId ? "is-active" : ""}" data-seg="${seg.id}">
        <span>Seg ${i + 1}: ${seg.start.toFixed(1)}s–${seg.end.toFixed(1)}s</span>
        ${state.segments.length > 1 ? `<button type="button" class="segment-del" data-del-seg="${seg.id}">&times;</button>` : ""}
      </div>`
      )
      .join("");
  }

  function drawRoundedRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function buildCanvasFilterString() {
    const parts = [
      `brightness(${state.brightness}%)`,
      `contrast(${state.contrast}%)`,
      `saturate(${state.saturation}%)`,
    ];
    if (state.sepia > 0) parts.push(`sepia(${state.sepia}%)`);
    return parts.join(" ");
  }

  function drawSafeZoneGuides(cw, ch) {
    if (!state.safeZone || state.isExporting) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 71, 19, 0.72)";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;

    if (state.aspectRatio === "9:16") {
      const topSafe = ch * 0.14;
      const botSafe = ch * 0.78;
      const rightRail = cw * 0.84;
      ctx.strokeRect(18, topSafe, rightRail - 18, botSafe - topSafe);
      ctx.fillStyle = "rgba(255, 71, 19, 0.85)";
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText("REELS / SHORTS SAFE ZONE", 24, topSafe - 8);
    } else {
      const pad = 28;
      ctx.strokeRect(pad, pad, cw - pad * 2, ch - pad * 2);
      ctx.fillStyle = "rgba(255, 71, 19, 0.85)";
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText("SAFE TITLE ZONE", pad + 6, pad + 16);
    }
    ctx.restore();
  }

  function renderFrame() {
    if (!ctx || !el.canvas) return;
    const cw = el.canvas.width;
    const ch = el.canvas.height;

    ctx.save();
    ctx.clearRect(0, 0, cw, ch);

    if (state.bgFill === "alabaster") {
      ctx.fillStyle = "#f7f6f2";
      ctx.fillRect(0, 0, cw, ch);
    } else if (state.bgFill === "vermilion") {
      ctx.fillStyle = "#ff4713";
      ctx.fillRect(0, 0, cw, ch);
    } else {
      ctx.fillStyle = "#0c0f14";
      ctx.fillRect(0, 0, cw, ch);
    }

    if (state.hasVideo && el.video.readyState >= 2) {
      const vw = el.video.videoWidth || cw;
      const vh = el.video.videoHeight || ch;

      if (state.bgFill === "blur") {
        const coverScale = Math.max(cw / vw, ch / vh);
        const bw = vw * coverScale;
        const bh = vh * coverScale;
        ctx.save();
        ctx.filter = "blur(22px) brightness(0.6)";
        ctx.drawImage(el.video, (cw - bw) / 2, (ch - bh) / 2, bw, bh);
        ctx.restore();
      }

      const fitScale = Math.min(cw / vw, ch / vh) * (state.zoom / 100);
      const dw = vw * fitScale;
      const dh = vh * fitScale;
      const offsetX = (state.panX / 100) * cw;
      const offsetY = (state.panY / 100) * ch;

      ctx.save();
      ctx.filter = buildCanvasFilterString();
      ctx.translate(cw / 2 + offsetX, ch / 2 + offsetY);
      if (state.flipH) ctx.scale(-1, 1);
      ctx.drawImage(el.video, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.fillStyle = "#161b24";
      ctx.fillRect(24, 24, cw - 48, ch - 48);
      ctx.fillStyle = "#94a3b8";
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.fillText("Upload a video or click Load Demo Clip", cw / 2, ch / 2 - 10);
      ctx.fillStyle = "#ff4713";
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText("STRICT ZERO AI · 100% BROWSER CANVAS", cw / 2, ch / 2 + 20);
    }

    // Vignette overlay
    if (state.vignette > 0) {
      const vigGrad = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.25, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
      vigGrad.addColorStop(0, "rgba(0,0,0,0)");
      vigGrad.addColorStop(1, `rgba(0,0,0,${(state.vignette / 100).toFixed(2)})`);
      ctx.fillStyle = vigGrad;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Video Fade In / Out
    if (state.hasVideo && state.videoFade > 0) {
      const cur = el.video.currentTime;
      const distIn = Math.max(0, cur - state.trimIn);
      const distOut = Math.max(0, state.trimOut - cur);
      let fadeAlpha = 0;
      if (distIn < state.videoFade) fadeAlpha = Math.max(fadeAlpha, 1 - distIn / state.videoFade);
      if (distOut < state.videoFade) fadeAlpha = Math.max(fadeAlpha, 1 - distOut / state.videoFade);
      if (fadeAlpha > 0) {
        ctx.fillStyle = `rgba(12, 15, 20, ${Math.min(1, fadeAlpha).toFixed(2)})`;
        ctx.fillRect(0, 0, cw, ch);
      }
    }

    // Overlays (drawn bottom-to-top)
    state.overlays.forEach((ov) => {
      if (!ov.text) return;
      ctx.save();
      ctx.font = `800 ${ov.size}px "${ov.font}", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const px = ov.x * cw;
      const py = ov.y * ch;
      const metrics = ctx.measureText(ov.text);
      const padX = 18;
      const padY = 10;
      const boxW = metrics.width + padX * 2;
      const boxH = ov.size + padY * 1.6;

      if (ov.pill) {
        ctx.fillStyle = ov.bgColor || "#ff4713";
        drawRoundedRect(ctx, px - boxW / 2, py - boxH / 2, boxW, boxH, 999);
        ctx.fill();
      }

      ctx.fillStyle = ov.color || "#ffffff";
      ctx.fillText(ov.text, px, py);

      if (ov.id === state.activeOverlayId && !state.isExporting) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - boxW / 2 - 4, py - boxH / 2 - 4, boxW + 8, boxH + 8);
      }
      ctx.restore();
    });

    drawSafeZoneGuides(cw, ch);
    ctx.restore();
  }

  function updateTimeUI() {
    const cur = state.hasVideo ? el.video.currentTime : 0;
    if (el.scrubber) el.scrubber.value = String(cur);
    if (el.timecode) el.timecode.textContent = `${formatTime(cur)} / ${formatTime(state.duration)}`;
  }

  function tick() {
    if (state.hasVideo && state.isPlaying) {
      const activeSeg = state.segments.find((s) => s.id === state.activeSegmentId);
      const loopStart = state.loopSegment && activeSeg ? activeSeg.start : state.trimIn;
      const loopEnd = state.loopSegment && activeSeg ? activeSeg.end : state.trimOut;

      if (el.video.currentTime >= loopEnd) {
        el.video.currentTime = loopStart;
        if (state.hasMusic && !state.loopSegment) el.audio.currentTime = 0;
      }

      // Live Music Fade In / Out preview
      if (state.hasMusic && !state.musicMuted && el.musicVol) {
        const baseVol = Number(el.musicVol.value) || 0.6;
        if (state.musicFade > 0) {
          const dIn = Math.max(0, el.video.currentTime - loopStart);
          const dOut = Math.max(0, loopEnd - el.video.currentTime);
          const fIn = Math.min(1, dIn / state.musicFade);
          const fOut = Math.min(1, dOut / state.musicFade);
          el.audio.volume = baseVol * Math.min(fIn, fOut);
        } else {
          el.audio.volume = baseVol;
        }
      }
    }
    renderFrame();
    updateTimeUI();
    requestAnimationFrame(tick);
  }

  function syncTrimRanges() {
    if (el.trimInSlider) {
      el.trimInSlider.max = String(state.duration);
      el.trimInSlider.value = String(state.trimIn);
    }
    if (el.trimOutSlider) {
      el.trimOutSlider.max = String(state.duration);
      el.trimOutSlider.value = String(state.trimOut);
    }
    if (el.scrubber) el.scrubber.max = String(state.duration);
    if (el.trimInVal) el.trimInVal.textContent = `${state.trimIn.toFixed(1)}s`;
    if (el.trimOutVal) el.trimOutVal.textContent = `${state.trimOut.toFixed(1)}s`;
  }

  function loadVideoUrl(url, labelText) {
    el.video.src = url;
    el.video.load();
    el.video.onloadedmetadata = () => {
      state.hasVideo = true;
      state.duration = Math.max(0.5, el.video.duration || 8);
      state.trimIn = 0;
      state.trimOut = state.duration;
      state.segments = [{ id: "seg_1", start: 0, end: state.duration }];
      state.activeSegmentId = "seg_1";
      el.video.playbackRate = state.speed;
      syncTrimRanges();
      renderSegments();
      updateTimeUI();
      renderFrame();
    };
    if (el.videoLabel && labelText) el.videoLabel.textContent = labelText;
  }

  function generateSyntheticDemoClip() {
    const tmpCanvas = document.createElement("canvas");
    tmpCanvas.width = 540;
    tmpCanvas.height = 960;
    const tctx = tmpCanvas.getContext("2d");
    const stream = tmpCanvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      loadVideoUrl(URL.createObjectURL(blob), "demo-social-reel.webm");
      if (global.PrepFlowUI) {
        global.PrepFlowUI.showToast("Loaded 5s synthetic demo clip!", "success");
      }
    };

    recorder.start();
    let frame = 0;
    const totalFrames = 150;
    const drawDemo = () => {
      const p = frame / totalFrames;
      const grad = tctx.createLinearGradient(0, 0, 540, 960);
      grad.addColorStop(0, "#0c0f14");
      grad.addColorStop(1, "#1e293b");
      tctx.fillStyle = grad;
      tctx.fillRect(0, 0, 540, 960);

      tctx.fillStyle = "rgba(255, 71, 19, 0.28)";
      tctx.beginPath();
      tctx.arc(270 + Math.sin(p * Math.PI * 2) * 90, 420 + Math.cos(p * Math.PI * 2) * 70, 140, 0, Math.PI * 2);
      tctx.fill();

      tctx.fillStyle = "#ffffff";
      tctx.font = '800 38px "Syne", sans-serif';
      tctx.textAlign = "center";
      tctx.fillText("WORKFLOW.", 270, 470);
      tctx.fillStyle = "#cbd5e1";
      tctx.font = '600 18px "JetBrains Mono", monospace';
      tctx.fillText(`DEMO REEL · ${(p * 5).toFixed(1)}s`, 270, 520);

      frame += 1;
      if (frame < totalFrames) {
        requestAnimationFrame(drawDemo);
      } else {
        recorder.stop();
      }
    };
    drawDemo();
  }

  function togglePlayback() {
    if (!state.hasVideo) {
      if (global.PrepFlowUI) global.PrepFlowUI.showToast("Upload a video or click Load Demo Clip first.", "info");
      return;
    }
    if (state.isPlaying) {
      el.video.pause();
      if (state.hasMusic) el.audio.pause();
      state.isPlaying = false;
      if (el.playBtn) el.playBtn.textContent = "Play";
    } else {
      if (el.video.currentTime < state.trimIn || el.video.currentTime >= state.trimOut) {
        el.video.currentTime = state.trimIn;
      }
      el.video.play();
      if (state.hasMusic) el.audio.play().catch(() => {});
      state.isPlaying = true;
      if (el.playBtn) el.playBtn.textContent = "Pause";
    }
  }

  async function exportVideoWebm() {
    if (!state.hasVideo || state.isExporting) {
      if (!state.hasVideo && global.PrepFlowUI) {
        global.PrepFlowUI.showToast("Load a video or demo clip before exporting.", "error");
      }
      return;
    }

    // // [API_SLOT: POST /api/social/video-export] (+ optional // [API_SLOT: POST /api/wallet/deduct])
    if (global.HandwritingApiSlots && global.HandwritingApiSlots.exportSocialVideoSlot) {
      const slotRes = await global.HandwritingApiSlots.exportSocialVideoSlot({
        aspectRatio: state.aspectRatio,
        format: "webm",
        durationSec: Math.max(0.5, state.trimOut - state.trimIn),
        paidTierPrice: 0,
      });
      if (!slotRes || !slotRes.ok) return;
    }

    state.isExporting = true;
    if (el.exportWebmBtn) {
      el.exportWebmBtn.disabled = true;
      el.exportWebmBtn.textContent = "Recording WebM...";
    }

    const canvasStream = el.canvas.captureStream(30);
    const tracks = [...canvasStream.getVideoTracks()];
    const durationSec = Math.max(0.5, (state.trimOut - state.trimIn) / state.speed);

    try {
      const audioCtx = new (global.AudioContext || global.webkitAudioContext)();
      const dest = audioCtx.createMediaStreamDestination();
      if (!state.clipMuted && el.video.captureStream) {
        const vStream = el.video.captureStream();
        if (vStream.getAudioTracks().length) {
          const vSrc = audioCtx.createMediaStreamSource(vStream);
          const vGain = audioCtx.createGain();
          vGain.gain.value = Number(el.clipVol.value);
          vSrc.connect(vGain).connect(dest);
        }
      }
      if (state.hasMusic && !state.musicMuted && el.audio.captureStream) {
        const aStream = el.audio.captureStream();
        if (aStream.getAudioTracks().length) {
          const aSrc = audioCtx.createMediaStreamSource(aStream);
          const aGain = audioCtx.createGain();
          const targetVol = Number(el.musicVol.value) || 0.6;
          const now = audioCtx.currentTime;
          const fade = Math.min(state.musicFade, durationSec / 2);
          if (fade > 0) {
            aGain.gain.setValueAtTime(0, now);
            aGain.gain.linearRampToValueAtTime(targetVol, now + fade);
            aGain.gain.setValueAtTime(targetVol, now + Math.max(fade, durationSec - fade));
            aGain.gain.linearRampToValueAtTime(0, now + durationSec);
          } else {
            aGain.gain.setValueAtTime(targetVol, now);
          }
          aSrc.connect(aGain).connect(dest);
        }
      }
      tracks.push(...dest.stream.getAudioTracks());
    } catch {
      // Video-only fallback
    }

    const combined = new MediaStream(tracks);
    const recorder = new MediaRecorder(combined, { mimeType: "video/webm" });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `workflow-social-${state.aspectRatio.replace(":", "x")}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      state.isExporting = false;
      state.isPlaying = false;
      el.video.pause();
      if (state.hasMusic) el.audio.pause();
      if (el.playBtn) el.playBtn.textContent = "Play";
      if (el.exportWebmBtn) {
        el.exportWebmBtn.disabled = false;
        el.exportWebmBtn.textContent = "Export Video (.webm)";
      }
      if (global.PrepFlowUI) {
        global.PrepFlowUI.showToast("Exported Social Video (.webm)!", "success");
      }
    };

    el.video.currentTime = state.trimIn;
    if (state.hasMusic) el.audio.currentTime = 0;
    state.isPlaying = true;
    recorder.start();
    await el.video.play();
    if (state.hasMusic) el.audio.play().catch(() => {});

    setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, durationSec * 1000);
  }

  function bindCanvasDragging() {
    if (!el.canvas) return;
    const toNorm = (e) => {
      const rect = el.canvas.getBoundingClientRect();
      return {
        nx: Math.min(0.95, Math.max(0.05, (e.clientX - rect.left) / rect.width)),
        ny: Math.min(0.95, Math.max(0.05, (e.clientY - rect.top) / rect.height)),
      };
    };

    el.canvas.addEventListener("pointerdown", (e) => {
      const { nx, ny } = toNorm(e);
      const hit = [...state.overlays].reverse().find((ov) => Math.abs(ov.x - nx) < 0.22 && Math.abs(ov.y - ny) < 0.08);
      if (hit) {
        state.activeOverlayId = hit.id;
        state.draggingOverlayId = hit.id;
        syncOverlayInputs();
        renderOverlayList();
      }
    });

    el.canvas.addEventListener("pointermove", (e) => {
      if (!state.draggingOverlayId) return;
      const ov = state.overlays.find((o) => o.id === state.draggingOverlayId);
      if (!ov) return;
      const { nx, ny } = toNorm(e);
      ov.x = nx;
      ov.y = ny;
      renderFrame();
    });

    window.addEventListener("pointerup", () => {
      state.draggingOverlayId = null;
    });
  }

  function init() {
    renderOverlayList();
    syncOverlayInputs();
    syncToneSliders();
    syncTransformUI();
    renderSegments();
    bindCanvasDragging();
    requestAnimationFrame(tick);

    // Hash mode shortcuts (#safe-zone, #presets)
    const hash = (window.location.hash || "").toLowerCase();
    if (hash === "#safe-zone") {
      applyAspectRatio("9:16");
      state.safeZone = true;
      if (el.safeZoneToggle) el.safeZoneToggle.checked = true;
      renderFrame();
    } else if (hash === "#presets") {
      const preset = GRADE_PRESETS.reelpop;
      state.grade = "reelpop";
      state.brightness = preset.brightness;
      state.contrast = preset.contrast;
      state.saturation = preset.saturation;
      state.vignette = preset.vignette;
      syncToneSliders();
      renderFrame();
    }

    if (el.videoInput) {
      el.videoInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        loadVideoUrl(URL.createObjectURL(file), file.name);
      });
    }

    if (el.audioInput) {
      el.audioInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        el.audio.src = URL.createObjectURL(file);
        el.audio.volume = Number(el.musicVol.value);
        state.hasMusic = true;
        if (el.audioLabel) el.audioLabel.textContent = file.name;
      });
    }

    if (el.loadDemoBtn) el.loadDemoBtn.addEventListener("click", generateSyntheticDemoClip);

    if (el.aspectGroup) {
      el.aspectGroup.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-ratio]");
        if (!btn) return;
        applyAspectRatio(btn.dataset.ratio);
        renderFrame();
      });
    }

    if (el.bgFillSelect) {
      el.bgFillSelect.addEventListener("change", () => {
        state.bgFill = el.bgFillSelect.value;
        renderFrame();
      });
    }

    if (el.safeZoneToggle) {
      el.safeZoneToggle.addEventListener("change", () => {
        state.safeZone = el.safeZoneToggle.checked;
        renderFrame();
      });
    }

    // Transform controls
    if (el.zoomSlider) {
      el.zoomSlider.addEventListener("input", () => {
        state.zoom = Number(el.zoomSlider.value) || 100;
        syncTransformUI();
        renderFrame();
      });
    }
    if (el.panXSlider) {
      el.panXSlider.addEventListener("input", () => {
        state.panX = Number(el.panXSlider.value) || 0;
        syncTransformUI();
        renderFrame();
      });
    }
    if (el.panYSlider) {
      el.panYSlider.addEventListener("input", () => {
        state.panY = Number(el.panYSlider.value) || 0;
        syncTransformUI();
        renderFrame();
      });
    }
    if (el.flipHorizBtn) {
      el.flipHorizBtn.addEventListener("click", () => {
        state.flipH = !state.flipH;
        syncTransformUI();
        renderFrame();
      });
    }

    // Speed, Fades & Audio
    if (el.speedGroup) {
      el.speedGroup.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-speed]");
        if (!btn) return;
        state.speed = Number(btn.dataset.speed) || 1;
        el.video.playbackRate = state.speed;
        el.speedGroup.querySelectorAll(".mini-chip").forEach((c) => c.classList.toggle("is-active", c === btn));
      });
    }

    if (el.clipVol) el.clipVol.addEventListener("input", () => (el.video.volume = Number(el.clipVol.value)));
    if (el.musicVol) el.musicVol.addEventListener("input", () => (el.audio.volume = Number(el.musicVol.value)));
    if (el.muteClipBtn) {
      el.muteClipBtn.addEventListener("click", () => {
        state.clipMuted = !state.clipMuted;
        el.video.muted = state.clipMuted;
        el.muteClipBtn.textContent = state.clipMuted ? "Unmute" : "Mute";
      });
    }
    if (el.muteMusicBtn) {
      el.muteMusicBtn.addEventListener("click", () => {
        state.musicMuted = !state.musicMuted;
        el.audio.muted = state.musicMuted;
        el.muteMusicBtn.textContent = state.musicMuted ? "Unmute" : "Mute";
      });
    }

    if (el.videoFadeSlider) {
      el.videoFadeSlider.addEventListener("input", () => {
        state.videoFade = Number(el.videoFadeSlider.value) || 0;
        if (el.videoFadeVal) el.videoFadeVal.textContent = `${state.videoFade.toFixed(1)}s`;
        renderFrame();
      });
    }
    if (el.musicFadeSlider) {
      el.musicFadeSlider.addEventListener("input", () => {
        state.musicFade = Number(el.musicFadeSlider.value) || 0;
        if (el.musicFadeVal) el.musicFadeVal.textContent = `${state.musicFade.toFixed(1)}s`;
      });
    }

    // Color Grades & Tone
    if (el.gradeGroup) {
      el.gradeGroup.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-grade]");
        if (!btn) return;
        const preset = GRADE_PRESETS[btn.dataset.grade];
        if (!preset) return;
        state.grade = btn.dataset.grade;
        state.brightness = preset.brightness;
        state.contrast = preset.contrast;
        state.saturation = preset.saturation;
        state.vignette = preset.vignette;
        state.sepia = preset.sepia;
        el.gradeGroup.querySelectorAll(".mini-chip").forEach((c) => c.classList.toggle("is-active", c === btn));
        syncToneSliders();
        renderFrame();
      });
    }

    const bindTone = (slider, key) => {
      if (!slider) return;
      slider.addEventListener("input", () => {
        state[key] = Number(slider.value);
        syncToneSliders();
        renderFrame();
      });
    };
    bindTone(el.brightSlider, "brightness");
    bindTone(el.contrastSlider, "contrast");
    bindTone(el.satSlider, "saturation");
    bindTone(el.vigSlider, "vignette");

    // Overlays & Layer Order
    const updateActiveOverlay = (fn) => {
      const ov = getActiveOverlay();
      if (!ov) return;
      fn(ov);
      renderOverlayList();
      renderFrame();
    };

    if (el.ovText) el.ovText.addEventListener("input", () => updateActiveOverlay((o) => (o.text = el.ovText.value)));
    if (el.ovFont) el.ovFont.addEventListener("change", () => updateActiveOverlay((o) => (o.font = el.ovFont.value)));
    if (el.ovSize) el.ovSize.addEventListener("input", () => updateActiveOverlay((o) => (o.size = Number(el.ovSize.value) || 28)));
    if (el.ovColor) el.ovColor.addEventListener("input", () => updateActiveOverlay((o) => (o.color = el.ovColor.value)));
    if (el.ovPill) el.ovPill.addEventListener("change", () => updateActiveOverlay((o) => (o.pill = el.ovPill.checked)));
    if (el.ovBg) el.ovBg.addEventListener("input", () => updateActiveOverlay((o) => (o.bgColor = el.ovBg.value)));

    if (el.addOverlayBtn) {
      el.addOverlayBtn.addEventListener("click", () => {
        const id = "ov_" + Date.now();
        state.overlays.push({
          id,
          text: "CAPTION TEXT",
          x: 0.5,
          y: 0.5,
          font: el.ovFont ? el.ovFont.value : "Space Grotesk",
          size: Number(el.ovSize ? el.ovSize.value : 32) || 32,
          color: "#ffffff",
          pill: true,
          bgColor: "#0c0f14",
        });
        state.activeOverlayId = id;
        syncOverlayInputs();
        renderOverlayList();
        renderFrame();
      });
    }

    if (el.dupOverlayBtn) {
      el.dupOverlayBtn.addEventListener("click", () => {
        const ov = getActiveOverlay();
        if (!ov) return;
        const copy = { ...ov, id: "ov_" + Date.now(), x: Math.min(0.9, ov.x + 0.04), y: Math.min(0.9, ov.y + 0.05) };
        state.overlays.push(copy);
        state.activeOverlayId = copy.id;
        syncOverlayInputs();
        renderOverlayList();
        renderFrame();
      });
    }

    if (el.frontOverlayBtn) {
      el.frontOverlayBtn.addEventListener("click", () => {
        const idx = state.overlays.findIndex((o) => o.id === state.activeOverlayId);
        if (idx >= 0 && idx < state.overlays.length - 1) {
          const [item] = state.overlays.splice(idx, 1);
          state.overlays.splice(idx + 1, 0, item);
          renderOverlayList();
          renderFrame();
        }
      });
    }

    if (el.backOverlayBtn) {
      el.backOverlayBtn.addEventListener("click", () => {
        const idx = state.overlays.findIndex((o) => o.id === state.activeOverlayId);
        if (idx > 0) {
          const [item] = state.overlays.splice(idx, 1);
          state.overlays.splice(idx - 1, 0, item);
          renderOverlayList();
          renderFrame();
        }
      });
    }

    if (el.delOverlayBtn) {
      el.delOverlayBtn.addEventListener("click", () => {
        if (!state.activeOverlayId) return;
        state.overlays = state.overlays.filter((o) => o.id !== state.activeOverlayId);
        state.activeOverlayId = state.overlays[0] ? state.overlays[0].id : null;
        syncOverlayInputs();
        renderOverlayList();
        renderFrame();
      });
    }

    if (el.stickerGrid) {
      el.stickerGrid.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-sticker]");
        if (!btn) return;
        const id = "ov_" + Date.now();
        state.overlays.push({
          id,
          text: btn.dataset.sticker,
          x: 0.5,
          y: 0.8,
          font: "Space Grotesk",
          size: 26,
          color: "#ffffff",
          pill: true,
          bgColor: "#ff4713",
        });
        state.activeOverlayId = id;
        syncOverlayInputs();
        renderOverlayList();
        renderFrame();
      });
    }

    if (el.overlayList) {
      el.overlayList.addEventListener("click", (e) => {
        const del = e.target.closest("[data-del-ov]");
        if (del) {
          state.overlays = state.overlays.filter((o) => o.id !== del.dataset.delOv);
          if (state.activeOverlayId === del.dataset.delOv) {
            state.activeOverlayId = state.overlays[0] ? state.overlays[0].id : null;
          }
          syncOverlayInputs();
          renderOverlayList();
          renderFrame();
          return;
        }
        const row = e.target.closest("[data-id]");
        if (row) {
          state.activeOverlayId = row.dataset.id;
          syncOverlayInputs();
          renderOverlayList();
          renderFrame();
        }
      });
    }

    // Timeline, Fine Scrub & Split
    if (el.playBtn) el.playBtn.addEventListener("click", togglePlayback);

    if (el.stepBackBtn) {
      el.stepBackBtn.addEventListener("click", () => {
        if (!state.hasVideo) return;
        el.video.currentTime = Math.max(0, el.video.currentTime - 0.1);
        renderFrame();
        updateTimeUI();
      });
    }
    if (el.stepFwdBtn) {
      el.stepFwdBtn.addEventListener("click", () => {
        if (!state.hasVideo) return;
        el.video.currentTime = Math.min(state.duration, el.video.currentTime + 0.1);
        renderFrame();
        updateTimeUI();
      });
    }
    if (el.loopToggle) {
      el.loopToggle.addEventListener("change", () => {
        state.loopSegment = el.loopToggle.checked;
      });
    }

    if (el.scrubber) {
      el.scrubber.addEventListener("input", () => {
        if (!state.hasVideo) return;
        el.video.currentTime = Number(el.scrubber.value) || 0;
        renderFrame();
        updateTimeUI();
      });
    }

    if (el.trimInSlider) {
      el.trimInSlider.addEventListener("input", () => {
        state.trimIn = Math.min(state.trimOut - 0.3, Number(el.trimInSlider.value) || 0);
        syncTrimRanges();
      });
    }
    if (el.trimOutSlider) {
      el.trimOutSlider.addEventListener("input", () => {
        state.trimOut = Math.max(state.trimIn + 0.3, Number(el.trimOutSlider.value) || state.duration);
        syncTrimRanges();
      });
    }
    if (el.setTrimInBtn) {
      el.setTrimInBtn.addEventListener("click", () => {
        if (!state.hasVideo) return;
        state.trimIn = Math.min(state.trimOut - 0.3, el.video.currentTime);
        syncTrimRanges();
      });
    }
    if (el.setTrimOutBtn) {
      el.setTrimOutBtn.addEventListener("click", () => {
        if (!state.hasVideo) return;
        state.trimOut = Math.max(state.trimIn + 0.3, el.video.currentTime);
        syncTrimRanges();
      });
    }

    if (el.splitBtn) {
      el.splitBtn.addEventListener("click", () => {
        if (!state.hasVideo) return;
        const t = el.video.currentTime;
        const target = state.segments.find((s) => t > s.start + 0.25 && t < s.end - 0.25);
        if (!target) return;
        const idx = state.segments.indexOf(target);
        const left = { id: target.id, start: target.start, end: t };
        const right = { id: "seg_" + Date.now(), start: t, end: target.end };
        state.segments.splice(idx, 1, left, right);
        state.activeSegmentId = right.id;
        renderSegments();
      });
    }

    if (el.segmentsStrip) {
      el.segmentsStrip.addEventListener("click", (e) => {
        const del = e.target.closest("[data-del-seg]");
        if (del && state.segments.length > 1) {
          state.segments = state.segments.filter((s) => s.id !== del.dataset.delSeg);
          state.activeSegmentId = state.segments[0].id;
          renderSegments();
          return;
        }
        const chip = e.target.closest("[data-seg]");
        if (chip && state.hasVideo) {
          const seg = state.segments.find((s) => s.id === chip.dataset.seg);
          if (seg) {
            state.activeSegmentId = seg.id;
            el.video.currentTime = seg.start;
            renderSegments();
            renderFrame();
            updateTimeUI();
          }
        }
      });
    }

    // Exports + Save / Load Project JSON
    if (el.capturePngBtn) {
      el.capturePngBtn.addEventListener("click", () => {
        state.isExporting = true;
        renderFrame();
        const dataUrl = el.canvas.toDataURL("image/png");
        state.isExporting = false;
        renderFrame();
        const a = document.createElement("a");
        a.href = dataUrl;
        a.download = `workflow-social-frame-${Date.now()}.png`;
        a.click();
      });
    }

    if (el.exportWebmBtn) el.exportWebmBtn.addEventListener("click", exportVideoWebm);

    if (el.saveJsonBtn) {
      el.saveJsonBtn.addEventListener("click", () => {
        const payload = {
          app: "WORKFLOW. Social Video Studio",
          aspectRatio: state.aspectRatio,
          bgFill: state.bgFill,
          safeZone: state.safeZone,
          zoom: state.zoom,
          panX: state.panX,
          panY: state.panY,
          flipH: state.flipH,
          grade: state.grade,
          brightness: state.brightness,
          contrast: state.contrast,
          saturation: state.saturation,
          vignette: state.vignette,
          sepia: state.sepia,
          speed: state.speed,
          videoFade: state.videoFade,
          musicFade: state.musicFade,
          trimIn: state.trimIn,
          trimOut: state.trimOut,
          segments: state.segments,
          overlays: state.overlays,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `workflow-social-project-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    if (el.loadJsonInput) {
      el.loadJsonInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          if (parsed.aspectRatio && ASPECT_DIMS[parsed.aspectRatio]) applyAspectRatio(parsed.aspectRatio);
          if (parsed.bgFill) {
            state.bgFill = parsed.bgFill;
            if (el.bgFillSelect) el.bgFillSelect.value = parsed.bgFill;
          }
          if (typeof parsed.safeZone === "boolean") {
            state.safeZone = parsed.safeZone;
            if (el.safeZoneToggle) el.safeZoneToggle.checked = parsed.safeZone;
          }
          state.zoom = Number(parsed.zoom) || 100;
          state.panX = Number(parsed.panX) || 0;
          state.panY = Number(parsed.panY) || 0;
          state.flipH = Boolean(parsed.flipH);
          state.brightness = Number(parsed.brightness) || 100;
          state.contrast = Number(parsed.contrast) || 100;
          state.saturation = Number(parsed.saturation) || 100;
          state.vignette = Number(parsed.vignette) || 0;
          state.sepia = Number(parsed.sepia) || 0;
          state.videoFade = Number(parsed.videoFade) || 0;
          state.musicFade = Number(parsed.musicFade) || 0;
          if (Array.isArray(parsed.overlays) && parsed.overlays.length) {
            state.overlays = parsed.overlays;
            state.activeOverlayId = parsed.overlays[0].id;
          }
          if (Array.isArray(parsed.segments) && parsed.segments.length) {
            state.segments = parsed.segments;
            state.activeSegmentId = parsed.segments[0].id;
          }
          syncTransformUI();
          syncToneSliders();
          syncOverlayInputs();
          renderOverlayList();
          renderSegments();
          renderFrame();
          if (global.PrepFlowUI) global.PrepFlowUI.showToast("Loaded project JSON!", "success");
        } catch {
          if (global.PrepFlowUI) global.PrepFlowUI.showToast("Invalid project JSON file.", "error");
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
