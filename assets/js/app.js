/**
 * app.js
 * ---------------------------------------------------------------------------
 * Shared Announcement Bar, Sticky Navbar, Live Wallet Sync, Toast Alerts,
 * and localStorage Resume/JD Context Helpers.
 */

(function (global) {
  "use strict";

  const RESUME_CONTEXT_KEY = "prepflow_resume_context_v1";

  const NAV_ITEMS = [
    { href: "index.html", label: "Home", id: "home" },
    { href: "handwriting-studio.html", label: "Handwriting", id: "handwriting" },
    { href: "project-builder.html", label: "Projects", id: "project" },
    { href: "dashboard-builder.html", label: "Dashboard", id: "dashboard" },
    { href: "slides-builder.html", label: "Slides", id: "slides" },
    {
      label: "Editors",
      id: "editors",
      matchIds: ["resume", "word_editor", "pdf_editor", "pdf_tools"],
      children: [
        { href: "resume-editor.html", label: "ATS Resume Builder", id: "resume" },
        { href: "word-editor.html", label: "Browser Word Editor", id: "word_editor" },
        { href: "pdf-editor.html", label: "Interactive PDF Editor", id: "pdf_editor" },
        { href: "pdf-tools.html", label: "PDF Tools", id: "pdf_tools" },
      ],
    },
    {
      label: "Social",
      id: "social_group",
      matchIds: ["social"],
      children: [
        { href: "social-video-editor.html", label: "Social Video Editor", id: "social_video" },
        { href: "image-upscaler.html", label: "Image Upscaler (₹2)", id: "image_upscaler" },
        { href: "video-upscaler.html", label: "Video Upscaler (₹15)", id: "video_upscaler" },
      ],
    },
  ];

  function detectActivePage() {
    const path = (window.location.pathname || "").toLowerCase();
    if (path.includes("handwriting")) return "handwriting";
    if (path.includes("project-builder")) return "project";
    if (path.includes("dashboard-builder")) return "dashboard";
    if (path.includes("slides-builder")) return "slides";
    if (path.includes("resume-editor")) return "resume";
    if (path.includes("word-editor")) return "word_editor";
    if (path.includes("pdf-editor")) return "pdf_editor";
    if (path.includes("pdf-tools")) return "pdf_tools";
    if (
      path.includes("social-video-editor") ||
      path.includes("image-upscaler") ||
      path.includes("video-upscaler")
    ) {
      return "social";
    }
    if (path.includes("wallet")) return "wallet";
    if (path.includes("profile")) return "profile";
    return "home";
  }

  function getProfileInitialsHtml() {
    const profile = global.HandwritingApiSlots ? global.HandwritingApiSlots.getProfile() : null;
    const name = String(profile?.fullName || "").trim();
    if (name) {
      const parts = name.split(/\s+/).filter(Boolean);
      const initials =
        parts.length >= 2
          ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
          : name.slice(0, 2).toUpperCase();
      return `<span>${initials}</span>`;
    }
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`;
  }

  function renderNavbar() {
    const mount = document.getElementById("sharedNavbar");
    if (!mount) return;

    const activeId = detectActivePage();
    const balance = global.HandwritingApiSlots
      ? global.HandwritingApiSlots.getWalletBalance()
      : 50;

    const linksHtml = NAV_ITEMS.map((item) => {
      if (item.children) {
        const isGroupActive = (item.matchIds || []).includes(activeId);
        const subLinks = item.children
          .map((child) => `<a href="${child.href}" class="nav-dropdown-item">${child.label}</a>`)
          .join("");
        return `
          <div class="nav-dropdown">
            <button type="button" class="nav-link nav-dropdown-trigger ${isGroupActive ? "active" : ""}" aria-expanded="false">
              <span>${item.label}</span>
              <span class="nav-caret" aria-hidden="true">&#9662;</span>
            </button>
            <div class="nav-dropdown-menu" role="menu">
              ${subLinks}
            </div>
          </div>
        `;
      }
      const cls = item.id === activeId ? "nav-link active" : "nav-link";
      return `<a href="${item.href}" class="${cls}">${item.label}</a>`;
    }).join("");

    const mobileLinksHtml = NAV_ITEMS.map((item) => {
      if (item.children) {
        const childrenHtml = item.children
          .map((child) => `<a href="${child.href}" class="nav-mobile-sublink">${child.label}</a>`)
          .join("");
        return `
          <div class="nav-mobile-group">
            <div class="nav-mobile-group-title">${item.label}</div>
            ${childrenHtml}
          </div>
        `;
      }
      const cls = item.id === activeId ? "nav-mobile-link active" : "nav-mobile-link";
      return `<a href="${item.href}" class="${cls}">${item.label}</a>`;
    }).join("");

    const announcementItems = [
      "ZERO-STORAGE PRIVACY &middot; RUNS LOCALLY IN BROWSER",
      "HANDWRITING SLABS: 8P ₹10 &middot; 15P ₹19 &middot; 30P ₹35 &middot; 50P ₹59",
      "ALL-SUBJECT PROJECTS: ₹15 &ndash; ₹49",
      "PRESENTATION DECKS: ₹10 (30+ PAID TEMPLATES)",
      "DATA ANALYST DASHBOARD: ₹5",
      "FREE ATS RESUME, WORD &amp; PDF EDITORS (20 FONTS)",
      "60+ PAGE PDF VIEWER &amp; CROSS-PAGE IMAGE DRAG",
      "NEW USER ₹15 FREE TRIAL CREDIT",
    ];
    const announcementGroupHtml = announcementItems
      .map(
        (text) =>
          `<span class="announcement-item"><span class="announcement-dot" aria-hidden="true"></span><span>${text}</span></span>`
      )
      .join("");

    mount.innerHTML = `
      <div class="announcement-bar" aria-label="Platform highlights">
        <div class="announcement-track">
          <div class="announcement-group">${announcementGroupHtml}</div>
          <div class="announcement-group" data-marquee-clone="true" aria-hidden="true">${announcementGroupHtml}</div>
        </div>
      </div>
      <div class="site-nav">
        <div class="nav-inner">
          <a href="index.html" class="nav-brand">
            <span class="nav-logo">WF</span>
            <span>WORKFLOW.</span>
          </a>
          <nav class="nav-links" aria-label="Primary Navigation">
            ${linksHtml}
          </nav>
          <div class="nav-right">
            <a href="wallet.html" class="wallet-pill" title="Pay-As-You-Go Wallet Balance">
              <span class="wallet-dot"></span>
              <span>Balance</span>
              <span class="wallet-amount" id="navWalletAmount">₹${balance}</span>
            </a>
            <a href="checkout.html" class="btn btn-primary btn-sm">Top-Up</a>
            <a href="profile.html" class="profile-icon-btn ${activeId === "profile" ? "active" : ""}" id="navProfileBtn" aria-label="Profile" title="Profile &amp; Preferences">
              ${getProfileInitialsHtml()}
            </a>
            <button type="button" class="nav-hamburger-btn" id="navHamburgerBtn" aria-label="Toggle Menu" aria-expanded="false">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
          </div>
        </div>
        <div class="nav-mobile-drawer" id="navMobileDrawer" hidden>
          ${mobileLinksHtml}
        </div>
      </div>
    `;

    // Wire desktop click dropdowns & mobile hamburger drawer
    mount.querySelectorAll(".nav-dropdown-trigger").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const wrap = btn.closest(".nav-dropdown");
        const isOpen = wrap.classList.contains("is-open");
        mount.querySelectorAll(".nav-dropdown.is-open").forEach((d) => {
          d.classList.remove("is-open");
          const t = d.querySelector(".nav-dropdown-trigger");
          if (t) t.setAttribute("aria-expanded", "false");
        });
        if (!isOpen) {
          wrap.classList.add("is-open");
          btn.setAttribute("aria-expanded", "true");
        }
      });
    });

    const burger = document.getElementById("navHamburgerBtn");
    const drawer = document.getElementById("navMobileDrawer");
    if (burger && drawer) {
      burger.addEventListener("click", () => {
        const nextOpen = drawer.hidden;
        drawer.hidden = !nextOpen;
        burger.setAttribute("aria-expanded", String(nextOpen));
      });
    }

    document.addEventListener("click", (e) => {
      if (!mount.contains(e.target)) {
        mount.querySelectorAll(".nav-dropdown.is-open").forEach((d) => {
          d.classList.remove("is-open");
          const t = d.querySelector(".nav-dropdown-trigger");
          if (t) t.setAttribute("aria-expanded", "false");
        });
      }
    });
  }

  function refreshWallet() {
    const balance = global.HandwritingApiSlots
      ? global.HandwritingApiSlots.getWalletBalance()
      : 50;
    const nextText = `₹${balance}`;

    [document.getElementById("navWalletAmount"), document.getElementById("walletBalanceText")].forEach(
      (el) => {
        if (!el) return;
        const changed = el.textContent && el.textContent !== nextText;
        el.textContent = nextText;
        if (changed) {
          el.classList.remove("is-updated");
          void el.offsetWidth;
          el.classList.add("is-updated");
        }
      }
    );
    return balance;
  }

  let toastTimer = null;
  function showToast(message, type = "info") {
    let toast = document.getElementById("appToastFloat");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "appToastFloat";
      document.body.appendChild(toast);
    }
    toast.className = `toast-float ${type}`;
    toast.innerHTML = `
      <span>${message}</span>
      <button type="button" style="background:none;border:none;color:inherit;font-size:18px;cursor:pointer;line-height:1;" aria-label="Close">&times;</button>
    `;
    toast.querySelector("button").addEventListener("click", () => {
      toast.classList.add("hidden");
    });

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 4500);
  }

  function getResumeContext() {
    try {
      const raw = localStorage.getItem(RESUME_CONTEXT_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      fullName: "",
      targetRole: "Software Engineer",
      skills: "JavaScript, TypeScript, Node.js, SQL, System Design",
      experience: "Built full-stack web apps, optimized REST APIs, and led database indexing improvements.",
      jobDescription: "Looking for a problem solver with strong CS fundamentals, API design, and clean frontend architecture.",
    };
  }

  function saveResumeContext(ctxObj) {
    try {
      localStorage.setItem(RESUME_CONTEXT_KEY, JSON.stringify(ctxObj));
    } catch {
      // ignore
    }
  }

  function initScrollReveal() {
    const targets = document.querySelectorAll(
      ".section-head, .surface-card, .dark-card, .portrait-card, .vermilion-showcase, .control-card, .editor-shell, .ribbon-shell, .member-hero"
    );
    if (!targets.length) return;

    const prefersReduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced || !("IntersectionObserver" in window)) {
      targets.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    targets.forEach((el) => {
      if (!el.closest(".modal-backdrop")) {
        el.setAttribute("data-reveal", "");
      }
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );

    targets.forEach((el) => {
      if (el.hasAttribute("data-reveal")) observer.observe(el);
    });
  }

  function renderFooter() {
    let mount = document.getElementById("sharedFooter");
    if (!mount) {
      // Skip full marketing footer on full-screen document editor toolbars if undesired, or append cleanly
      if (document.body.classList.contains("word-editor-body")) return;
      mount = document.createElement("footer");
      mount.id = "sharedFooter";
      document.body.appendChild(mount);
    }

    mount.className = "wf-footer";
    mount.innerHTML = `
      <div class="container wf-footer-inner">
        <!-- 1. Top 4 Value Cards -->
        <div class="wf-footer-values">
          <div class="wf-val-card">
            <span class="wf-val-icon vermilion" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </span>
            <div>
              <div class="wf-val-title">Zero Server Storage</div>
              <div class="wf-val-sub">100% browser &amp; local-first processing</div>
            </div>
          </div>

          <div class="wf-val-card">
            <span class="wf-val-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
            </span>
            <div>
              <div class="wf-val-title">Pay-As-You-Go Wallet</div>
              <div class="wf-val-sub">Transparent per-use INR credits</div>
            </div>
          </div>

          <div class="wf-val-card">
            <span class="wf-val-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
            </span>
            <div>
              <div class="wf-val-title">Razorpay Checkout</div>
              <div class="wf-val-sub">UPI, cards &amp; instant wallet top-ups</div>
            </div>
          </div>

          <div class="wf-val-card">
            <span class="wf-val-icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
            </span>
            <div>
              <div class="wf-val-title">Creator &amp; Study Suite</div>
              <div class="wf-val-sub">Notes, projects, editors &amp; upscalers</div>
            </div>
          </div>
        </div>

        <!-- 2. Newsletter / Release Banner (WORKFLOW. CLUB) -->
        <div class="wf-club-banner">
          <div class="wf-club-copy">
            <div class="wf-club-eyebrow">WORKFLOW. CLUB</div>
            <h2 class="wf-club-title">Get first dibs on new tools &amp; updates</h2>
            <p class="wf-club-sub">Fresh templates, feature drops, and release notes straight to your inbox.</p>
          </div>
          <form class="wf-club-form" id="wfNewsletterForm" novalidate>
            <input type="email" id="wfNewsletterEmail" class="wf-club-input" placeholder="Enter your email" aria-label="Email for WORKFLOW. Club updates" required />
            <button type="submit" class="wf-club-btn" id="wfNewsletterSubmit">Join</button>
          </form>
        </div>
        <div id="wfNewsletterStatus" class="wf-club-status" aria-live="polite"></div>

        <!-- 3. Brand Info + 4 Link Columns -->
        <div class="wf-footer-cols">
          <div class="wf-footer-brand">
            <a href="index.html" class="wf-brand-lockup">
              <span class="wf-brand-box">WF</span>
              <span>WORKFLOW.</span>
            </a>
            <p class="wf-brand-desc">
              Local-first study &amp; creator workspace for handwritten notes, projects, decks, and browser media tools.
            </p>
            <a href="mailto:hello@workflow.app" class="wf-brand-email">hello@workflow.app</a>
          </div>

          <div class="wf-link-col">
            <div class="wf-col-head"><span class="wf-col-dot"></span><span>Studios</span></div>
            <a href="handwriting-studio.html">Handwriting Studio</a>
            <a href="project-builder.html">Project Builder</a>
            <a href="dashboard-builder.html">Dashboard Builder</a>
            <a href="slides-builder.html">Slides Builder</a>
          </div>

          <div class="wf-link-col">
            <div class="wf-col-head"><span class="wf-col-dot"></span><span>Editors &amp; Upscalers</span></div>
            <a href="social-video-editor.html">Social Video Editor</a>
            <a href="image-upscaler.html">Image Upscaler (₹2)</a>
            <a href="video-upscaler.html">Video Upscaler (₹15)</a>
            <a href="word-editor.html">PDF &amp; Word Editors</a>
          </div>

          <div class="wf-link-col">
            <div class="wf-col-head"><span class="wf-col-dot"></span><span>Wallet</span></div>
            <a href="wallet.html">Wallet Balance</a>
            <a href="wallet.html#topupPacks">Top-Up Credits</a>
            <a href="checkout.html">Checkout</a>
            <a href="wallet.html#walletTxList">Activity Log</a>
          </div>

          <div class="wf-link-col">
            <div class="wf-col-head"><span class="wf-col-dot"></span><span>Legal</span></div>
            <a href="terms-of-service.html">Terms of Service</a>
            <a href="privacy-policy.html">Privacy Policy</a>
            <a href="refund-policy.html">Refund &amp; Usage Policy</a>
          </div>
        </div>

        <!-- 4. Giant Ghost Watermark (Edge-fitted SVG, zero horizontal clipping) -->
        <div class="wf-ghost-watermark" aria-hidden="true">
          <svg viewBox="0 0 1200 180" width="100%" height="auto" style="display:block;max-width:100%;overflow:visible;" role="presentation">
            <text
              x="600"
              y="142"
              text-anchor="middle"
              textLength="1140"
              lengthAdjust="spacingAndGlyphs"
              fill="none"
              stroke="rgba(247, 246, 242, 0.14)"
              stroke-width="2"
              font-family="Syne, Space Grotesk, sans-serif"
              font-size="148"
              font-weight="800"
            >WORKFLOW</text>
          </svg>
        </div>

        <!-- 5. Bottom Strip -->
        <div class="wf-footer-bottom">
          <span>&copy; 2026 WORKFLOW.</span>
          <span class="wf-locale-pill">View as: &#127470;&#127475; India &middot; English</span>
        </div>
      </div>
    `;

    const form = document.getElementById("wfNewsletterForm");
    const input = document.getElementById("wfNewsletterEmail");
    const status = document.getElementById("wfNewsletterStatus");
    if (form && input) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = input.value.trim();
        let res = { ok: false, error: "Please enter a valid email address." };
        if (global.HandwritingApiSlots && global.HandwritingApiSlots.subscribeNewsletter) {
          // // [API_SLOT: POST /api/newsletter/subscribe]
          res = await global.HandwritingApiSlots.subscribeNewsletter(email);
        }
        if (status) {
          status.textContent = res.ok ? res.message : res.error;
          status.style.color = res.ok ? "#4ade80" : "#ff8b5e";
        }
        if (res.ok) {
          input.value = "";
          showToast(res.message, "success");
        } else {
          showToast(res.error, "error");
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderNavbar();
    renderFooter();
    refreshWallet();
    initScrollReveal();
  });

  function refreshProfileIcon() {
    const btn = document.getElementById("navProfileBtn");
    if (btn) btn.innerHTML = getProfileInitialsHtml();
  }

  global.AppShell = {
    refreshWallet,
    refreshProfileIcon,
    showToast,
    getResumeContext,
    saveResumeContext,
  };
})(window);
