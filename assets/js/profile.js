/**
 * profile.js
 * ---------------------------------------------------------------------------
 * Profile Identity & Preferences (localStorage via // [API_SLOT: PUT /api/profile]),
 * Trial Bonus trigger, Saved ATS Resume Context summary, and Clear Local Data.
 */

(function () {
  "use strict";

  const el = {
    avatarCircle: document.getElementById("profAvatarCircle"),
    heroName: document.getElementById("profHeroName"),
    heroSub: document.getElementById("profHeroSub"),
    walletBal: document.getElementById("profWalletBal"),

    fullName: document.getElementById("profFullName"),
    contact: document.getElementById("profContact"),
    track: document.getElementById("profTrack"),
    location: document.getElementById("profLocation"),
    saveBtn: document.getElementById("saveProfileBtn"),

    trialContact: document.getElementById("profTrialContact"),
    claimTrialBtn: document.getElementById("profClaimTrialBtn"),
    resumeSummary: document.getElementById("profResumeSummary"),
    activityList: document.getElementById("profActivityList"),
    clearDataBtn: document.getElementById("clearLocalDataBtn"),
  };

  function getInitials(name) {
    const clean = String(name || "").trim();
    if (!clean) return "PF";
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : clean.slice(0, 2).toUpperCase();
  }

  function renderProfileView() {
    const profile = window.HandwritingApiSlots.getProfile();
    el.fullName.value = profile.fullName || "";
    el.contact.value = profile.contact || "";
    el.track.value = profile.track || "Engineering / CS / IT";
    el.location.value = profile.location || "";

    el.avatarCircle.textContent = getInitials(profile.fullName);
    el.heroName.textContent = profile.fullName || "Student / Creator Profile";
    el.heroSub.textContent = `${profile.track || "Engineering / CS / IT"}${profile.location ? ` · ${profile.location}` : ""} · Saved locally in browser`;

    const bal = window.HandwritingApiSlots.getWalletBalance();
    el.walletBal.textContent = `₹${bal}`;

    if (profile.contact && !el.trialContact.value) {
      el.trialContact.value = profile.contact;
    }

    if (window.HandwritingApiSlots.isTrialClaimed()) {
      el.claimTrialBtn.textContent = "Trial Claimed (₹15)";
      el.claimTrialBtn.disabled = true;
      el.trialContact.disabled = true;
    }

    // Resume Context Summary
    const resCtx = window.AppShell.getResumeContext();
    el.resumeSummary.innerHTML = `
      <div><strong>Target Role:</strong> ${resCtx.targetRole || "Not set"}</div>
      <div><strong>Core Skills:</strong> ${resCtx.skills || "Not set"}</div>
    `;

    // Local Session Activity
    const txs = window.HandwritingApiSlots.getWalletTransactions();
    if (!txs.length) {
      el.activityList.innerHTML = `<div style="color:#64748b;font-size:13px;">No local activity recorded yet.</div>`;
    } else {
      el.activityList.innerHTML = txs
        .map((tx) => {
          const isCredit = tx.type === "credit";
          return `
            <div class="tx-row">
              <div><strong>${tx.label}</strong> <span style="color:#64748b;font-size:12px;margin-left:8px;">${tx.time}</span></div>
              <span class="mono tabular" style="font-weight:700;color:${isCredit ? "#059669" : "#ff4713"};">${isCredit ? "+" : "-"}₹${tx.amount}</span>
            </div>
          `;
        })
        .join("");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderProfileView();

    el.saveBtn.addEventListener("click", async () => {
      const res = await window.HandwritingApiSlots.saveProfile({
        fullName: el.fullName.value,
        contact: el.contact.value,
        track: el.track.value,
        location: el.location.value,
      });
      if (res.ok) {
        renderProfileView();
        window.AppShell.refreshProfileIcon();
        window.AppShell.showToast("Profile saved to localStorage!", "success");
      }
    });

    el.claimTrialBtn.addEventListener("click", async () => {
      const contactVal = el.trialContact.value.trim() || el.contact.value.trim();
      const res = await window.HandwritingApiSlots.claimTrialBonus({ contact: contactVal });
      if (!res.ok) {
        window.AppShell.showToast(res.error, "error");
        return;
      }
      window.AppShell.refreshWallet();
      renderProfileView();
      window.AppShell.showToast("Unlocked ₹15 New-User Trial Bonus!", "success");
    });

    el.clearDataBtn.addEventListener("click", () => {
      if (!window.confirm("Clear all local profile, wallet, and resume data from this browser?")) {
        return;
      }
      window.HandwritingApiSlots.clearAllLocalData();
      window.AppShell.refreshWallet();
      window.AppShell.refreshProfileIcon();
      renderProfileView();
      window.AppShell.showToast("Cleared all local browser data.", "info");
    });
  });
})();
