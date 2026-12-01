/**
 * dashboard-builder.js
 * ---------------------------------------------------------------------------
 * Data Analyst Dashboard Generator (₹5 / dashboard) with KPI / CSV modes,
 * in-memory .csv upload, 2 analyst presets, Desktop/Mobile iframe toggle,
 * and single-file .html export.
 */

(function () {
  "use strict";

  const DASH_FEE = 5;
  let sourceMode = "kpi";
  let lastHtml = "";

  const el = {
    titleInput: document.getElementById("dashTitleInput"),
    titleError: document.getElementById("dashTitleError"),
    modeKpiBtn: document.getElementById("modeKpiBtn"),
    modeCsvBtn: document.getElementById("modeCsvBtn"),
    kpiGroup: document.getElementById("kpiInputGroup"),
    csvGroup: document.getElementById("csvInputGroup"),
    kpiInput: document.getElementById("dashKpiInput"),
    csvFileInput: document.getElementById("dashCsvFileInput"),
    csvTextarea: document.getElementById("dashCsvTextarea"),
    focusSelect: document.getElementById("dashFocusSelect"),
    presetBudgetBtn: document.getElementById("presetBudgetBtn"),
    presetSalesBtn: document.getElementById("presetSalesBtn"),
    generateBtn: document.getElementById("generateDashBtn"),
    frame: document.getElementById("dashPreviewFrame"),
    desktopBtn: document.getElementById("viewDesktopBtn"),
    mobileBtn: document.getElementById("viewMobileBtn"),
    downloadBtn: document.getElementById("downloadDashHtmlBtn"),
  };

  function setMode(mode) {
    sourceMode = mode;
    el.modeKpiBtn.classList.toggle("active", mode === "kpi");
    el.modeCsvBtn.classList.toggle("active", mode === "csv");
    el.kpiGroup.classList.toggle("hidden", mode !== "kpi");
    el.csvGroup.classList.toggle("hidden", mode !== "csv");
  }

  function loadBudgetPreset() {
    el.titleInput.value = "Q4 Department Cost & Budget Variance";
    el.titleError.classList.add("hidden");
    el.focusSelect.value = "Variance & Budget vs Actual";
    setMode("csv");
    el.csvTextarea.value = [
      "Department,Budget,Actual,Variance%,Status",
      "Engineering,140000,132000,-5.7%,On Track",
      "Cloud Infra,65000,79500,+22.3%,Outlier",
      "Marketing,85000,82400,-3.1%,On Track",
      "Operations,52000,58900,+13.3%,Review",
      "Support,40000,38200,-4.5%,On Track",
    ].join("\n");
    window.AppShell.showToast("Loaded Cost & Budget Variance CSV preset.", "info");
  }

  function loadSalesPreset() {
    el.titleInput.value = "Sales & Conversion Funnel Analytics";
    el.titleError.classList.add("hidden");
    el.focusSelect.value = "Category Breakdown & Outlier Table";
    setMode("csv");
    el.csvTextarea.value = [
      "Channel,Leads,Conversions,Revenue,Status",
      "Organic Search,4200,310,186000,On Track",
      "YouTube Creators,2850,245,147000,On Track",
      "Paid Social,3100,118,70800,Review",
      "Direct Referral,1400,165,99000,On Track",
      "Cold Email,1900,48,28800,Outlier",
    ].join("\n");
    window.AppShell.showToast("Loaded Sales & Conversion Funnel CSV preset.", "info");
  }

  document.addEventListener("DOMContentLoaded", () => {
    el.frame.srcdoc = `<div style="font-family:system-ui;padding:48px 24px;color:#64748b;text-align:center;">Choose a preset or enter your metrics/CSV on the left, then click <strong>Generate Analyst Dashboard (₹5)</strong>.</div>`;

    el.titleInput.addEventListener("input", () => {
      if (el.titleInput.value.trim()) el.titleError.classList.add("hidden");
    });

    el.modeKpiBtn.addEventListener("click", () => setMode("kpi"));
    el.modeCsvBtn.addEventListener("click", () => setMode("csv"));

    el.presetBudgetBtn.addEventListener("click", loadBudgetPreset);
    el.presetSalesBtn.addEventListener("click", loadSalesPreset);

    el.csvFileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        el.csvTextarea.value = String(reader.result || "");
        window.AppShell.showToast(`Loaded ${file.name} in memory.`, "info");
      };
      reader.readAsText(file);
    });

    el.desktopBtn.addEventListener("click", () => {
      el.desktopBtn.classList.add("active");
      el.mobileBtn.classList.remove("active");
      el.frame.classList.remove("mobile-view");
    });

    el.mobileBtn.addEventListener("click", () => {
      el.mobileBtn.classList.add("active");
      el.desktopBtn.classList.remove("active");
      el.frame.classList.add("mobile-view");
    });

    el.generateBtn.addEventListener("click", async () => {
      const title = el.titleInput.value.trim();
      if (!title) {
        el.titleError.classList.remove("hidden");
        el.titleInput.focus();
        return;
      }
      el.titleError.classList.add("hidden");
      el.generateBtn.disabled = true;

      try {
        const walletRes = await window.HandwritingApiSlots.deductFlatFee({
          amount: DASH_FEE,
          label: "Data Analyst Dashboard",
        });
        window.AppShell.refreshWallet();

        if (!walletRes.ok) {
          window.AppShell.showToast(walletRes.error, "error");
          return;
        }

        const genRes = await window.HandwritingApiSlots.generateDashboard({
          title,
          sourceMode,
          kpis: el.kpiInput.value.trim(),
          csvData: el.csvTextarea.value.trim(),
          focus: el.focusSelect.value,
        });

        if (genRes.ok) {
          lastHtml = genRes.html;
          el.frame.srcdoc = lastHtml;
          window.AppShell.showToast("Analyst Dashboard generated (₹5 deducted).", "success");
        }
      } finally {
        el.generateBtn.disabled = false;
      }
    });

    el.downloadBtn.addEventListener("click", () => {
      if (!lastHtml) {
        window.AppShell.showToast("Generate a dashboard first.", "error");
        return;
      }
      const blob = new Blob([lastHtml], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "analyst-dashboard.html";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
})();
