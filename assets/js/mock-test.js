/**
 * mock-test.js
 * ---------------------------------------------------------------------------
 * Practice Mock Interviewer (₹1/min) using saved localStorage Resume/JD
 * context and // [API_SLOT: POST /api/mock/turn].
 */

(function () {
  "use strict";

  const RATE_PER_MIN = 1;
  let timerId = null;
  let remainingSec = 0;
  let elapsedSec = 0;
  let turnNumber = 0;

  const el = {
    contextLine: document.getElementById("mockContextLine"),
    timerDisplay: document.getElementById("mockTimerDisplay"),
    startBtn: document.getElementById("startMockBtn"),
    stopBtn: document.getElementById("stopMockBtn"),
    chatLog: document.getElementById("mockChatLog"),
    answerInput: document.getElementById("mockAnswerInput"),
    submitBtn: document.getElementById("submitMockAnswerBtn"),
  };

  function formatMMSS(sec) {
    const safe = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
  }

  function appendMsg(role, html) {
    const div = document.createElement("div");
    div.className = `msg-bubble ${role === "user" ? "msg-user" : "msg-ai"}`;
    div.innerHTML = html;
    el.chatLog.appendChild(div);
    el.chatLog.scrollTop = el.chatLog.scrollHeight;
  }

  function stopSession(reason) {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
    el.answerInput.disabled = true;
    el.submitBtn.disabled = true;
    el.startBtn.classList.remove("hidden");
    el.stopBtn.classList.add("hidden");
    if (reason) window.AppShell.showToast(reason, "info");
  }

  function startSession() {
    const bal = window.HandwritingApiSlots.getWalletBalance();
    if (bal < RATE_PER_MIN) {
      window.AppShell.showToast("Insufficient balance (₹1/min required). Top up in Wallet.", "error");
      return;
    }

    remainingSec = bal * 60;
    elapsedSec = 0;
    turnNumber = 0;
    el.timerDisplay.textContent = formatMMSS(remainingSec);

    el.answerInput.disabled = false;
    el.submitBtn.disabled = false;
    el.startBtn.classList.add("hidden");
    el.stopBtn.classList.remove("hidden");

    const ctx = window.AppShell.getResumeContext();
    el.chatLog.innerHTML = "";
    appendMsg(
      "ai",
      `<strong>AI Interviewer:</strong> Welcome! We're interviewing for <strong>${ctx.targetRole || "Software Engineer"}</strong>. Tell me about a high-impact project from your resume and your specific technical contributions.`
    );

    timerId = setInterval(() => {
      if (remainingSec <= 1) {
        remainingSec = 0;
        el.timerDisplay.textContent = "00:00";
        stopSession("Mock session paused at 00:00 (balance exhausted).");
        return;
      }
      remainingSec -= 1;
      elapsedSec += 1;
      el.timerDisplay.textContent = formatMMSS(remainingSec);

      if (elapsedSec % 60 === 0) {
        const res = window.HandwritingApiSlots.deductMinuteCharge({
          ratePerMin: RATE_PER_MIN,
          label: "Mock Interview (1 min)",
        });
        window.AppShell.refreshWallet();
        if (!res.ok) stopSession("Balance exhausted. Please top up.");
      }
    }, 1000);
  }

  async function submitAnswer() {
    const text = el.answerInput.value.trim();
    if (!text) return;

    appendMsg("user", `<strong>You:</strong> ${text}`);
    el.answerInput.value = "";
    el.submitBtn.disabled = true;

    try {
      const res = await window.HandwritingApiSlots.mockInterviewTurn({
        userAnswer: text,
        turnNumber,
        resumeContext: window.AppShell.getResumeContext(),
      });
      turnNumber += 1;
      if (res.ok) {
        appendMsg(
          "ai",
          `<div><span class="badge badge-emerald">Score: ${res.score}/10</span></div>
           <div style="margin-top:6px;color:#cbd5e1;"><strong>Feedback:</strong> ${res.feedback}</div>
           <div style="margin-top:8px;"><strong>Next Question:</strong> ${res.nextQuestion}</div>`
        );
      }
    } finally {
      el.submitBtn.disabled = false;
      el.answerInput.focus();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const ctx = window.AppShell.getResumeContext();
    el.contextLine.textContent = `Context: ${ctx.targetRole || "Software Engineer"} · Skills: ${ctx.skills || "General"}`;
    el.timerDisplay.textContent = formatMMSS(window.HandwritingApiSlots.getWalletBalance() * 60);

    el.startBtn.addEventListener("click", startSession);
    el.stopBtn.addEventListener("click", () => stopSession("Mock session ended."));
    el.submitBtn.addEventListener("click", submitAnswer);
  });
})();
