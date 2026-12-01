/**
 * slides-builder.js
 * ---------------------------------------------------------------------------
 * Presentation Deck / Slides Builder (₹10 / deck, max 10 slides) with 30+
 * filterable paid templates, 16:9 widescreen stage, per-slide layout switcher,
 * + Add Slide (slab-capped), Fullscreen Presenter Mode, and .pptx / .html / .md exports.
 */

(function () {
  "use strict";

  const DECK_FEE = 10;

  const DECK_TEMPLATES = [
    // Academic & Seminar (8)
    { cat: "Academic", title: "OS CPU Scheduling", domain: "Academic / Seminar", theme: "alabaster", topic: "Operating Systems: CPU Scheduling Algorithms (FCFS, SJF, Round Robin, MLFQ) & Throughput Analysis" },
    { cat: "Academic", title: "DBMS & ER/SQL", domain: "Academic / Seminar", theme: "obsidian", topic: "Database Management Systems: ER Modeling, Normalization (1NF–BCNF) & SQL Query Optimization" },
    { cat: "Academic", title: "Computer Networks", domain: "Academic / Seminar", theme: "alabaster", topic: "Computer Networks: OSI 7-Layer Model, TCP Congestion Control & HTTP/3 Performance" },
    { cat: "Academic", title: "DSA & Complexity", domain: "Academic / Seminar", theme: "obsidian", topic: "Data Structures & Algorithms: Time/Space Complexity, Trees, Graphs & Dynamic Programming" },
    { cat: "Academic", title: "SDLC & Architecture", domain: "Academic / Seminar", theme: "alabaster", topic: "Software Engineering: Agile SDLC, Modular 3-Tier Architecture & Automated Testing" },
    { cat: "Academic", title: "Lab / Viva Review", domain: "Academic / Seminar", theme: "vermilion", topic: "Semester Lab Practical & Viva-Voce Defense: Problem, Methodology & Observed Results" },
    { cat: "Academic", title: "Literature Review", domain: "Academic / Seminar", theme: "alabaster", topic: "Academic Literature Review: Prior Work Synthesis, Research Gaps & Proposed Hypothesis" },
    { cat: "Academic", title: "Research Methodology", domain: "Academic / Seminar", theme: "alabaster", topic: "Research Methodology: Sampling Design, Data Collection, Statistical Validation & Ethics" },

    // MBA, Finance & Business (8)
    { cat: "MBA", title: "Budget & Variance Analysis", domain: "Business / Finance / MBA", theme: "alabaster", topic: "Departmental Cost & Budget Variance Analysis: Standard vs Actual Performance & Controls" },
    { cat: "MBA", title: "Financial Ratios & Cashflow", domain: "Business / Finance / MBA", theme: "obsidian", topic: "Corporate Financial Health: Liquidity, Profitability Ratios & Working Capital Cashflow" },
    { cat: "MBA", title: "Market Entry Strategy", domain: "Business / Finance / MBA", theme: "vermilion", topic: "New Market Entry Strategy: TAM/SAM/SOM Sizing, Competitive Moat & Go-To-Market Plan" },
    { cat: "MBA", title: "Marketing Funnel & ROAS", domain: "Business / Finance / MBA", theme: "obsidian", topic: "Digital Marketing Funnel: CAC, Conversion Rate Optimization & Channel ROAS" },
    { cat: "MBA", title: "OJT / Operations Report", domain: "Business / Finance / MBA", theme: "alabaster", topic: "On-the-Job Training (OJT) Operations Report: Workflow Bottlenecks & Lean Improvements" },
    { cat: "MBA", title: "Pricing & Margin Model", domain: "Business / Finance / MBA", theme: "alabaster", topic: "Unit Economics, Slab Pricing & 80%+ Gross Margin Protection Strategy" },
    { cat: "MBA", title: "Quarterly KPI Review", domain: "Business / Finance / MBA", theme: "obsidian", topic: "Q4 Quarterly Business & KPI Review: Revenue Targets, Retention & Next-Quarter Roadmap" },
    { cat: "MBA", title: "Management Briefing", domain: "Business / Finance / MBA", theme: "alabaster", topic: "Executive Management Briefing: Strategic Priorities, Risk Matrix & Resource Allocation" },

    // Tech, Product & Startup (8)
    { cat: "Tech", title: "System Design Deck", domain: "Tech / Architecture", theme: "obsidian", topic: "High-Scale System Design: Load Balancing, Caching, Partitioning & Observability" },
    { cat: "Tech", title: "Product Roadmap", domain: "Product / Brand", theme: "alabaster", topic: "H1–H2 Product Roadmap: User Pain Points, Prioritized Milestones & Success Metrics" },
    { cat: "Tech", title: "UX Case Study", domain: "Product / Brand", theme: "alabaster", topic: "UI/UX Redesign Case Study: User Research, Wireframes, Usability Testing & Lift" },
    { cat: "Tech", title: "Data & Analytics Pipeline", domain: "Tech / Architecture", theme: "obsidian", topic: "Modern Data & Analytics Pipeline: ETL Ingestion, Warehouse Modeling & BI Dashboards" },
    { cat: "Tech", title: "Cloud & Deployment Flow", domain: "Tech / Architecture", theme: "obsidian", topic: "Cloud Infrastructure & CI/CD Deployment Pipeline: Containers, Rollbacks & SLA" },
    { cat: "Tech", title: "D2C Store & Conversion Deck", domain: "Product / Brand", theme: "vermilion", topic: "D2C E-Commerce Growth Deck: Checkout Optimization, AOV Boost & Repeat Retention" },
    { cat: "Tech", title: "Security & Testing", domain: "Tech / Architecture", theme: "alabaster", topic: "Application Security & QA Strategy: OWASP Guards, Input Validation & Zero-Storage" },
    { cat: "Tech", title: "Startup Pitch Deck", domain: "Product / Brand", theme: "vermilion", topic: "Seed Startup Pitch Deck: Problem, Solution, Traction, Business Model & Ask" },

    // Internship, Career & Workshops (6)
    { cat: "Career", title: "OJT Final Defense", domain: "Project / Capstone", theme: "alabaster", topic: "Internship / OJT Final Evaluation Defense: Key Deliverables, Learnings & Impact" },
    { cat: "Career", title: "Capstone Project Presentation", domain: "Project / Capstone", theme: "obsidian", topic: "Final Year Capstone Project Presentation: Architecture, Demo Flow & Future Scope" },
    { cat: "Career", title: "Technical Workshop", domain: "Academic / Seminar", theme: "alabaster", topic: "Hands-On Technical Workshop: Core Concepts, Live Walkthrough & Best Practices" },
    { cat: "Career", title: "Case Study Competition", domain: "Business / Finance / MBA", theme: "vermilion", topic: "National Case Study Competition: Problem Diagnosis, Strategic Options & Financial Impact" },
    { cat: "Career", title: "Weekly Progress Deck", domain: "Project / Capstone", theme: "alabaster", topic: "Weekly Sprint & Progress Review: Completed Tasks, Blockers & Next-Week Plan" },
    { cat: "Career", title: "Executive Summary", domain: "Business / Finance / MBA", theme: "obsidian", topic: "One-Deck Executive Summary: Key Findings, Comparative Charts & Action Plan" },
  ];

  let slides = [];
  let activeIndex = 0;
  let isGridMode = false;
  let isPresenting = false;
  let activeTplCat = "all";

  const el = {
    topicInput: document.getElementById("slidesTopicInput"),
    topicError: document.getElementById("slidesTopicError"),
    presenter: document.getElementById("slidesPresenter"),
    org: document.getElementById("slidesOrg"),
    date: document.getElementById("slidesDate"),
    domain: document.getElementById("slidesDomain"),
    countSelect: document.getElementById("slidesCountSelect"),
    themeSelect: document.getElementById("slidesThemeSelect"),
    generateBtn: document.getElementById("generateSlidesBtn"),

    openTplModalBtn: document.getElementById("openTplModalBtn"),
    tplModal: document.getElementById("slidesTemplateModal"),
    closeTplModalBtn: document.getElementById("closeTplModalBtn"),
    tplCatTabs: document.getElementById("tplCatTabs"),
    tplSearchInput: document.getElementById("tplSearchInput"),
    tplLibraryGrid: document.getElementById("tplLibraryGrid"),

    presetOsBtn: document.getElementById("presetOsSlidesBtn"),
    presetFinBtn: document.getElementById("presetFinSlidesBtn"),
    presetEcomBtn: document.getElementById("presetEcomSlidesBtn"),

    prevBtn: document.getElementById("prevSlideBtn"),
    nextBtn: document.getElementById("nextSlideBtn"),
    counter: document.getElementById("slideCounter"),
    layoutSelect: document.getElementById("slideLayoutSelect"),
    addSlideBtn: document.getElementById("addSlideBtn"),
    toggleGridBtn: document.getElementById("toggleGridBtn"),
    toggleNotesBtn: document.getElementById("toggleNotesBtn"),
    presentBtn: document.getElementById("presentDeckBtn"),

    copyOutlineBtn: document.getElementById("copyOutlineBtn"),
    downloadMdBtn: document.getElementById("downloadMdDeckBtn"),
    downloadHtmlBtn: document.getElementById("downloadHtmlDeckBtn"),
    downloadPptxBtn: document.getElementById("downloadPptxBtn"),

    stageOuter: document.getElementById("slideStageOuter"),
    canvasBox: document.getElementById("slideCanvasBox"),
    gridOverview: document.getElementById("slideGridOverview"),
    notesPanel: document.getElementById("slideNotesPanel"),
    notesInput: document.getElementById("slideNotesInput"),
    filmstrip: document.getElementById("slideFilmstrip"),

    presenterOverlay: document.getElementById("presenterOverlay"),
    presenterCanvasBox: document.getElementById("presenterCanvasBox"),
    presPrevBtn: document.getElementById("presPrevBtn"),
    presNextBtn: document.getElementById("presNextBtn"),
    presCounter: document.getElementById("presCounter"),
    presExitBtn: document.getElementById("presExitBtn"),
  };

  function buildSlideMarkup(s, idx, total, editable = true) {
    const edAttr = editable ? 'contenteditable="true"' : "";
    if (s.layout === "hero") {
      return `
        <div style="margin:auto 0;">
          <span class="badge badge-vermilion">${s.subtitle || "PRESENTATION"}</span>
          <h2 class="slide-editable-title" ${edAttr} data-edit="title" style="font-size:clamp(1.6rem,3vw,2.45rem);margin-top:14px;">${s.title}</h2>
          ${s.metaLine ? `<div style="margin-top:14px;font-size:14px;opacity:0.82;">${s.metaLine}</div>` : ""}
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;opacity:0.65;">SLIDE 01 / ${String(total).padStart(2, "0")}</div>
      `;
    }
    if (s.layout === "comparison") {
      return `
        <div>
          <h2 class="slide-editable-title" ${edAttr} data-edit="title">${s.title}</h2>
          <div class="slide-comp-grid">
            <div class="slide-comp-box">
              <strong style="display:block;margin-bottom:8px;">${s.leftTitle || "Option A"}</strong>
              <ul class="slide-bullets-list" style="margin:0;">
                ${(s.leftPoints || ["Point A1", "Point A2"]).map((pt) => `<li>${pt}</li>`).join("")}
              </ul>
            </div>
            <div class="slide-comp-box" style="border-color:#ff4713;">
              <strong style="display:block;margin-bottom:8px;color:#ff4713;">${s.rightTitle || "Option B"}</strong>
              <ul class="slide-bullets-list" style="margin:0;">
                ${(s.rightPoints || ["Point B1", "Point B2"]).map((pt) => `<li>${pt}</li>`).join("")}
              </ul>
            </div>
          </div>
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;opacity:0.65;">SLIDE ${String(idx + 1).padStart(2, "0")}</div>
      `;
    }
    if (s.layout === "flowchart") {
      const steps = s.steps || ["Input", "Process", "Validate", "Output"];
      return `
        <div>
          <h2 class="slide-editable-title" ${edAttr} data-edit="title">${s.title}</h2>
          <div class="slide-flow-row">
            ${steps
              .map(
                (st, i) =>
                  `<div class="slide-flow-node">${st}</div>${i < steps.length - 1 ? `<span style="font-weight:800;font-size:18px;">&rarr;</span>` : ""}`
              )
              .join("")}
          </div>
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;opacity:0.65;">SLIDE ${String(idx + 1).padStart(2, "0")}</div>
      `;
    }
    if (s.layout === "chart") {
      const bars = s.bars || [
        { label: "Metric A", value: 62 },
        { label: "Metric B", value: 84 },
        { label: "Metric C", value: 93 },
      ];
      const maxV = Math.max(10, ...bars.map((b) => b.value));
      return `
        <div>
          <h2 class="slide-editable-title" ${edAttr} data-edit="title">${s.title}</h2>
          <div class="slide-bars-wrap">
            ${bars
              .map(
                (b) => `
                  <div class="slide-bar-item">
                    <span class="mono" style="font-size:12px;font-weight:700;margin-bottom:4px;">${b.value}%</span>
                    <div class="slide-bar-fill" style="height:${Math.round((b.value / maxV) * 100)}%;"></div>
                    <span style="font-size:11.5px;margin-top:6px;">${b.label}</span>
                  </div>
                `
              )
              .join("")}
          </div>
        </div>
        <div style="font-family:var(--font-mono);font-size:11px;opacity:0.65;">SLIDE ${String(idx + 1).padStart(2, "0")}</div>
      `;
    }

    const bullets = s.bullets || ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3"];
    return `
      <div>
        <h2 class="slide-editable-title" ${edAttr} data-edit="title">${s.title}</h2>
        <ul class="slide-bullets-list">
          ${bullets.map((b, bIdx) => `<li ${edAttr} data-bullet-idx="${bIdx}">${b}</li>`).join("")}
        </ul>
      </div>
      <div style="font-family:var(--font-mono);font-size:11px;opacity:0.65;">SLIDE ${String(idx + 1).padStart(2, "0")}</div>
    `;
  }

  function renderActiveSlide() {
    const theme = el.themeSelect.value;
    el.canvasBox.className = `slide-canvas-16x9 theme-${theme}`;

    const hasSlides = slides.length > 0;
    el.layoutSelect.disabled = !hasSlides;
    el.addSlideBtn.disabled = !hasSlides;
    el.presentBtn.disabled = !hasSlides;

    if (!hasSlides) {
      el.counter.textContent = "Slide 0 of 0";
      el.prevBtn.disabled = true;
      el.nextBtn.disabled = true;
      el.notesInput.value = "";
      return;
    }

    activeIndex = Math.max(0, Math.min(activeIndex, slides.length - 1));
    const s = slides[activeIndex];

    el.counter.textContent = `Slide ${activeIndex + 1} of ${slides.length}`;
    el.prevBtn.disabled = activeIndex === 0;
    el.nextBtn.disabled = activeIndex >= slides.length - 1;
    el.layoutSelect.value = s.layout || "bullets";
    el.notesInput.value = s.speakerNotes || "";

    el.canvasBox.innerHTML = buildSlideMarkup(s, activeIndex, slides.length, true);

    const titleEl = el.canvasBox.querySelector("[data-edit='title']");
    titleEl?.addEventListener("input", () => {
      s.title = titleEl.textContent.trim();
      renderFilmstripAndGrid();
    });

    el.canvasBox.querySelectorAll("[data-bullet-idx]").forEach((li) => {
      li.addEventListener("input", () => {
        const idx = Number(li.dataset.bulletIdx);
        if (s.bullets) s.bullets[idx] = li.textContent.trim();
      });
    });

    renderFilmstripAndGrid();
    if (isPresenting) renderPresenterSlide();
  }

  function renderPresenterSlide() {
    if (!slides.length) return;
    const theme = el.themeSelect.value;
    el.presenterCanvasBox.className = `slide-canvas-16x9 theme-${theme}`;
    el.presenterCanvasBox.innerHTML = buildSlideMarkup(slides[activeIndex], activeIndex, slides.length, false);
    el.presCounter.textContent = `Slide ${activeIndex + 1} / ${slides.length}`;
  }

  function renderFilmstripAndGrid() {
    el.filmstrip.innerHTML = "";
    el.gridOverview.innerHTML = "";

    slides.forEach((s, idx) => {
      const thumb = document.createElement("div");
      thumb.className = `thumb-card ${idx === activeIndex ? "active" : ""}`;
      thumb.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:10px;color:#64748b;">
          <span>#${idx + 1}</span>
          <span>${s.layout.toUpperCase()}</span>
        </div>
        <strong style="font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${s.title}</strong>
        <div class="thumb-actions">
          <button type="button" class="mini-act-btn" data-act="up" data-idx="${idx}" title="Move Left">&larr;</button>
          <button type="button" class="mini-act-btn" data-act="down" data-idx="${idx}" title="Move Right">&rarr;</button>
          <button type="button" class="mini-act-btn" data-act="dup" data-idx="${idx}" title="Duplicate">+</button>
          <button type="button" class="mini-act-btn" data-act="del" data-idx="${idx}" style="color:#e11d48;" title="Delete">&times;</button>
        </div>
      `;
      thumb.addEventListener("click", (e) => {
        if (e.target.closest(".mini-act-btn")) return;
        activeIndex = idx;
        renderActiveSlide();
      });
      el.filmstrip.appendChild(thumb);

      const tile = document.createElement("div");
      tile.className = `overview-tile ${idx === activeIndex ? "active" : ""}`;
      tile.innerHTML = `
        <span class="mono" style="font-size:10.5px;color:#ff4713;font-weight:700;">SLIDE ${idx + 1} &middot; ${s.layout.toUpperCase()}</span>
        <strong style="font-size:14px;">${s.title}</strong>
      `;
      tile.addEventListener("click", () => {
        activeIndex = idx;
        isGridMode = false;
        el.gridOverview.classList.add("hidden");
        el.stageOuter.classList.remove("hidden");
        el.toggleGridBtn.classList.remove("active");
        renderActiveSlide();
      });
      el.gridOverview.appendChild(tile);
    });
  }

  function renderTemplateLibrary() {
    const query = (el.tplSearchInput?.value || "").trim().toLowerCase();
    const filtered = DECK_TEMPLATES.filter((t) => {
      const catOk = activeTplCat === "all" || t.cat === activeTplCat;
      const searchOk = !query || t.title.toLowerCase().includes(query) || t.topic.toLowerCase().includes(query);
      return catOk && searchOk;
    });

    el.tplLibraryGrid.innerHTML = "";
    filtered.forEach((tpl) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "tpl-card";
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span class="badge">${tpl.cat}</span>
          <span class="mono" style="font-size:10.5px;color:#ff4713;font-weight:700;">₹10</span>
        </div>
        <strong style="font-size:13.5px;color:#0c0f14;">${tpl.title}</strong>
        <span style="font-size:11.5px;color:#64748b;">${tpl.domain} &middot; ${tpl.theme}</span>
      `;
      card.addEventListener("click", () => {
        el.topicInput.value = tpl.topic;
        el.domain.value = tpl.domain;
        el.themeSelect.value = tpl.theme;
        el.topicError.classList.add("hidden");
        el.tplModal.classList.add("hidden");
        window.AppShell.showToast(`Loaded "${tpl.title}" template. Click Generate Deck (₹10)!`, "info");
      });
      el.tplLibraryGrid.appendChild(card);
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderTemplateLibrary();

    el.openTplModalBtn?.addEventListener("click", () => {
      el.tplModal.classList.remove("hidden");
      el.tplSearchInput?.focus();
    });
    el.closeTplModalBtn?.addEventListener("click", () => el.tplModal.classList.add("hidden"));

    el.tplCatTabs?.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-pill");
      if (!btn) return;
      el.tplCatTabs.querySelectorAll(".filter-pill").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeTplCat = btn.dataset.cat;
      renderTemplateLibrary();
    });

    el.tplSearchInput?.addEventListener("input", renderTemplateLibrary);

    el.topicInput.addEventListener("input", () => {
      if (el.topicInput.value.trim()) el.topicError.classList.add("hidden");
    });

    el.presetOsBtn.addEventListener("click", () => {
      el.domain.value = "Academic / Seminar";
      el.topicInput.value = "Operating Systems: CPU Scheduling Algorithms & Deadlock Prevention";
      el.topicError.classList.add("hidden");
    });

    el.presetFinBtn.addEventListener("click", () => {
      el.domain.value = "Business / Finance / MBA";
      el.topicInput.value = "Q4 Cost Variance, Budgetary Control & Departmental KPI Review";
      el.topicError.classList.add("hidden");
    });

    el.presetEcomBtn.addEventListener("click", () => {
      el.domain.value = "Product / Brand";
      el.topicInput.value = "E-Commerce Conversion Funnel Optimization & Retention Growth Pitch";
      el.topicError.classList.add("hidden");
    });

    el.themeSelect.addEventListener("change", renderActiveSlide);

    el.generateBtn.addEventListener("click", async () => {
      const topic = el.topicInput.value.trim();
      if (!topic) {
        el.topicError.classList.remove("hidden");
        el.topicInput.focus();
        return;
      }
      el.topicError.classList.add("hidden");
      el.generateBtn.disabled = true;

      try {
        const walletRes = await window.HandwritingApiSlots.deductFlatFee({
          amount: DECK_FEE,
          label: "Presentation Deck (₹10)",
        });
        window.AppShell.refreshWallet();

        if (!walletRes.ok) {
          window.AppShell.showToast(walletRes.error, "error");
          return;
        }

        const genRes = await window.HandwritingApiSlots.generateSlides({
          topic,
          domain: el.domain.value,
          slideCount: Number(el.countSelect.value),
          theme: el.themeSelect.value,
          presenterMeta: {
            name: el.presenter.value.trim(),
            org: el.org.value.trim(),
            date: el.date.value,
          },
        });

        if (genRes.ok) {
          slides = genRes.slides;
          activeIndex = 0;
          renderActiveSlide();
          window.AppShell.showToast(`Generated ${slides.length}-slide deck (₹10 deducted).`, "success");
        }
      } finally {
        el.generateBtn.disabled = false;
      }
    });

    // Per-Slide Layout Switcher
    el.layoutSelect.addEventListener("change", () => {
      const s = slides[activeIndex];
      if (!s) return;
      s.layout = el.layoutSelect.value;
      if (s.layout === "comparison" && !s.leftPoints) {
        s.leftTitle = "Option A";
        s.leftPoints = ["Key point A1", "Key point A2"];
        s.rightTitle = "Option B";
        s.rightPoints = ["Key point B1", "Key point B2"];
      } else if (s.layout === "flowchart" && !s.steps) {
        s.steps = ["Input", "Process", "Validate", "Output"];
      } else if (s.layout === "chart" && !s.bars) {
        s.bars = [
          { label: "Baseline", value: 58 },
          { label: "Phase 1", value: 76 },
          { label: "Target", value: 92 },
        ];
      } else if (!s.bullets) {
        s.bullets = ["Key takeaway 1", "Key takeaway 2", "Key takeaway 3"];
      }
      renderActiveSlide();
    });

    // + Add Slide within selected 6 or 10 slide cap
    el.addSlideBtn.addEventListener("click", () => {
      const cap = Number(el.countSelect.value) || 10;
      if (slides.length >= cap) {
        window.AppShell.showToast(`Slide cap reached (${cap} slides max for this deck).`, "error");
        return;
      }
      slides.splice(activeIndex + 1, 0, {
        id: "slide_" + Date.now(),
        layout: "bullets",
        title: "New Slide Topic",
        bullets: ["Click here to edit bullet 1", "Click here to edit bullet 2"],
        speakerNotes: "Add your talking points here.",
      });
      activeIndex = activeIndex + 1;
      renderActiveSlide();
    });

    el.prevBtn.addEventListener("click", () => {
      if (activeIndex > 0) {
        activeIndex--;
        renderActiveSlide();
      }
    });

    el.nextBtn.addEventListener("click", () => {
      if (activeIndex < slides.length - 1) {
        activeIndex++;
        renderActiveSlide();
      }
    });

    el.toggleGridBtn.addEventListener("click", () => {
      isGridMode = !isGridMode;
      el.toggleGridBtn.classList.toggle("active", isGridMode);
      el.gridOverview.classList.toggle("hidden", !isGridMode);
      el.stageOuter.classList.toggle("hidden", isGridMode);
    });

    el.toggleNotesBtn.addEventListener("click", () => {
      el.notesPanel.classList.toggle("hidden");
      el.toggleNotesBtn.classList.toggle("active", !el.notesPanel.classList.contains("hidden"));
    });

    el.notesInput.addEventListener("input", () => {
      if (slides[activeIndex]) slides[activeIndex].speakerNotes = el.notesInput.value;
    });

    el.filmstrip.addEventListener("click", (e) => {
      const btn = e.target.closest(".mini-act-btn");
      if (!btn) return;
      const idx = Number(btn.dataset.idx);
      const act = btn.dataset.act;
      const cap = Number(el.countSelect.value) || 10;

      if (act === "up" && idx > 0) {
        [slides[idx - 1], slides[idx]] = [slides[idx], slides[idx - 1]];
        activeIndex = idx - 1;
      } else if (act === "down" && idx < slides.length - 1) {
        [slides[idx + 1], slides[idx]] = [slides[idx], slides[idx + 1]];
        activeIndex = idx + 1;
      } else if (act === "dup") {
        if (slides.length >= cap) {
          window.AppShell.showToast(`Slide cap reached (${cap} slides max).`, "error");
          return;
        }
        const copy = JSON.parse(JSON.stringify(slides[idx]));
        copy.id = "slide_" + Date.now();
        slides.splice(idx + 1, 0, copy);
        activeIndex = idx + 1;
      } else if (act === "del" && slides.length > 1) {
        slides.splice(idx, 1);
        activeIndex = Math.max(0, Math.min(activeIndex, slides.length - 1));
      }
      renderActiveSlide();
    });

    // Presenter Mode
    el.presentBtn.addEventListener("click", () => {
      if (!slides.length) return;
      isPresenting = true;
      el.presenterOverlay.classList.remove("hidden");
      renderPresenterSlide();
    });

    function closePresenter() {
      isPresenting = false;
      el.presenterOverlay.classList.add("hidden");
    }

    el.presExitBtn.addEventListener("click", closePresenter);
    el.presPrevBtn.addEventListener("click", () => {
      if (activeIndex > 0) {
        activeIndex--;
        renderActiveSlide();
      }
    });
    el.presNextBtn.addEventListener("click", () => {
      if (activeIndex < slides.length - 1) {
        activeIndex++;
        renderActiveSlide();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (!isPresenting) return;
      if (e.key === "Escape") closePresenter();
      else if (e.key === "ArrowRight" && activeIndex < slides.length - 1) {
        activeIndex++;
        renderActiveSlide();
      } else if (e.key === "ArrowLeft" && activeIndex > 0) {
        activeIndex--;
        renderActiveSlide();
      }
    });

    // Exports
    el.copyOutlineBtn.addEventListener("click", async () => {
      if (!slides.length) return;
      const text = slides
        .map((s, i) => `Slide ${i + 1}: ${s.title}\nNotes: ${s.speakerNotes || ""}`)
        .join("\n\n");
      await navigator.clipboard.writeText(text);
      window.AppShell.showToast("Copied script & outline!", "success");
    });

    el.downloadMdBtn.addEventListener("click", () => {
      if (!slides.length) {
        window.AppShell.showToast("Generate a deck first.", "error");
        return;
      }
      const md = slides
        .map((s, i) => {
          const body = s.bullets
            ? s.bullets.map((b) => `- ${b}`).join("\n")
            : s.steps
            ? s.steps.join(" -> ")
            : "";
          return `## Slide ${i + 1}: ${s.title}\n${body}\n\n> Speaker Notes: ${s.speakerNotes || ""}`;
        })
        .join("\n\n");
      const blob = new Blob([md], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "workflow-slides-outline.md";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    el.downloadHtmlBtn.addEventListener("click", () => {
      if (!slides.length) {
        window.AppShell.showToast("Generate a deck first.", "error");
        return;
      }
      const viewerHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Presentation Deck</title><style>body{margin:0;font-family:system-ui;background:#0c0f14;color:#fff;display:grid;place-items:center;min-height:100vh;}.slide{width:90vw;max-width:960px;aspect-ratio:16/9;background:#f7f6f2;color:#0c0f14;border-radius:16px;padding:48px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;}.ctrl{margin-top:16px;display:flex;gap:12px;}button{padding:8px 18px;border-radius:999px;border:none;background:#ff4713;color:#fff;font-weight:700;cursor:pointer;}</style></head><body><div class="slide" id="s"></div><div class="ctrl"><button onclick="go(-1)">Prev</button><span id="c"></span><button onclick="go(1)">Next</button></div><script>const slides=${JSON.stringify(slides).replace(/</g, "\\u003c")};let i=0;function r(){const x=slides[i];document.getElementById('s').innerHTML='<h1>'+x.title+'</h1>'+(x.bullets?'<ul>'+x.bullets.map(b=>'<li>'+b+'</li>').join('')+'</ul>':'');document.getElementById('c').textContent=(i+1)+' / '+slides.length;}function go(d){i=Math.max(0,Math.min(slides.length-1,i+d));r();}document.addEventListener('keydown',e=>{if(e.key==='ArrowRight')go(1);if(e.key==='ArrowLeft')go(-1);});r();<\/script></body></html>`;
      const blob = new Blob([viewerHtml], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "workflow-slides.html";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    el.downloadPptxBtn.addEventListener("click", async () => {
      if (!slides.length) {
        window.AppShell.showToast("Generate a deck first.", "error");
        return;
      }
      if (!window.PptxGenJS) {
        window.AppShell.showToast("PptxGenJS library is still loading.", "error");
        return;
      }

      const pptx = new window.PptxGenJS();
      pptx.layout = "LAYOUT_WIDE";
      const theme = el.themeSelect.value;
      const bg = theme === "obsidian" ? "0C0F14" : theme === "vermilion" ? "FF4713" : "F7F6F2";
      const fg = theme === "alabaster" ? "0C0F14" : "FFFFFF";

      slides.forEach((s) => {
        const slide = pptx.addSlide();
        slide.background = { color: bg };
        slide.addText(s.title, { x: 0.7, y: 0.6, w: 11.5, h: 0.9, fontSize: 28, bold: true, color: fg });

        if (s.bullets && s.bullets.length) {
          slide.addText(
            s.bullets.map((b) => ({ text: b, options: { bullet: true } })),
            { x: 0.8, y: 1.7, w: 11.2, h: 4.5, fontSize: 18, color: fg }
          );
        } else if (s.steps) {
          slide.addText(s.steps.join("  ->  "), { x: 0.8, y: 2.6, w: 11.2, h: 1.2, fontSize: 20, bold: true, color: fg });
        } else if (s.bars) {
          slide.addText(
            s.bars.map((b) => `${b.label}: ${b.value}%`).join("   |   "),
            { x: 0.8, y: 2.6, w: 11.2, h: 1.2, fontSize: 18, color: fg }
          );
        } else if (s.leftPoints) {
          slide.addText(`${s.leftTitle}:\n• ${s.leftPoints.join("\n• ")}`, { x: 0.7, y: 1.7, w: 5.4, h: 4.2, fontSize: 16, color: fg });
          slide.addText(`${s.rightTitle}:\n• ${s.rightPoints.join("\n• ")}`, { x: 6.7, y: 1.7, w: 5.4, h: 4.2, fontSize: 16, color: fg });
        } else if (s.metaLine) {
          slide.addText(s.metaLine, { x: 0.7, y: 2.0, w: 11.5, h: 0.8, fontSize: 16, color: fg });
        }

        if (s.speakerNotes) slide.addNotes(s.speakerNotes);
      });

      await pptx.writeFile({ fileName: "workflow-presentation.pptx" });
      window.AppShell.showToast("Exported .pptx presentation!", "success");
    });
  });
})();
