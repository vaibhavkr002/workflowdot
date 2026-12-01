/**
 * wallet.js
 * ---------------------------------------------------------------------------
 * Wallet balance view, dark member pass sync, ₹20 / ₹50 (+₹5) / ₹99 (+₹16)
 * top-up cards via // [API_SLOT: POST /api/wallet/topup], Trial Claim,
 * and local transaction log.
 */

(function () {
  "use strict";

  function renderWalletView() {
    const balEl = document.getElementById("walletPageBalance");
    const cardBalEl = document.getElementById("walletCardBalance");
    const txListEl = document.getElementById("walletTxList");

    const bal = window.HandwritingApiSlots.getWalletBalance();
    if (balEl) balEl.textContent = `₹${bal}`;
    if (cardBalEl) cardBalEl.textContent = `₹${bal}`;
    window.AppShell.refreshWallet();

    const txs = window.HandwritingApiSlots.getWalletTransactions();
    if (!txListEl) return;

    if (!txs.length) {
      txListEl.innerHTML = `<div style="color:#64748b;font-size:13px;">No transactions recorded yet.</div>`;
      return;
    }

    txListEl.innerHTML = txs
      .map((tx) => {
        const isCredit = tx.type === "credit";
        const sign = isCredit ? "+" : "-";
        const color = isCredit ? "#059669" : "#ff4713";
        const pillLabel = isCredit ? "CREDITED" : "SLAB / DEBIT";
        return `
          <div class="tx-row">
            <div>
              <strong>${tx.label}</strong>
              <span style="margin-left:8px;color:#64748b;font-size:12px;">${tx.time}</span>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
              <span class="badge">${pillLabel}</span>
              <span class="mono tabular" style="color:${color};font-weight:700;">${sign}₹${tx.amount}</span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderWalletView();

    document.querySelectorAll(".topup-pack-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const paidAmount = Number(btn.dataset.amount);
        const bonusAmount = Number(btn.dataset.bonus) || 0;
        btn.disabled = true;
        try {
          const res = await window.HandwritingApiSlots.topUpPack({
            paidAmount,
            bonusAmount,
            method: "UPI / Card (Demo)",
          });
          if (res.ok) {
            renderWalletView();
            window.AppShell.showToast(
              `Credited ₹${res.credited}${res.bonus ? ` (includes ₹${res.bonus} bonus)` : ""} · Ref: ${res.paymentRef}`,
              "success"
            );
          }
        } finally {
          btn.disabled = false;
        }
      });
    });

    const resetBtn = document.getElementById("resetLocalWalletBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        window.HandwritingApiSlots.setWalletBalance(50);
        renderWalletView();
        window.AppShell.showToast("Demo wallet reset to ₹50.", "info");
      });
    }

    const trialInput = document.getElementById("walletTrialInput");
    const trialBtn = document.getElementById("walletTrialClaimBtn");
    if (trialBtn && window.HandwritingApiSlots?.isTrialClaimed()) {
      trialBtn.textContent = "Claimed (₹15 Added)";
      trialBtn.disabled = true;
      if (trialInput) trialInput.disabled = true;
    }

    trialBtn?.addEventListener("click", async () => {
      const res = await window.HandwritingApiSlots.claimTrialBonus({
        contact: trialInput?.value,
      });
      if (!res.ok) {
        window.AppShell.showToast(res.error, "error");
        return;
      }
      renderWalletView();
      trialBtn.textContent = "Claimed (₹15 Added)";
      trialBtn.disabled = true;
      if (trialInput) trialInput.disabled = true;
      window.AppShell.showToast("Unlocked ₹15 New-User Trial Bonus!", "success");
    });
  });
})();
