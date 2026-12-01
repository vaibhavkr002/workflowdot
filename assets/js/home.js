/**
 * home.js
 * ---------------------------------------------------------------------------
 * Interactive Handwriting Slab Preview, URL Slab Handoff, Wallet Strip Sync
 * & Card Filter on index.html
 */

(function () {
  "use strict";

  function seededJitter(seed) {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function renderOrganicNotebookLines() {
    const lines = document.querySelectorAll(".hw-ink-line[data-hw-text]");
    lines.forEach((lineEl, lineIdx) => {
      const raw = lineEl.getAttribute("data-hw-text") || "";
      const words = raw.split(" ");
      lineEl.innerHTML = words
        .map((word, wIdx) => {
          const charsHtml = Array.from(word)
            .map((ch, cIdx) => {
              const seed = (lineIdx + 1) * 313 + (wIdx + 1) * 47 + (cIdx + 1) * 19;
              const dy = ((seededJitter(seed) - 0.5) * 2.4).toFixed(2); // ±1.2px
              const rot = ((seededJitter(seed + 5) - 0.5) * 2.6).toFixed(2); // ±1.3deg
              const mr = ((seededJitter(seed + 9) - 0.35) * 0.9).toFixed(2);
              const opacity = (0.86 + seededJitter(seed + 13) * 0.14).toFixed(2);
              const esc = ch === "&" ? "&amp;" : ch === "<" ? "&lt;" : ch === ">" ? "&gt;" : ch;
              return `<span class="hw-char" style="transform:translateY(${dy}px) rotate(${rot}deg);margin-right:${mr}px;opacity:${opacity};">${esc}</span>`;
            })
            .join("");
          return `<span class="hw-word">${charsHtml}</span>`;
        })
        .join(" ");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderOrganicNotebookLines();
    const balance = window.HandwritingApiSlots
      ? window.HandwritingApiSlots.getWalletBalance()
      : 50;

    const heroWallet = document.getElementById("heroWalletVal");
    if (heroWallet) heroWallet.textContent = `₹${balance}`;

    const stripWallet = document.getElementById("homeStripBalance");
    if (stripWallet) stripWallet.textContent = `₹${balance}`;

    const miniSlabs = document.querySelectorAll(".slab-mini-pill");
    const pageStamp = document.getElementById("heroPageStamp");
    const maxPagesTxt = document.getElementById("heroMaxPagesTxt");
    const createNotesBtn = document.getElementById("heroCreateNotesBtn");

    miniSlabs.forEach((pill) => {
      pill.addEventListener("click", () => {
        miniSlabs.forEach((p) => p.classList.remove("active"));
        pill.classList.add("active");

        const pages = pill.dataset.pages;
        const paddedPages = String(pages).padStart(2, "0");

        if (pageStamp) pageStamp.textContent = `Page 01 / ${paddedPages}`;
        if (maxPagesTxt) maxPagesTxt.textContent = `${pages} pages`;
        if (createNotesBtn) createNotesBtn.href = `handwriting-studio.html?slab=${pages}`;
      });
    });

    const overviewCards = document.querySelectorAll("#slabOverviewGrid .slab-overview-card");
    overviewCards.forEach((card) => {
      card.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        overviewCards.forEach((c) => {
          const isMatch = c === card;
          c.classList.toggle("is-selected", isMatch);
          const btn = c.querySelector("a.btn");
          if (btn) {
            btn.classList.toggle("btn-primary", isMatch);
            btn.classList.toggle("btn-outline", !isMatch);
          }
        });
      });
    });

    // Category pill filter for Study & Utility Drops cards
    const filterPills = document.querySelectorAll("#studioFilterStrip .filter-pill");
    const cards = document.querySelectorAll("#portraitGrid .portrait-card");

    filterPills.forEach((btn) => {
      btn.addEventListener("click", () => {
        filterPills.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = btn.dataset.filter;
        cards.forEach((card) => {
          const match = target === "all" || card.dataset.cat === target;
          card.style.display = match ? "flex" : "none";
        });
      });
    });

    // New User Trial Bonus Modal (₹15 Starter Credit)
    const openTrialBtn = document.getElementById("openTrialModalBtn");
    const trialModal = document.getElementById("trialBonusModal");
    const closeTrialBtn = document.getElementById("closeTrialModalBtn");
    const confirmTrialBtn = document.getElementById("confirmTrialClaimBtn");
    const trialInput = document.getElementById("trialContactInput");

    if (openTrialBtn && window.HandwritingApiSlots?.isTrialClaimed()) {
      openTrialBtn.textContent = "Trial Claimed (₹15 Added)";
      openTrialBtn.disabled = true;
    }

    openTrialBtn?.addEventListener("click", () => {
      trialModal?.classList.remove("hidden");
      trialInput?.focus();
    });

    closeTrialBtn?.addEventListener("click", () => {
      trialModal?.classList.add("hidden");
    });

    confirmTrialBtn?.addEventListener("click", async () => {
      const res = await window.HandwritingApiSlots.claimTrialBonus({
        contact: trialInput?.value,
      });
      if (!res.ok) {
        window.AppShell.showToast(res.error, "error");
        return;
      }
      window.AppShell.refreshWallet();
      if (heroWallet) heroWallet.textContent = `₹${res.balance}`;
      if (stripWallet) stripWallet.textContent = `₹${res.balance}`;
      trialModal?.classList.add("hidden");
      if (openTrialBtn) {
        openTrialBtn.textContent = "Trial Claimed (₹15 Added)";
        openTrialBtn.disabled = true;
      }
      window.AppShell.showToast("Unlocked ₹15 New-User Trial Bonus!", "success");
    });
  });
})();
