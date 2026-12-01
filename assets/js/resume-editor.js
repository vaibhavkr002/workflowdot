/**
 * resume-editor.js
 * ---------------------------------------------------------------------------
 * Comprehensive Single-Column ATS Resume Builder with localStorage
 * persistence, dynamic Experience/Projects repeaters, live client-side
 * ATS Keyword Overlap Checker, Reset Sample, and Print/PDF export.
 */

(function () {
  "use strict";

  const FULL_RESUME_KEY = "prepflow_ats_resume_full_v1";

  const DEFAULT_DATA = {
    fullName: "Aarav Sharma",
    targetRole: "Software Engineer",
    location: "Bengaluru, India",
    email: "aarav.sharma@email.com",
    phone: "+91 98765 43210",
    links: "linkedin.com/in/aarav · github.com/aarav",
    summary:
      "Detail-oriented Computer Science graduate with hands-on experience building full-stack web applications, REST APIs, and SQL-backed systems. Focused on clean architecture, performance tuning, and automated testing.",
    eduDegree: "B.Tech in Computer Science & Engineering",
    eduInst: "National Institute of Technology",
    eduPeriod: "2022 – 2026",
    eduScore: "8.7 CGPA",
    experiences: [
      {
        role: "Software Engineering Intern",
        org: "FinTech Labs",
        duration: "May 2025 – Aug 2025",
        bullets:
          "Built RESTful API endpoints in Node.js reducing p95 response latency by 28%.\nIndexed PostgreSQL reporting tables cutting weekly query runtime from 4.2s to 0.6s.",
      },
    ],
    projects: [
      {
        title: "WORKFLOW Document & Analytics Suite",
        stack: "HTML5 Canvas, Vanilla JS, pdf-lib, JSZip",
        bullets:
          "Engineered a zero-storage browser PDF/DOCX generator supporting 50-page exports.\nImplemented client-side CSV analytics with interactive Canvas charts and sortable tables.",
      },
    ],
    techSkills: "JavaScript, TypeScript, Python, SQL, HTML5, CSS3",
    toolsFrameworks: "Node.js, Express, PostgreSQL, Git, Docker, REST APIs",
    certifications: "AWS Cloud Practitioner, SQL (Advanced)",
    jobDescription:
      "Seeking a Software Engineer skilled in JavaScript, TypeScript, Node.js, SQL, PostgreSQL, REST APIs, and clean frontend architecture with strong problem-solving.",
  };

  let state = JSON.parse(JSON.stringify(DEFAULT_DATA));

  const el = {
    fullName: document.getElementById("resFullName"),
    role: document.getElementById("resRole"),
    location: document.getElementById("resLocation"),
    email: document.getElementById("resEmail"),
    phone: document.getElementById("resPhone"),
    links: document.getElementById("resLinks"),
    summary: document.getElementById("resSummary"),
    eduDegree: document.getElementById("resEduDegree"),
    eduInst: document.getElementById("resEduInst"),
    eduPeriod: document.getElementById("resEduPeriod"),
    eduScore: document.getElementById("resEduScore"),
    techSkills: document.getElementById("resTechSkills"),
    tools: document.getElementById("resTools"),
    certs: document.getElementById("resCerts"),
    jd: document.getElementById("resJd"),

    expListContainer: document.getElementById("expListContainer"),
    projListContainer: document.getElementById("projListContainer"),
    addExpBtn: document.getElementById("addExpBtn"),
    addProjBtn: document.getElementById("addProjBtn"),
    saveBtn: document.getElementById("saveResumeCtxBtn"),
    resetBtn: document.getElementById("resetResumeBtn"),
    printBtn: document.getElementById("printResumeBtn"),

    atsMatchPct: document.getElementById("atsMatchPct"),
    atsMeterFill: document.getElementById("atsMeterFill"),
    atsKwPills: document.getElementById("atsKwPills"),

    prevName: document.getElementById("prevName"),
    prevRole: document.getElementById("prevRole"),
    prevContactLine: document.getElementById("prevContactLine"),
    prevSummary: document.getElementById("prevSummary"),
    prevSummaryBlock: document.getElementById("prevSummaryBlock"),
    prevExpList: document.getElementById("prevExpList"),
    prevExpBlock: document.getElementById("prevExpBlock"),
    prevProjList: document.getElementById("prevProjList"),
    prevProjBlock: document.getElementById("prevProjBlock"),
    prevEduContent: document.getElementById("prevEduContent"),
    prevEduBlock: document.getElementById("prevEduBlock"),
    prevSkillsContent: document.getElementById("prevSkillsContent"),
    prevSkillsBlock: document.getElementById("prevSkillsBlock"),
  };

  function syncInputsFromState() {
    el.fullName.value = state.fullName || "";
    el.role.value = state.targetRole || "";
    el.location.value = state.location || "";
    el.email.value = state.email || "";
    el.phone.value = state.phone || "";
    el.links.value = state.links || "";
    el.summary.value = state.summary || "";
    el.eduDegree.value = state.eduDegree || "";
    el.eduInst.value = state.eduInst || "";
    el.eduPeriod.value = state.eduPeriod || "";
    el.eduScore.value = state.eduScore || "";
    el.techSkills.value = state.techSkills || "";
    el.tools.value = state.toolsFrameworks || "";
    el.certs.value = state.certifications || "";
    el.jd.value = state.jobDescription || "";
  }

  function readInputsToState() {
    state.fullName = el.fullName.value.trim();
    state.targetRole = el.role.value.trim();
    state.location = el.location.value.trim();
    state.email = el.email.value.trim();
    state.phone = el.phone.value.trim();
    state.links = el.links.value.trim();
    state.summary = el.summary.value.trim();
    state.eduDegree = el.eduDegree.value.trim();
    state.eduInst = el.eduInst.value.trim();
    state.eduPeriod = el.eduPeriod.value.trim();
    state.eduScore = el.eduScore.value.trim();
    state.techSkills = el.techSkills.value.trim();
    state.toolsFrameworks = el.tools.value.trim();
    state.certifications = el.certs.value.trim();
    state.jobDescription = el.jd.value.trim();
  }

  function renderRepeaters() {
    el.expListContainer.innerHTML = "";
    state.experiences.forEach((exp, idx) => {
      const box = document.createElement("div");
      box.className = "repeater-item";
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:12px;">Experience #${idx + 1}</strong>
          <button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px;font-size:11px;color:#e11d48;" data-del-exp="${idx}">Remove</button>
        </div>
        <div class="grid-2" style="gap:8px;">
          <input type="text" placeholder="Role" value="${exp.role || ""}" data-exp-field="role" data-idx="${idx}" />
          <input type="text" placeholder="Organization" value="${exp.org || ""}" data-exp-field="org" data-idx="${idx}" />
        </div>
        <input type="text" placeholder="Duration (e.g., May 2025 – Aug 2025)" value="${exp.duration || ""}" data-exp-field="duration" data-idx="${idx}" />
        <textarea rows="3" placeholder="Action-oriented bullets (one per line)..." data-exp-field="bullets" data-idx="${idx}">${exp.bullets || ""}</textarea>
      `;
      el.expListContainer.appendChild(box);
    });

    el.projListContainer.innerHTML = "";
    state.projects.forEach((proj, idx) => {
      const box = document.createElement("div");
      box.className = "repeater-item";
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:12px;">Project #${idx + 1}</strong>
          <button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px;font-size:11px;color:#e11d48;" data-del-proj="${idx}">Remove</button>
        </div>
        <div class="grid-2" style="gap:8px;">
          <input type="text" placeholder="Project Title" value="${proj.title || ""}" data-proj-field="title" data-idx="${idx}" />
          <input type="text" placeholder="Tech Stack / Tools" value="${proj.stack || ""}" data-proj-field="stack" data-idx="${idx}" />
        </div>
        <textarea rows="3" placeholder="Concise outcome bullets (one per line)..." data-proj-field="bullets" data-idx="${idx}">${proj.bullets || ""}</textarea>
      `;
      el.projListContainer.appendChild(box);
    });
  }

  function updateAtsMatcher() {
    const jdText = (state.jobDescription || "").toLowerCase();
    const stopWords = new Set(["seeking", "with", "and", "the", "for", "that", "this", "from", "into", "clean", "strong", "role", "looking", "experience", "skilled", "using"]);
    const rawTokens = jdText.match(/[a-z0-9.+#/-]{3,}/g) || [];
    const uniqueKeywords = Array.from(new Set(rawTokens.filter((t) => !stopWords.has(t)))).slice(0, 14);

    if (!uniqueKeywords.length) {
      el.atsMatchPct.textContent = "—";
      el.atsMeterFill.style.width = "0%";
      el.atsKwPills.innerHTML = `<span style="font-size:11.5px;color:#64748b;">Paste a Target JD above to see live keyword overlap.</span>`;
      return;
    }

    const resumeCorpus = [
      state.targetRole,
      state.summary,
      state.techSkills,
      state.toolsFrameworks,
      state.certifications,
      ...state.experiences.map((e) => `${e.role} ${e.bullets}`),
      ...state.projects.map((p) => `${p.title} ${p.stack} ${p.bullets}`),
    ]
      .join(" ")
      .toLowerCase();

    let hits = 0;
    const pillsHtml = uniqueKeywords
      .map((kw) => {
        const matched = resumeCorpus.includes(kw);
        if (matched) hits += 1;
        return `<span class="kw-pill ${matched ? "kw-hit" : "kw-miss"}">${matched ? "✓" : "+"} ${kw}</span>`;
      })
      .join("");

    const pct = Math.round((hits / uniqueKeywords.length) * 100);
    el.atsMatchPct.textContent = `${pct}% (${hits}/${uniqueKeywords.length})`;
    el.atsMeterFill.style.width = `${pct}%`;
    el.atsKwPills.innerHTML = pillsHtml;
  }

  function renderPreview() {
    readInputsToState();

    el.prevName.textContent = state.fullName || "Your Name";
    el.prevRole.textContent = state.targetRole || "Target Role";
    const contactParts = [state.location, state.email, state.phone, state.links].filter(Boolean);
    el.prevContactLine.textContent = contactParts.join("  |  ");

    el.prevSummaryBlock.classList.toggle("hidden", !state.summary);
    el.prevSummary.textContent = state.summary;

    // Experience
    el.prevExpBlock.classList.toggle("hidden", state.experiences.length === 0);
    el.prevExpList.innerHTML = state.experiences
      .map((e) => {
        const bullets = (e.bullets || "")
          .split(/\r?\n/)
          .map((b) => b.trim())
          .filter(Boolean)
          .map((b) => `<li>${b}</li>`)
          .join("");
        return `
          <div>
            <div class="ats-entry-head">
              <strong>${e.role || "Role"}${e.org ? ` — ${e.org}` : ""}</strong>
              <span style="font-size:12px;color:#475569;">${e.duration || ""}</span>
            </div>
            ${bullets ? `<ul class="ats-bullets">${bullets}</ul>` : ""}
          </div>
        `;
      })
      .join("");

    // Projects
    el.prevProjBlock.classList.toggle("hidden", state.projects.length === 0);
    el.prevProjList.innerHTML = state.projects
      .map((p) => {
        const bullets = (p.bullets || "")
          .split(/\r?\n/)
          .map((b) => b.trim())
          .filter(Boolean)
          .map((b) => `<li>${b}</li>`)
          .join("");
        return `
          <div>
            <div class="ats-entry-head">
              <strong>${p.title || "Project Title"}</strong>
              <span style="font-size:11.5px;color:#475569;">${p.stack || ""}</span>
            </div>
            ${bullets ? `<ul class="ats-bullets">${bullets}</ul>` : ""}
          </div>
        `;
      })
      .join("");

    // Education
    const hasEdu = Boolean(state.eduDegree || state.eduInst);
    el.prevEduBlock.classList.toggle("hidden", !hasEdu);
    el.prevEduContent.innerHTML = `
      <div class="ats-entry-head" style="margin-top:4px;">
        <strong>${state.eduDegree || ""}${state.eduInst ? ` — ${state.eduInst}` : ""}</strong>
        <span style="font-size:12px;color:#475569;">${[state.eduPeriod, state.eduScore].filter(Boolean).join(" · ")}</span>
      </div>
    `;

    // Skills
    const skillLines = [];
    if (state.techSkills) skillLines.push(`<div><strong>Core Skills:</strong> ${state.techSkills}</div>`);
    if (state.toolsFrameworks) skillLines.push(`<div><strong>Tools &amp; Frameworks:</strong> ${state.toolsFrameworks}</div>`);
    if (state.certifications) skillLines.push(`<div><strong>Certifications:</strong> ${state.certifications}</div>`);
    el.prevSkillsBlock.classList.toggle("hidden", skillLines.length === 0);
    el.prevSkillsContent.innerHTML = skillLines.join("");

    updateAtsMatcher();
  }

  function saveAllToStorage(showNotification = true) {
    readInputsToState();
    try {
      localStorage.setItem(FULL_RESUME_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
    window.AppShell.saveResumeContext({
      fullName: state.fullName,
      targetRole: state.targetRole,
      skills: [state.techSkills, state.toolsFrameworks].filter(Boolean).join(", "),
      experience: state.experiences.map((e) => e.bullets).join("\n"),
      jobDescription: state.jobDescription,
    });
    if (showNotification) {
      window.AppShell.showToast("ATS Resume saved to localStorage!", "success");
    }
  }

  function loadSavedOrDefault() {
    try {
      const raw = localStorage.getItem(FULL_RESUME_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = { ...JSON.parse(JSON.stringify(DEFAULT_DATA)), ...parsed };
      }
    } catch {
      state = JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
    syncInputsFromState();
    renderRepeaters();
    renderPreview();
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadSavedOrDefault();

    [
      el.fullName, el.role, el.location, el.email, el.phone, el.links,
      el.summary, el.eduDegree, el.eduInst, el.eduPeriod, el.eduScore,
      el.techSkills, el.tools, el.certs, el.jd,
    ].forEach((inp) => {
      inp.addEventListener("input", () => {
        renderPreview();
        saveAllToStorage(false);
      });
    });

    el.expListContainer.addEventListener("input", (e) => {
      const idx = e.target.dataset.idx;
      const field = e.target.dataset.expField;
      if (idx === undefined || !field) return;
      state.experiences[Number(idx)][field] = e.target.value;
      renderPreview();
      saveAllToStorage(false);
    });

    el.expListContainer.addEventListener("click", (e) => {
      const del = e.target.dataset.delExp;
      if (del === undefined) return;
      state.experiences.splice(Number(del), 1);
      renderRepeaters();
      renderPreview();
      saveAllToStorage(false);
    });

    el.projListContainer.addEventListener("input", (e) => {
      const idx = e.target.dataset.idx;
      const field = e.target.dataset.projField;
      if (idx === undefined || !field) return;
      state.projects[Number(idx)][field] = e.target.value;
      renderPreview();
      saveAllToStorage(false);
    });

    el.projListContainer.addEventListener("click", (e) => {
      const del = e.target.dataset.delProj;
      if (del === undefined) return;
      state.projects.splice(Number(del), 1);
      renderRepeaters();
      renderPreview();
      saveAllToStorage(false);
    });

    el.addExpBtn.addEventListener("click", () => {
      state.experiences.push({ role: "", org: "", duration: "", bullets: "" });
      renderRepeaters();
      renderPreview();
    });

    el.addProjBtn.addEventListener("click", () => {
      state.projects.push({ title: "", stack: "", bullets: "" });
      renderRepeaters();
      renderPreview();
    });

    el.saveBtn.addEventListener("click", () => saveAllToStorage(true));

    el.resetBtn.addEventListener("click", () => {
      state = JSON.parse(JSON.stringify(DEFAULT_DATA));
      syncInputsFromState();
      renderRepeaters();
      renderPreview();
      saveAllToStorage(false);
      window.AppShell.showToast("Reset to sample ATS resume.", "info");
    });

    el.printBtn.addEventListener("click", () => {
      saveAllToStorage(false);
      window.print();
    });
  });
})();
