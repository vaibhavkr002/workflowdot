/**
 * checkout.js
 * ---------------------------------------------------------------------------
 * Handles pack/amount query parameter parsing, payment method tabs,
 * optional buyer details, sticky order summary updates, and local
 * checkout completion via // [API_SLOT: POST /api/checkout/create-order]
 * and // [API_SLOT: POST /api/checkout/verify-payment].
 */

(function (global) {
  "use strict";

  const CHECKOUT_BUYER_KEY = "prepflow_checkout_buyer_v1";

  const PACKS = (global.HandwritingApiSlots && global.HandwritingApiSlots.CHECKOUT_PACKS) || {
    starter: {
      id: "starter",
      name: "Starter Pack",
      badge: "STARTER PACK",
      amount: 20,
      bonus: 0,
      totalCredit: 20,
      tagline: "2× 8P Notes or 1× Mini Project + 1× Dashboard",
    },
    popular: {
      id: "popular",
      name: "Most Popular Pack",
      badge: "MOST POPULAR · +₹5 BONUS",
      amount: 50,
      bonus: 5,
      totalCredit: 55,
      tagline: "1× 30P Notes + 1× Mini Project or 1× Capstone (₹49)",
    },
    semester: {
      id: "semester",
      name: "Semester Pack",
      badge: "SEMESTER PACK · +₹16 BONUS",
      amount: 99,
      bonus: 16,
      totalCredit: 115,
      tagline: "1× 50P Max Notes + 1× Standard Project + 5× Dashboards",
    },
  };

  let activePack = PACKS.popular;
  let activeMethod = "UPI";
  let isProcessing = false;

  const el = {
    packGrid: document.getElementById("packSelectorGrid"),
    buyerName: document.getElementById("buyerNameInput"),
    buyerContact: document.getElementById("buyerContactInput"),
    methodTabs: document.querySelectorAll(".method-tab"),
    panelUpi: document.getElementById("panelUPI"),
    panelCard: document.getElementById("panelCard"),
    panelNet: document.getElementById("panelNetBanking"),
    upiIdInput: document.getElementById("upiIdInput"),
    cardNumInput: document.getElementById("cardNumberInput"),
    cardExpInput: document.getElementById("cardExpiryInput"),
    cardCvvInput: document.getElementById("cardCvvInput"),
    netBankSelect: document.getElementById("netBankSelect"),
    sumPackBadge: document.getElementById("sumPackBadge"),
    sumPackName: document.getElementById("sumPackName"),
    sumBaseAmount: document.getElementById("sumBaseAmount"),
    sumBonusAmount: document.getElementById("sumBonusAmount"),
    sumTotalCredit: document.getElementById("sumTotalCredit"),
    sumBalBefore: document.getElementById("sumBalBefore"),
    sumBalAfter: document.getElementById("sumBalAfter"),
    completePayBtn: document.getElementById("completePayBtn"),
    checkoutFormWrap: document.getElementById("checkoutFormWrap"),
    receiptCard: document.getElementById("receiptCard"),
    recOrderId: document.getElementById("recOrderId"),
    recPayRef: document.getElementById("recPayRef"),
    recPaid: document.getElementById("recPaid"),
    recBonusCredit: document.getElementById("recBonusCredit"),
    recTotalCredit: document.getElementById("recTotalCredit"),
    recNewBalance: document.getElementById("recNewBalance"),
    recMethod: document.getElementById("recMethod"),
    recTimestamp: document.getElementById("recTimestamp"),
    anotherTopupBtn: document.getElementById("anotherTopupBtn"),
  };

  function resolveInitialPack() {
    const params = new URLSearchParams(window.location.search);
    const packParam = (params.get("pack") || "").toLowerCase().trim();
    const amountParam = Number(params.get("amount"));

    if (packParam && PACKS[packParam]) {
      return PACKS[packParam];
    }

    if (Number.isFinite(amountParam) && amountParam > 0) {
      const matched = Object.values(PACKS).find((p) => p.amount === amountParam);
      if (matched) return matched;
      return {
        id: "custom",
        name: `Custom Top-Up (₹${Math.round(amountParam)})`,
        badge: "CUSTOM TOP-UP",
        amount: Math.round(amountParam),
        bonus: 0,
        totalCredit: Math.round(amountParam),
        tagline: "Instant zero-expiry wallet credit for all studios",
      };
    }

    return PACKS.popular;
  }

  function loadSavedBuyer() {
    try {
      const raw = localStorage.getItem(CHECKOUT_BUYER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (el.buyerName && parsed.name) el.buyerName.value = parsed.name;
        if (el.buyerContact && parsed.contact) el.buyerContact.value = parsed.contact;
        return;
      }
      if (global.HandwritingApiSlots && global.HandwritingApiSlots.getProfile) {
        const profile = global.HandwritingApiSlots.getProfile();
        if (profile) {
          if (el.buyerName && profile.name) el.buyerName.value = profile.name;
          if (el.buyerContact && profile.contact) el.buyerContact.value = profile.contact;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  function saveBuyerIfProvided() {
    const name = el.buyerName ? el.buyerName.value.trim() : "";
    const contact = el.buyerContact ? el.buyerContact.value.trim() : "";
    if (!name && !contact) return;
    try {
      localStorage.setItem(CHECKOUT_BUYER_KEY, JSON.stringify({ name, contact }));
    } catch {
      // ignore
    }
  }

  function renderPackButtons() {
    if (!el.packGrid) return;
    const buttons = el.packGrid.querySelectorAll(".pack-option");
    buttons.forEach((btn) => {
      const id = btn.dataset.pack;
      btn.classList.toggle("is-active", id === activePack.id);
    });
  }

  function updateSummary() {
    const currentBal = global.HandwritingApiSlots
      ? global.HandwritingApiSlots.getWalletBalance()
      : 50;
    const afterBal = currentBal + activePack.totalCredit;

    if (el.sumPackBadge) el.sumPackBadge.textContent = activePack.badge;
    if (el.sumPackName) el.sumPackName.textContent = activePack.name;
    if (el.sumBaseAmount) el.sumBaseAmount.textContent = `₹${activePack.amount}`;
    if (el.sumBonusAmount) {
      el.sumBonusAmount.textContent = activePack.bonus > 0 ? `+₹${activePack.bonus}` : "₹0";
    }
    if (el.sumTotalCredit) el.sumTotalCredit.textContent = `₹${activePack.totalCredit}`;
    if (el.sumBalBefore) el.sumBalBefore.textContent = `₹${currentBal}`;
    if (el.sumBalAfter) el.sumBalAfter.textContent = `₹${afterBal}`;
    if (el.completePayBtn && !isProcessing) {
      el.completePayBtn.textContent = `Pay ₹${activePack.amount} with Razorpay →`;
    }
  }

  function switchMethod(method) {
    activeMethod = method;
    el.methodTabs.forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.method === method);
    });
    if (el.panelUpi) el.panelUpi.hidden = method !== "UPI";
    if (el.panelCard) el.panelCard.hidden = method !== "Card";
    if (el.panelNet) el.panelNet.hidden = method !== "NetBanking";
  }

  function formatCardNumberInput() {
    if (!el.cardNumInput) return;
    el.cardNumInput.addEventListener("input", () => {
      const digits = el.cardNumInput.value.replace(/\D/g, "").slice(0, 16);
      el.cardNumInput.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
    });
  }

  function formatExpiryInput() {
    if (!el.cardExpInput) return;
    el.cardExpInput.addEventListener("input", () => {
      const digits = el.cardExpInput.value.replace(/\D/g, "").slice(0, 4);
      el.cardExpInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });
  }

  async function handleCompletePayment() {
    if (isProcessing || !global.HandwritingApiSlots) return;
    isProcessing = true;
    if (el.completePayBtn) {
      el.completePayBtn.disabled = true;
      el.completePayBtn.textContent = "Processing Checkout...";
    }

    saveBuyerIfProvided();

    const buyerName = el.buyerName ? el.buyerName.value.trim() : "";
    const buyerContact = el.buyerContact ? el.buyerContact.value.trim() : "";
    const methodLabel =
      activeMethod === "NetBanking" && el.netBankSelect
        ? `NetBanking (${el.netBankSelect.value})`
        : activeMethod;

    // // [API_SLOT: POST /api/razorpay/create-order] + // [API_SLOT: POST /api/razorpay/verify]
    const verifyRes = await global.HandwritingApiSlots.initiateRazorpayPayment({
      packId: activePack.id,
      amount: activePack.amount,
      bonus: activePack.bonus,
      method: methodLabel,
      buyerName,
      buyerContact,
    });

    isProcessing = false;
    if (el.completePayBtn) el.completePayBtn.disabled = false;

    if (!verifyRes || !verifyRes.ok) {
      updateSummary();
      if (global.PrepFlowUI) {
        const tone = verifyRes && verifyRes.cancelled ? "info" : "error";
        global.PrepFlowUI.showToast(
          (verifyRes && verifyRes.error) || "Payment verification failed.",
          tone
        );
      }
      return;
    }

    if (global.PrepFlowUI) {
      global.PrepFlowUI.syncWalletDisplay();
      global.PrepFlowUI.showToast(`Credited ₹${verifyRes.credited} to your local wallet!`, "success");
    }

    if (el.recOrderId) el.recOrderId.textContent = verifyRes.orderId;
    if (el.recPayRef) el.recPayRef.textContent = verifyRes.paymentRef;
    if (el.recPaid) el.recPaid.textContent = `₹${verifyRes.paid}`;
    if (el.recBonusCredit) el.recBonusCredit.textContent = verifyRes.bonus > 0 ? `+₹${verifyRes.bonus}` : "₹0";
    if (el.recTotalCredit) el.recTotalCredit.textContent = `₹${verifyRes.credited}`;
    if (el.recNewBalance) el.recNewBalance.textContent = `₹${verifyRes.balance}`;
    if (el.recMethod) el.recMethod.textContent = verifyRes.method;
    if (el.recTimestamp) el.recTimestamp.textContent = verifyRes.timestamp;

    if (el.checkoutFormWrap) el.checkoutFormWrap.hidden = true;
    if (el.receiptCard) el.receiptCard.classList.add("is-visible");
    updateSummary();
  }

  function init() {
    activePack = resolveInitialPack();
    loadSavedBuyer();
    renderPackButtons();
    updateSummary();
    switchMethod("UPI");
    formatCardNumberInput();
    formatExpiryInput();

    if (el.packGrid) {
      el.packGrid.addEventListener("click", (e) => {
        const btn = e.target.closest(".pack-option");
        if (!btn) return;
        const id = btn.dataset.pack;
        if (PACKS[id]) {
          activePack = PACKS[id];
          renderPackButtons();
          updateSummary();
        }
      });
    }

    el.methodTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchMethod(tab.dataset.method));
    });

    if (el.completePayBtn) {
      el.completePayBtn.addEventListener("click", handleCompletePayment);
    }

    if (el.anotherTopupBtn) {
      el.anotherTopupBtn.addEventListener("click", () => {
        if (el.receiptCard) el.receiptCard.classList.remove("is-visible");
        if (el.checkoutFormWrap) el.checkoutFormWrap.hidden = false;
        updateSummary();
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
