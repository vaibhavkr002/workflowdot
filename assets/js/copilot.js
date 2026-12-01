/**
 * copilot.js
 * ---------------------------------------------------------------------------
 * Live Interview Co-Pilot (₹2/min) with Focus Overlay, MM:SS Countdown Timer,
 * 00:00 Auto-Pause + Top-Up Modal, and // [API_SLOT] integration.
 */

(function () {
  "use strict";

  const RATE_PER_MIN = 2;

  let remainingSeconds = 0;
  let elapsedSeconds = 0;
  let timerInterval = null;
  let isPaused = false;

  const el = {
    setupEstMinutes: document.getElementById("setupEstMinutes"),
    copilotRole: document.getElementById("copilotRole"),
    copilotCompany: document.getElementById("copilotCompany"),
    copilotContextSummary: document.getElementById("copilotContextSummary"),
    startCopilotBtn: document.getElementById("startCopilotBtn"),

    focusOverlay: document.getElementById("copilotFocusOverlay"),
    focusStatusBadge: document.getElementById("focusStatusBadge"),
    focusHeaderRole: document.getElementById("focusHeaderRole"),
    timerDisplay: document.getElementById("copilotTimerDisplay"),
    pauseCopilotBtn: document.getElementById("pauseCopilotBtn"),
    exitCopilotBtn: document.getElementById("exitCopilotBtn"),

    questionInput: document.getElementById("copilotQuestionInput"),
    askBtn: document.getElementById("askCopilotBtn"),
    ansBuyingTime: document.getElementById("ansBuyingTime"),
    ansHook: document.getElementById("ansHook"),
    ansBullets: document.getElementById("ansBullets"),

    topupModal: document.getElementById("copilotTopupModal"),
    closeTopupModalBtn: document.getElementById("closeTopupModalBtn"),
  };

  function formatMMSS(sec) {
    const safe = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(safe / 60)).padStart(2, "0");
    const s = String(safe % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  function computeAvailableSeconds() {
    const bal = window.HandwritingApiSlots.getWalletBalance();
    return Math.floor(bal / RATE_PER_MIN) * 60;
  }

  function updateSetupEstimate() {
    const secs = computeAvailableSeconds();
    el.setupEstMinutes.textContent = formatMMSS(secs);
  }

  function loadContext() {
    const ctx = window.AppShell.getResumeContext();
    el.copilotRole.value = ctx.targetRole || "Software Engineer";
    el.copilotContextSummary.textContent = `Role: ${ctx.targetRole || "N/A"} · Skills: ${ctx.skills || "N/A"}`;
  }

  function renderTimer() {
    el.timerDisplay.textContent = formatMMSS(remainingSeconds);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function triggerAutoPauseModal() {
    stopTimer();
    isPaused = true;
    remainingSeconds = 0;
    renderTimer();
    el.focusStatusBadge.textContent = "PAUSED · 00:00";
    el.pauseCopilotBtn.textContent = "Resume";
    el.topupModal.classList.remove("hidden");
    window.HandwritingApiSlots.syncCopilotSession({
      elapsedSeconds,
      ratePerMin: RATE_PER_MIN,
      status: "auto_paused_zero_balance",
    });
  }

  function startTimerLoop() {
    stopTimer();
    isPaused = false;
    el.focusStatusBadge.textContent = "LIVE · ₹2/MIN";
    el.pauseCopilotBtn.textContent = "Pause";

    timerInterval = setInterval(() => {
      if (isPaused) return;
      if (remainingSeconds <= 1) {
        triggerAutoPauseModal();
        return;
      }

      remainingSeconds -= 1;
      elapsedSeconds += 1;
      renderTimer();

      // Deduct ₹2 at every 60-second boundary
      if (elapsedSeconds % 60 === 0) {
        const res = window.HandwritingApiSlots.deductMinuteCharge({
          ratePerMin: RATE_PER_MIN,
          label: "Interview Co-Pilot (1 min)",
        });
        window.AppShell.refreshWallet();
        updateSetupEstimate();

        window.HandwritingApiSlots.syncCopilotSession({
          elapsedSeconds,
          ratePerMin: RATE_PER_MIN,
          status: res.ok ? "active" : "insufficient_balance",
        });

        if (!res.ok) {
          triggerAutoPauseModal();
        }
      }
    }, 1000);
  }

  function openFocusOverlay() {
    const secs = computeAvailableSeconds();
    if (secs < 60) {
      el.topupModal.classList.remove("hidden");
      return;
    }

    remainingSeconds = secs;
    elapsedSeconds = 0;
    const role = el.copilotRole.value.trim() || "Software Engineer";
    const comp = el.copilotCompany.value.trim();
    el.focusHeaderRole.textContent = comp ? `${role} @ ${comp}` : role;

    renderTimer();
    el.focusOverlay.classList.remove("hidden");
    startTimerLoop();
  }

  async function handleAsk(questionText) {
    const q = (questionText ?? el.questionInput.value).trim();
    if (!q) {
      window.AppShell.showToast("Enter an interviewer question first.", "error");
      return;
    }
    el.questionInput.value = q;
    el.askBtn.disabled = true;

    try {
      const res = await window.HandwritingApiSlots.askCopilot({
        question: q,
        role: el.copilotRole.value.trim(),
        company: el.copilotCompany.value.trim(),
        resumeContext: window.AppShell.getResumeContext(),
      });

      if (res.ok) {
        el.ansBuyingTime.textContent = res.buyingTime;
        el.ansHook.textContent = res.hook;
        el.ansBullets.innerHTML = res.bullets.map((b) => `<li>${b}</li>`).join("");
      }
    } finally {
      el.askBtn.disabled = false;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadContext();
    updateSetupEstimate();

    el.startCopilotBtn.addEventListener("click", openFocusOverlay);

    el.pauseCopilotBtn.addEventListener("click", () => {
      if (isPaused) {
        if (remainingSeconds <= 0) {
          el.topupModal.classList.remove("hidden");
          return;
        }
        startTimerLoop();
      } else {
        isPaused = true;
        el.focusStatusBadge.textContent = "PAUSED";
        el.pauseCopilotBtn.textContent = "Resume";
      }
    });

    el.exitCopilotBtn.addEventListener("click", () => {
      stopTimer();
      el.focusOverlay.classList.add("hidden");
      updateSetupEstimate();
    });

    el.askBtn.addEventListener("click", () => handleAsk());
    el.questionInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleAsk();
    });

    document.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => handleAsk(btn.dataset.q));
    });

    document.querySelectorAll(".quick-topup-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const amt = Number(btn.dataset.amt);
        const res = await window.HandwritingApiSlots.verifyPaymentTopUp({
          amount: amt,
          method: "Instant Modal Top-Up",
        });
        if (res.ok) {
          window.AppShell.refreshWallet();
          updateSetupEstimate();
          remainingSeconds = computeAvailableSeconds();
          renderTimer();
          el.topupModal.classList.add("hidden");
          window.AppShell.showToast(`Added ₹${amt}. Session ready to resume!`, "success");
          if (!el.focusOverlay.classList.contains("hidden")) {
            startTimerLoop();
          }
        }
      });
    });

    el.closeTopupModalBtn.addEventListener("click", () => {
      el.topupModal.classList.add("hidden");
    });
  });
})();
