/**
 * api-slots.js
 * ---------------------------------------------------------------------------
 * Zero-Storage & Clean API Slot Stubs for:
 *   - // [API_SLOT: POST /api/assignment/generate]
 *   - // [API_SLOT: POST /api/wallet/deduct]
 *   - // [API_SLOT: POST /api/wallet/upgrade-slab]
 *
 * All external AI/backend/payment calls are isolated here with realistic
 * client-side mocks so the studio works offline without API keys or a DB.
 */

(function (global) {
  "use strict";

  const WALLET_STORAGE_KEY = "hw_studio_demo_wallet_v1";
  const DEFAULT_WALLET_BALANCE = 50;

  const SLAB_CONFIG = {
    8: { pages: 8, price: 10, label: "Slab A", wordBudget: "~700 words", targetParagraphs: 12 },
    15: { pages: 15, price: 19, label: "Slab B", wordBudget: "~1,300 words", targetParagraphs: 22 },
    30: { pages: 30, price: 35, label: "Slab C", wordBudget: "~2,500 words", targetParagraphs: 38 },
    50: { pages: 50, price: 59, label: "Slab D (Max)", wordBudget: "~3,800 words", targetParagraphs: 56 },
  };

  function getWalletBalance() {
    try {
      const raw = localStorage.getItem(WALLET_STORAGE_KEY);
      if (raw === null) {
        localStorage.setItem(WALLET_STORAGE_KEY, String(DEFAULT_WALLET_BALANCE));
        return DEFAULT_WALLET_BALANCE;
      }
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : DEFAULT_WALLET_BALANCE;
    } catch {
      return DEFAULT_WALLET_BALANCE;
    }
  }

  function setWalletBalance(amount) {
    const safeAmount = Math.max(0, Math.round(amount));
    try {
      localStorage.setItem(WALLET_STORAGE_KEY, String(safeAmount));
      localStorage.setItem("prepflow_balance", String(safeAmount));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
    return safeAmount;
  }

  /**
   * Demo helper to top up ₹50 for testing.
   */
  function topUpDemoWallet(amount = 50) {
    const next = getWalletBalance() + amount;
    return setWalletBalance(next);
  }

  // [API_SLOT: POST /api/wallet/deduct]
  async function deductWallet({ slabPages }) {
    const slab = SLAB_CONFIG[slabPages];
    if (!slab) {
      return { ok: false, error: "Invalid page slab selected.", balance: getWalletBalance() };
    }

    const current = getWalletBalance();
    if (current < slab.price) {
      return {
        ok: false,
        code: "INSUFFICIENT_BALANCE",
        error: `Insufficient wallet balance (₹${current} available, ₹${slab.price} required for ${slab.pages} pages).`,
        balance: current,
        required: slab.price,
      };
    }

    const updated = setWalletBalance(current - slab.price);
    recordTransaction("debit", `Handwriting Slab (${slab.pages} Pages)`, slab.price);
    return {
      ok: true,
      charged: slab.price,
      balance: updated,
      slabPages: slab.pages,
    };
  }

  // [API_SLOT: POST /api/wallet/upgrade-slab]
  async function upgradeSlab({ fromSlabPages, toSlabPages }) {
    const fromSlab = SLAB_CONFIG[fromSlabPages];
    const toSlab = SLAB_CONFIG[toSlabPages];

    if (!fromSlab || !toSlab || toSlab.pages <= fromSlab.pages) {
      return { ok: false, error: "Invalid slab upgrade target.", balance: getWalletBalance() };
    }

    const deltaCost = Math.max(0, toSlab.price - fromSlab.price);
    const current = getWalletBalance();

    if (current < deltaCost) {
      return {
        ok: false,
        code: "INSUFFICIENT_BALANCE",
        error: `Need ₹${deltaCost} to upgrade from ${fromSlab.pages} to ${toSlab.pages} pages (Balance: ₹${current}).`,
        balance: current,
        required: deltaCost,
      };
    }

    const updated = setWalletBalance(current - deltaCost);
    recordTransaction("debit", `Slab Upgrade (${fromSlab.pages} → ${toSlab.pages} Pages)`, deltaCost);
    return {
      ok: true,
      fromSlabPages: fromSlab.pages,
      toSlabPages: toSlab.pages,
      deltaPaid: deltaCost,
      balance: updated,
    };
  }

  /**
   * Parses user prompt text into structured blocks:
   *  - heading
   *  - paragraph
   *  - flow  ([FLOW: A -> B -> C])
   *  - chart ([CHART: Title | L1:V1, L2:V2])
   */
  function parsePromptToBlocks(topicText) {
    const lines = String(topicText || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const blocks = [];

    for (const line of lines) {
      const flowMatch = line.match(/^\[FLOW:\s*(.+?)\]$/i);
      if (flowMatch) {
        const steps = flowMatch[1]
          .split(/\s*->\s*/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (steps.length >= 2) {
          blocks.push({ type: "flow", title: "Process Flowchart", steps });
        }
        continue;
      }

      const chartMatch = line.match(/^\[CHART:\s*(.+?)\]$/i);
      if (chartMatch) {
        const parts = chartMatch[1].split("|");
        const title = (parts[0] || "Comparison Chart").trim();
        const rawPairs = (parts[1] || "").split(",");
        const data = rawPairs
          .map((pair) => {
            const [label, val] = pair.split(":").map((x) => x.trim());
            const num = Number(val);
            if (!label || !Number.isFinite(num)) return null;
            return { label, value: num };
          })
          .filter(Boolean);

        if (data.length > 0) {
          blocks.push({ type: "chart", title, data });
        }
        continue;
      }

      const tableMatch = line.match(/^\[TABLE:\s*(.+?)\]$/i);
      if (tableMatch) {
        const parts = tableMatch[1].split("||");
        const headers = (parts[0] || "Column 1 | Column 2")
          .split("|")
          .map((h) => h.trim())
          .filter(Boolean);
        const rows = (parts[1] || "")
          .split(",")
          .map((r) =>
            r
              .split("|")
              .map((c) => c.trim())
              .filter(Boolean)
          )
          .filter((r) => r.length > 0);
        if (headers.length > 0 && rows.length > 0) {
          blocks.push({ type: "table", headers, rows });
        }
        continue;
      }

      const boxMatch = line.match(/^\[BOX:\s*(.+?)\]$/i);
      if (boxMatch) {
        blocks.push({ type: "box", text: boxMatch[1].trim() });
        continue;
      }

      if (line.startsWith("#") || /^[0-9]+\.\s+[A-Z]/.test(line) || line.endsWith(":")) {
        blocks.push({
          type: "heading",
          text: line.replace(/^#+\s*/, "").replace(/:$/, ""),
        });
      } else {
        blocks.push({ type: "paragraph", text: line });
      }
    }

    return blocks;
  }

  /**
   * Builds realistic academic expansion blocks when the user enters a short
   * prompt so the preview demonstrates multi-page handwritten notes, flowcharts,
   * and charts without requiring an external LLM key.
   */
  function buildAcademicExpansion(topicSummary, subjectName, slabPages) {
    const subject = subjectName || "Core Engineering";
    const cleanTopic = (topicSummary || "Structured Study Notes").slice(0, 80);

    const baseSections = [
      {
        heading: `1. Introduction & Conceptual Overview`,
        body: `${cleanTopic} forms a foundational pillar in ${subject}. In academic and practical systems, understanding the underlying architecture helps balance throughput, latency, memory overhead, and fault tolerance across real-world workloads.`,
      },
      {
        heading: `2. Core Architecture & Execution Pipeline`,
        body: `Every stage of the pipeline transforms raw inputs into deterministic outputs. By isolating responsibilities into modular layers, engineers can reason about correctness, debug bottlenecks, and scale individual components independently.`,
      },
      {
        type: "flow",
        title: `${subject} Execution Flow`,
        steps: ["Input & Validation", "Core Processing", "Resource Scheduling", "Verification & Output"],
      },
      {
        heading: `3. Comparative Performance Analysis`,
        body: `Empirical benchmarks demonstrate how algorithmic choices directly affect response time and utilization. While naive strategies optimize for implementation simplicity, adaptive approaches maintain steady efficiency under heavy contention.`,
      },
      {
        type: "chart",
        title: "Efficiency & Throughput Comparison (%)",
        data: [
          { label: "Baseline", value: 48 },
          { label: "FIFO", value: 62 },
          { label: "Priority", value: 78 },
          { label: "Adaptive", value: 92 },
        ],
      },
      {
        heading: `4. Key Advantages & Trade-Offs`,
        body: `1) Predictable behavior under normal load. 2) Clean separation between control plane and data plane. 3) Trade-off: additional metadata tracking introduces minor memory overhead that is outweighed by reduced tail latency.`,
      },
      {
        heading: `5. Edge Cases & Fault Handling`,
        body: `When contention spikes or partial failures occur, fallback guards prevent cascading degradation. Timeouts, bounded queues, and idempotent retries ensure consistent state recovery without manual intervention.`,
      },
      {
        heading: `6. Summary & Exam Key Takeaways`,
        body: `In conclusion, mastering ${cleanTopic} requires connecting theoretical invariants with measurable system metrics. Always justify design choices using time complexity, space bounds, and workload characteristics.`,
      },
    ];

    // Add extra deep-dive sections for larger prompts/slabs so users can test
    // multi-page rendering and page-slab locking.
    const extraModules = [
      {
        heading: `7. Mathematical Formulation & Complexity`,
        body: `Let N denote the number of active tasks and M represent available execution slots. The amortized scheduling overhead remains O(log N) when backed by a balanced priority heap, while space complexity stays bounded at O(N + M).`,
      },
      {
        type: "flow",
        title: "Fault Recovery & Rollback State Machine",
        steps: ["Detect Anomaly", "Isolate Node", "Replay Journal", "Resume Normal Ops"],
      },
      {
        heading: `8. Case Study: Production Workload Behavior`,
        body: `In a high-concurrency environment serving thousands of requests per second, batching small operations reduces context-switch penalties by up to 35%. Monitoring queue depth provides an early warning signal before saturation.`,
      },
      {
        type: "chart",
        title: "Latency Reduction Across Optimizations (ms)",
        data: [
          { label: "Unoptimized", value: 94 },
          { label: "Cached", value: 61 },
          { label: "Batched", value: 38 },
          { label: "Tuned", value: 22 },
        ],
      },
      {
        heading: `9. Security & Integrity Considerations`,
        body: `Validating boundaries at every interface prevents malformed inputs from corrupting internal tables. Principle of least privilege and strict bounds checking remain essential even in internal academic prototypes.`,
      },
      {
        heading: `10. Practical Implementation Checklist`,
        body: `Before finalizing any implementation: verify boundary conditions, benchmark with realistic distributions, profile memory allocations, and document assumptions clearly for peer review.`,
      },
    ];

    const combined = [...baseSections];
    if (slabPages >= 15 || topicSummary.length > 260) {
      combined.push(...extraModules);
    }
    if (slabPages >= 30) {
      combined.push(
        ...extraModules.map((m) =>
          m.heading
            ? { ...m, heading: m.heading.replace(/^[0-9]+\./, "Extended.") }
            : m
        )
      );
    }

    const out = [];
    for (const item of combined) {
      if (item.type === "flow" || item.type === "chart") {
        out.push(item);
      } else {
        out.push({ type: "heading", text: item.heading });
        out.push({ type: "paragraph", text: item.body });
      }
    }
    return out;
  }

  // [API_SLOT: POST /api/assignment/generate]
  async function generateAssignment({ slabPages, topic, headerInfo, styleOptions }) {
    const slab = SLAB_CONFIG[slabPages] || SLAB_CONFIG[8];
    const trimmedTopic = String(topic || "").trim();

    const parsedUserBlocks = parsePromptToBlocks(trimmedTopic);
    const hasStructuredDirectives = parsedUserBlocks.some(
      (b) => b.type === "flow" || b.type === "chart"
    );

    let blocks = [];

    if (parsedUserBlocks.length >= 6 && hasStructuredDirectives) {
      // User provided rich structured notes/directives directly
      blocks = parsedUserBlocks;
    } else {
      const firstLine = trimmedTopic.split(/\r?\n/)[0] || "Assignment Notes";
      const expansion = buildAcademicExpansion(
        firstLine,
        headerInfo?.subject || "",
        slab.pages
      );
      blocks = [...parsedUserBlocks, ...expansion];
    }

    return {
      ok: true,
      slabPages: slab.pages,
      wordBudget: slab.wordBudget,
      generatedAt: new Date().toISOString(),
      styleApplied: styleOptions?.stylePreset || "neat",
      blocks,
    };
  }

  const TX_STORAGE_KEY = "prepflow_wallet_tx_v1";

  function recordTransaction(type, label, amount) {
    try {
      const list = getWalletTransactions();
      list.unshift({
        id: "tx_" + Date.now(),
        type, // "debit" | "credit"
        label,
        amount,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
      const trimmed = list.slice(0, 20);
      localStorage.setItem(TX_STORAGE_KEY, JSON.stringify(trimmed));
      localStorage.setItem("prepflow_activity_log", JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }

  function getWalletTransactions() {
    try {
      const raw = localStorage.getItem(TX_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function deductMinuteCharge({ ratePerMin, label }) {
    const current = getWalletBalance();
    if (current < ratePerMin) {
      return {
        ok: false,
        code: "INSUFFICIENT_BALANCE",
        balance: current,
        error: `Balance exhausted (₹${current}). Top up to continue ${label}.`,
      };
    }
    const updated = setWalletBalance(current - ratePerMin);
    recordTransaction("debit", label, ratePerMin);
    return { ok: true, charged: ratePerMin, balance: updated };
  }

  // [API_SLOT: POST /api/ask]
  async function askCopilot({ question, role, company, resumeContext }) {
    const q = String(question || "").trim();
    const targetRole = role || resumeContext?.targetRole || "Software Engineer";
    const comp = company || "the team";
    const skills = resumeContext?.skills || "system design, APIs, and problem solving";

    // Realistic structured mock response: Buying Time + 1-Line Hook + 3 Bullets
    const lower = q.toLowerCase();
    let hook = `I approach this by connecting ${skills.split(",")[0].trim()} fundamentals directly to measurable production impact.`;
    let bullets = [
      `Context: Clarify constraints first (scale, latency, or edge cases) before locking the architecture for ${comp}.`,
      `Execution: In my prior work as a ${targetRole}, I broke similar problems into testable modules and benchmarked bottlenecks.`,
      `Outcome: Kept complexity predictable while improving reliability and team maintainability.`,
    ];

    if (lower.includes("scale") || lower.includes("system") || lower.includes("design")) {
      hook = "I start with traffic/storage estimates, then separate stateless compute from a partitioned data layer.";
      bullets = [
        "Read/Write Path: Introduce a CDN + Redis cache-aside layer for hot reads, and async queues for spiky writes.",
        "Bottlenecks: Partition data by tenant/key to avoid hot shards and add idempotency keys on retries.",
        "Observability: Track p95 latency, queue depth, and error budgets to trigger graceful degradation early.",
      ];
    } else if (lower.includes("conflict") || lower.includes("challenge") || lower.includes("disagree")) {
      hook = "I align on shared metrics first so the discussion shifts from personal preference to trade-offs.";
      bullets = [
        "Situation: We had competing proposals on shipping speed vs. schema flexibility under a tight deadline.",
        "Action: I ran a 30-minute spike comparing both options against latency and rollback risk.",
        "Result: Both sides agreed on a phased rollout that hit the launch date with zero regressions.",
      ];
    }

    return {
      ok: true,
      buyingTime: `That's a great question—let me structure my answer around ${comp}'s scale and the core trade-offs.`,
      hook,
      bullets,
      answeredAt: new Date().toISOString(),
    };
  }

  // [API_SLOT: POST /api/session/sync]
  async function syncCopilotSession({ elapsedSeconds, ratePerMin, status }) {
    return {
      ok: true,
      syncedAt: new Date().toISOString(),
      elapsedSeconds,
      ratePerMin,
      status,
      balance: getWalletBalance(),
    };
  }

  // [API_SLOT: POST /api/mock/turn]
  async function mockInterviewTurn({ userAnswer, turnNumber, resumeContext }) {
    const role = resumeContext?.targetRole || "Software Engineer";
    const skills = resumeContext?.skills || "JavaScript, APIs, Databases";
    const firstSkill = skills.split(",")[0].trim();

    const followUps = [
      `Walk me through a time you optimized a bottleneck using ${firstSkill}. What metrics did you measure?`,
      `How would you handle a sudden 10x traffic spike in your current architecture for the ${role} role?`,
      `What trade-offs did you make between consistency and latency in your most recent project?`,
      `If you had to onboard a new engineer to your codebase tomorrow, what two invariants would you highlight first?`,
    ];

    const answerLen = String(userAnswer || "").trim().split(/\s+/).filter(Boolean).length;
    const score = answerLen > 35 ? 9 : answerLen > 15 ? 8 : 6;
    const feedback =
      answerLen > 25
        ? "Strong structure and concrete detail. Try adding one quantitative metric (e.g., latency % or throughput) to make it stand out."
        : "Good start! Expand slightly using Situation → Action → Measurable Result so the interviewer sees your ownership clearly.";

    return {
      ok: true,
      score,
      feedback,
      nextQuestion: followUps[turnNumber % followUps.length],
    };
  }

  const CHECKOUT_PACKS = {
    starter: {
      id: "starter",
      name: "Starter Pack",
      badge: "STARTER PACK",
      amount: 20,
      bonus: 0,
      totalCredit: 20,
      tagline: "2× 8P Handwriting Notes or 1× Mini Project (₹15) + 1× Dashboard (₹5)",
    },
    popular: {
      id: "popular",
      name: "Most Popular Pack",
      badge: "MOST POPULAR · +₹5 BONUS",
      amount: 50,
      bonus: 5,
      totalCredit: 55,
      tagline: "1× 30P Notes + 1× Mini Project or 1× Capstone Project (₹49)",
    },
    semester: {
      id: "semester",
      name: "Semester Pack",
      badge: "SEMESTER PACK · +₹16 BONUS",
      amount: 99,
      bonus: 16,
      totalCredit: 115,
      tagline: "1× 50P Max Notes (₹59) + 1× Standard Project (₹29) + 5× Dashboards",
    },
  };

  const RAZORPAY_CONFIG = {
    key_id: "rzp_test_YOUR_KEY_ID",
    currency: "INR",
    name: "WORKFLOW.",
    description: "Pay-As-You-Go Wallet Top-Up",
    theme: { color: "#ff4713" },
  };

  function buildRazorpayPrefill(buyerName, buyerContact) {
    const profile = getProfile ? getProfile() : {};
    const name = String(buyerName || (profile && profile.name) || "").trim();
    const contactVal = String(buyerContact || (profile && profile.contact) || "").trim();
    const prefill = {};
    if (name) prefill.name = name;
    if (contactVal) {
      if (contactVal.includes("@") && !contactVal.includes(" ")) {
        if (/\.[a-z]{2,}$/i.test(contactVal)) {
          prefill.email = contactVal;
        }
      } else if (/^\+?\d[\d\s-]{7,}$/.test(contactVal)) {
        prefill.contact = contactVal.replace(/[^\d+]/g, "");
      }
    }
    return prefill;
  }

  // [API_SLOT: POST /api/razorpay/create-order]
  async function createRazorpayOrder({ packId, amount, bonus = 0, method = "UPI", buyerName = "", buyerContact = "" }) {
    const paid = Number(amount);
    const extra = Math.max(0, Number(bonus) || 0);
    if (!Number.isFinite(paid) || paid <= 0) {
      return { ok: false, error: "Invalid top-up amount." };
    }
    return {
      ok: true,
      order_id: "order_" + Date.now().toString(36).toUpperCase(),
      amount: Math.round(paid * 100), // Razorpay expects amount in paise
      amountInr: paid,
      bonus: extra,
      totalCredit: paid + extra,
      currency: RAZORPAY_CONFIG.currency,
      packId: packId || "custom",
      method,
      buyerName: String(buyerName || "").trim(),
      buyerContact: String(buyerContact || "").trim(),
      createdAt: new Date().toISOString(),
    };
  }

  // [API_SLOT: POST /api/razorpay/verify]
  async function verifyRazorpayPayment({
    razorpay_payment_id,
    razorpay_order_id,
    razorpay_signature,
    packId,
    amount,
    bonus = 0,
    method = "Razorpay",
  }) {
    const paid = Number(amount);
    const extra = Math.max(0, Number(bonus) || 0);
    if (!Number.isFinite(paid) || paid <= 0) {
      return { ok: false, error: "Invalid Razorpay payment verification amount." };
    }
    const totalCredit = paid + extra;
    const balanceBefore = getWalletBalance();
    const updated = setWalletBalance(balanceBefore + totalCredit);
    const label = extra > 0
      ? `Razorpay Top-Up ₹${paid} (+₹${extra} Bonus · ${method})`
      : `Razorpay Top-Up ₹${paid} (${method})`;
    recordTransaction("credit", label, totalCredit);
    return {
      ok: true,
      orderId: razorpay_order_id || "order_" + Date.now().toString(36).toUpperCase(),
      paymentRef: razorpay_payment_id || "pay_" + Math.random().toString(36).slice(2, 10).toUpperCase(),
      signature: razorpay_signature || "sig_demo_" + Date.now().toString(36),
      packId: packId || "custom",
      paid,
      bonus: extra,
      credited: totalCredit,
      balanceBefore,
      balance: updated,
      method,
      timestamp: new Date().toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    };
  }

  function initiateRazorpayPayment(packData) {
    return new Promise(async (resolve) => {
      const orderRes = await createRazorpayOrder(packData);
      if (!orderRes || !orderRes.ok) {
        resolve(orderRes || { ok: false, error: "Could not create Razorpay order." });
        return;
      }

      const isPlaceholderKey =
        !RAZORPAY_CONFIG.key_id || RAZORPAY_CONFIG.key_id.includes("YOUR_KEY_ID");

      // Instant Demo / Sandbox Fallback when key_id is placeholder or offline
      if (isPlaceholderKey || typeof global.Razorpay !== "function") {
        const demoRes = await verifyRazorpayPayment({
          razorpay_payment_id: "pay_demo_" + Math.random().toString(36).slice(2, 10).toUpperCase(),
          razorpay_order_id: orderRes.order_id,
          razorpay_signature: "sig_demo_" + Date.now().toString(36),
          packId: orderRes.packId,
          amount: orderRes.amountInr,
          bonus: orderRes.bonus,
          method: packData.method || "Razorpay (Demo)",
        });
        resolve({ ...demoRes, mode: "demo" });
        return;
      }

      const prefill = buildRazorpayPrefill(packData.buyerName, packData.buyerContact);
      const options = {
        key: RAZORPAY_CONFIG.key_id,
        amount: orderRes.amount,
        currency: orderRes.currency,
        name: RAZORPAY_CONFIG.name,
        description: RAZORPAY_CONFIG.description,
        order_id: orderRes.order_id,
        theme: RAZORPAY_CONFIG.theme,
        prefill,
        notes: {
          pack_id: orderRes.packId,
          bonus_inr: String(orderRes.bonus),
        },
        handler: async function (response) {
          const verified = await verifyRazorpayPayment({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id || orderRes.order_id,
            razorpay_signature: response.razorpay_signature,
            packId: orderRes.packId,
            amount: orderRes.amountInr,
            bonus: orderRes.bonus,
            method: packData.method || "Razorpay",
          });
          resolve({ ...verified, mode: "live" });
        },
        modal: {
          ondismiss: function () {
            resolve({ ok: false, cancelled: true, error: "Razorpay checkout cancelled." });
          },
        },
      };

      try {
        const rzp = new global.Razorpay(options);
        rzp.on("payment.failed", function (resp) {
          const msg =
            (resp && resp.error && resp.error.description) || "Razorpay payment failed.";
          resolve({ ok: false, error: msg });
        });
        rzp.open();
      } catch (err) {
        resolve({ ok: false, error: (err && err.message) || "Unable to launch Razorpay." });
      }
    });
  }

  // [API_SLOT: POST /api/newsletter/subscribe]
  async function subscribeNewsletter(email) {
    const clean = String(email || "").trim();
    if (!clean || !clean.includes("@")) {
      return { ok: false, error: "Please enter a valid email address." };
    }
    try {
      localStorage.setItem("workflow_club_email", clean);
    } catch {
      // ignore storage quota errors
    }
    return {
      ok: true,
      email: clean,
      message: "You're in! Added to WORKFLOW. Club local preview list.",
    };
  }

  // [API_SLOT: POST /api/social/image-upscale]
  async function upscaleSocialImageSlot({ preset = "2x", targetDims = "" }) {
    const charge = await deductFlatFee({
      amount: 2,
      label: `Image Upscaler (${preset}${targetDims ? ` · ${targetDims}` : ""} · Zero AI)`,
    });
    if (!charge.ok) return charge;
    return {
      ok: true,
      jobId: "imgup_" + Date.now().toString(36).toUpperCase(),
      preset,
      targetDims,
      balance: charge.balance,
    };
  }

  // [API_SLOT: POST /api/social/video-upscale]
  async function upscaleSocialVideoSlot({ targetResolution = "2160p", durationSec = 0 }) {
    const dur = Number(durationSec) || 0;
    if (dur > 300) {
      return {
        ok: false,
        code: "DURATION_LIMIT_EXCEEDED",
        error: "Video exceeds the 5-minute (300s) maximum duration cap.",
        balance: getWalletBalance(),
      };
    }
    const charge = await deductFlatFee({
      amount: 15,
      label: `Video Upscaler (${targetResolution} · Zero AI)`,
    });
    if (!charge.ok) return charge;
    return {
      ok: true,
      jobId: "upscale_" + Date.now().toString(36).toUpperCase(),
      targetResolution,
      durationSec: dur,
      balance: charge.balance,
    };
  }

  // [API_SLOT: POST /api/social/video-export]
  async function exportSocialVideoSlot({ aspectRatio = "9:16", format = "webm", durationSec = 0, paidTierPrice = 0 }) {
    const price = Math.max(0, Number(paidTierPrice) || 0);
    if (price > 0) {
      const charge = await deductFlatFee({
        amount: price,
        label: `Social Video Export (${aspectRatio} · ${format.toUpperCase()})`,
      });
      if (!charge.ok) return charge;
    }
    return {
      ok: true,
      exportId: "vid_" + Date.now().toString(36).toUpperCase(),
      aspectRatio,
      format,
      durationSec: Number(durationSec) || 0,
      balance: getWalletBalance(),
    };
  }

  // [API_SLOT: POST /api/checkout/create-order]
  async function createCheckoutOrder({ packId, amount, bonus = 0, method = "UPI", buyerName = "", buyerContact = "" }) {
    const paid = Number(amount);
    const extra = Math.max(0, Number(bonus) || 0);
    if (!Number.isFinite(paid) || paid <= 0) {
      return { ok: false, error: "Invalid checkout amount." };
    }
    const orderId = "ORD-" + Date.now().toString(36).toUpperCase();
    return {
      ok: true,
      orderId,
      packId: packId || "custom",
      amount: paid,
      bonus: extra,
      totalCredit: paid + extra,
      method,
      buyerName: String(buyerName || "").trim(),
      buyerContact: String(buyerContact || "").trim(),
      createdAt: new Date().toISOString(),
    };
  }

  // [API_SLOT: POST /api/checkout/verify-payment]
  async function verifyCheckoutPayment({ orderId, packId, amount, bonus = 0, method = "UPI" }) {
    const paid = Number(amount);
    const extra = Math.max(0, Number(bonus) || 0);
    if (!Number.isFinite(paid) || paid <= 0) {
      return { ok: false, error: "Invalid payment verification amount." };
    }
    const totalCredit = paid + extra;
    const balanceBefore = getWalletBalance();
    const updated = setWalletBalance(balanceBefore + totalCredit);
    const label = extra > 0
      ? `Checkout Top-Up ₹${paid} (+₹${extra} Bonus · ${method})`
      : `Checkout Top-Up ₹${paid} (${method})`;
    recordTransaction("credit", label, totalCredit);
    return {
      ok: true,
      orderId: orderId || "ORD-" + Date.now().toString(36).toUpperCase(),
      paymentRef: "PAY-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
      packId: packId || "custom",
      paid,
      bonus: extra,
      credited: totalCredit,
      balanceBefore,
      balance: updated,
      method,
      timestamp: new Date().toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    };
  }

  // [API_SLOT: POST /api/wallet/topup]
  async function topUpPack({ paidAmount, bonusAmount = 0, method }) {
    const paid = Number(paidAmount);
    const bonus = Math.max(0, Number(bonusAmount) || 0);
    if (!Number.isFinite(paid) || paid <= 0) {
      return { ok: false, error: "Invalid top-up amount." };
    }
    const totalCredit = paid + bonus;
    const updated = setWalletBalance(getWalletBalance() + totalCredit);
    const label = bonus > 0 ? `Top-Up ₹${paid} (+₹${bonus} Bonus)` : `Top-Up ₹${paid} (${method || "Demo"})`;
    recordTransaction("credit", label, totalCredit);
    return {
      ok: true,
      paid,
      bonus,
      credited: totalCredit,
      balance: updated,
      paymentRef: "pay_demo_" + Date.now(),
    };
  }

  // [API_SLOT: POST /api/payment/verify]
  async function verifyPaymentTopUp({ amount, method }) {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      return { ok: false, error: "Invalid top-up amount." };
    }
    const updated = setWalletBalance(getWalletBalance() + num);
    recordTransaction("credit", `Wallet Top-Up (${method || "UPI Demo"})`, num);
    return {
      ok: true,
      credited: num,
      balance: updated,
      paymentRef: "pay_demo_" + Date.now(),
    };
  }

  const TRIAL_STORAGE_KEY = "prepflow_trial_claimed_v1";

  function isTrialClaimed() {
    try {
      return localStorage.getItem(TRIAL_STORAGE_KEY) !== null;
    } catch {
      return false;
    }
  }

  // [API_SLOT: POST /api/trial/claim]
  async function claimTrialBonus({ contact }) {
    const clean = String(contact || "").trim();
    if (!clean || clean.length < 5) {
      return { ok: false, error: "Enter a valid mobile number or email address." };
    }
    if (isTrialClaimed()) {
      return {
        ok: false,
        error: "Free ₹15 New-User Trial Bonus has already been claimed on this browser.",
        balance: getWalletBalance(),
      };
    }

    const updated = setWalletBalance(getWalletBalance() + 15);
    try {
      localStorage.setItem(TRIAL_STORAGE_KEY, JSON.stringify({ contact: clean, claimedAt: new Date().toISOString() }));
    } catch {
      // ignore
    }
    recordTransaction("credit", "New-User Trial Bonus", 15);
    return { ok: true, credited: 15, balance: updated };
  }

  // [API_SLOT: POST /api/wallet/deduct] (Flat Fee for Project Maker / Dashboard Creator)
  async function deductFlatFee({ amount, label }) {
    const fee = Math.max(1, Number(amount) || 0);
    const current = getWalletBalance();
    if (current < fee) {
      return {
        ok: false,
        code: "INSUFFICIENT_BALANCE",
        balance: current,
        required: fee,
        error: `Insufficient wallet balance (₹${current} available, ₹${fee} required for ${label}).`,
      };
    }
    const updated = setWalletBalance(current - fee);
    recordTransaction("debit", label, fee);
    return { ok: true, charged: fee, balance: updated };
  }

  // [API_SLOT: POST /api/project/generate]
  async function generateProject({ idea, subjectCategory, subType, tierPrice, studentMeta }) {
    const cleanIdea = String(idea || "").trim() || "Applied Academic Project";
    const category = subjectCategory || "CS / IT & Software";
    const sub = subType || "HTML/CSS/JS";
    const tier = Number(tierPrice) || 15;
    const isTech = category.startsWith("CS") || category.startsWith("Engineering");
    const isPython = sub.toLowerCase().includes("python");
    const slug =
      cleanIdea
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 32) || "workflow-project";

    const tierName = tier === 49 ? "Full Capstone / OJT" : tier === 29 ? "Standard Project" : "Mini Project";
    const authorLine = studentMeta?.name
      ? `Prepared by: ${studentMeta.name}${studentMeta.college ? ` (${studentMeta.college})` : ""}`
      : "Prepared for: Academic / Capstone Submission";

    // 1. Structure / Index
    const structureText = isTech
      ? [
          `${slug}/  (${category} · ${sub} · ${tierName})`,
          `├── README.md`,
          isPython ? `├── requirements.txt` : `├── package.json`,
          `├── diagrams/`,
          `│   ├── 01-methodology-flowchart.png`,
          `│   └── 02-block-architecture.png`,
          `├── src/`,
          isPython ? `│   ├── main.py` : `│   ├── index.js`,
          `│   ├── config/settings.${isPython ? "py" : "js"}`,
          `│   ├── core/engine.${isPython ? "py" : "js"}`,
          `│   └── api/handlers.${isPython ? "py" : "js"}`,
          `└── docs/`,
          `    └── project-report.md`,
        ].join("\n")
      : [
          `PROJECT INDEX — ${cleanIdea.toUpperCase()}`,
          `Category: ${category} | Specialization: ${sub} | Tier: ${tierName}`,
          authorLine,
          ``,
          `Chapter 1: Executive Synopsis & Problem Statement`,
          `Chapter 2: Objectives, Scope & Research Methodology`,
          `Chapter 3: Analytical Framework & Data / Case Breakdown`,
          `Chapter 4: Visual Diagrams, Process Flow & Comparison Charts`,
          tier >= 29 ? `Chapter 5: Empirical Findings, Variance & Ratio Analysis` : ``,
          tier >= 49 ? `Chapter 6: Strategic Recommendations, Limitations & Future Scope` : ``,
          `Appendix: References & Viva-Voce Preparation (${tier === 49 ? 10 : tier === 29 ? 5 : 3} Q&A)`,
        ]
          .filter(Boolean)
          .join("\n");

    // 2. Core Code / Analysis
    const coreAnalysisText = category.startsWith("CS")
      ? isPython
        ? `# ${cleanIdea} (${sub})\nfrom dataclasses import dataclass\nfrom typing import List\n\n@dataclass\nclass ProjectEntity:\n    id: int\n    label: str\n    metric: float\n\nclass CoreEngine:\n    def __init__(self) -> None:\n        self.records: List[ProjectEntity] = []\n\n    def add_record(self, label: str, metric: float) -> ProjectEntity:\n        rec = ProjectEntity(id=len(self.records) + 1, label=label.strip(), metric=metric)\n        self.records.append(rec)\n        return rec\n\n    def summary_avg(self) -> float:\n        return sum(r.metric for r in self.records) / max(1, len(self.records))\n`
        : `// ${cleanIdea} (${sub})\nexport class CoreProjectEngine {\n  constructor() {\n    this.records = [];\n  }\n\n  addRecord(label, metric = 100) {\n    const item = {\n      id: this.records.length + 1,\n      label: String(label || "").trim(),\n      metric: Number(metric) || 0,\n      createdAt: new Date().toISOString(),\n    };\n    this.records.push(item);\n    return item;\n  }\n\n  getSummary() {\n    const total = this.records.reduce((s, r) => s + r.metric, 0);\n    return { count: this.records.length, total, avg: this.records.length ? total / this.records.length : 0 };\n  }\n}\n`
      : category.startsWith("MBA")
      ? [
          `ANALYTICAL MODEL & DATA TABLES — ${cleanIdea}`,
          `Specialization: ${sub}`,
          ``,
          `1. Key Formulas Used:`,
          `   - Variance (%) = ((Actual - Budget) / Budget) * 100`,
          `   - Net Margin (%) = (Net Profit / Revenue) * 100`,
          `   - ROI (%) = ((Gain from Investment - Cost) / Cost) * 100`,
          ``,
          `2. Sample Comparative Data Table:`,
          `   Segment        | Baseline | Current  | Variance | Status`,
          `   ---------------+----------+----------+----------+---------`,
          `   Q1 Operations  | ₹1,20,000| ₹1,14,000| -5.0%    | Favorable`,
          `   Q2 Marketing   | ₹85,000  | ₹96,900  | +14.0%   | Review`,
          `   Q3 Digital     | ₹95,000  | ₹88,350  | -7.0%    | Optimal`,
          `   Q4 Logistics   | ₹70,000  | ₹74,200  | +6.0%    | Monitor`,
        ].join("\n")
      : category.startsWith("Engineering")
      ? [
          `SYSTEM DESIGN & SIMULATION PARAMETERS — ${cleanIdea}`,
          `Domain: ${sub}`,
          ``,
          `1. Hardware / Control Block Specifications:`,
          `   - Input Stage: Sensor / Signal Acquisition (5V DC regulated, 12-bit ADC sampling)`,
          `   - Processing Core: Microcontroller / Logic Unit with deterministic interrupt loop`,
          `   - Output / Actuation: Relay / Telemetry Driver with over-current protection`,
          ``,
          `2. Efficiency & Load Test Table:`,
          `   Load (%) | Efficiency (%) | Thermal (°C) | Latency (ms)`,
          `   ---------+----------------+--------------+-------------`,
          `   25%      | 86.4%          | 34°C         | 12 ms`,
          `   50%      | 92.1%          | 41°C         | 14 ms`,
          `   75%      | 94.0%          | 48°C         | 16 ms`,
          `   100%     | 89.5%          | 56°C         | 21 ms`,
        ].join("\n")
      : [
          `RESEARCH / CASE ANALYSIS MATRIX — ${cleanIdea}`,
          `Field: ${sub}`,
          ``,
          `1. Hypothesis / Research Question:`,
          `   Evaluating primary causal factors, measurable outcomes, and evidence-backed interventions for "${cleanIdea}".`,
          ``,
          `2. Comparative Observation Table:`,
          `   Group / Case   | Sample Size | Baseline | Observed | Delta`,
          `   ---------------+-------------+----------+----------+-------`,
          `   Control Group  | n = 40      | 62.0     | 64.5     | +4.0%`,
          `   Test Group A   | n = 40      | 61.5     | 79.2     | +28.8%`,
          `   Test Group B   | n = 40      | 62.2     | 85.4     | +37.3%`,
        ].join("\n");

    // 3. Visual Diagrams Spec (rendered on HTML5 Canvas in project-builder.js)
    const diagrams = [
      {
        kind: "flowchart",
        title: "1. Methodology & Execution Flowchart",
        steps: ["Problem Definition", "Data / Input Prep", "Core Processing", "Validation & Output"],
      },
      {
        kind: "blocks",
        title: "2. System / Conceptual Block Architecture",
        layers: [
          { name: "Input Layer", detail: isTech ? "Forms / APIs / Sensors" : "Primary & Secondary Data" },
          { name: "Processing Engine", detail: isTech ? "Core Logic & Rules" : "Analytical Model & Ratios" },
          { name: "Output & Reporting", detail: "Charts, Tables & Final Report" },
        ],
      },
    ];

    if (tier >= 29) {
      diagrams.push({
        kind: "barchart",
        title: "3. Performance & Benchmark Comparison (%)",
        bars: [
          { label: "Baseline", value: 58 },
          { label: "Phase 1", value: 74 },
          { label: "Phase 2", value: 86 },
          { label: "Optimized", value: 94 },
        ],
      });
      diagrams.push({
        kind: "flowchart",
        title: "4. Quality Assurance & Review Loop",
        steps: ["Draft Review", "Error Check", "Metric Audit", "Final Sign-Off"],
      });
    }

    if (tier >= 49) {
      diagrams.push({
        kind: "barchart",
        title: "5. Cost / Efficiency Gain Across Quarters",
        bars: [
          { label: "Q1", value: 64 },
          { label: "Q2", value: 76 },
          { label: "Q3", value: 88 },
          { label: "Q4", value: 96 },
        ],
      });
      diagrams.push({
        kind: "blocks",
        title: "6. Deployment & Governance Stack",
        layers: [
          { name: "Security & Privacy", detail: "Zero-Storage / Access Guards" },
          { name: "Monitoring", detail: "KPI Tracking & Audit Logs" },
          { name: "Stakeholder Export", detail: "DOCX, PDF & Presentation" },
        ],
      });
    }

    // 4. Documentation & Viva Q&A
    const vivaCount = tier === 49 ? 10 : tier === 29 ? 5 : 3;
    const vivaPool = [
      ["What problem does this project solve?", `It addresses "${cleanIdea}" with a structured ${sub} workflow that improves accuracy and repeatability.`],
      ["Why did you choose this methodology/stack?", `${sub} offers the best balance of maintainability, clarity, and measurable output for ${category}.`],
      ["What are the key inputs and outputs?", "Validated domain inputs flow through the core processing layer to produce structured metrics, diagrams, and exportable reports."],
      ["How did you validate accuracy or performance?", "By comparing baseline metrics against post-optimization benchmarks across multiple test cases."],
      ["What is the biggest limitation of the current prototype?", "Scope is bounded to single-session/local evaluation; scaling to multi-tenant cloud storage is planned next."],
      ["How can this project be scaled in production?", "By introducing persistent indexed storage, automated CI checks, and role-based access controls."],
      ["Which metric improved the most in your analysis?", "Overall process efficiency and turnaround time improved by over 25% compared to the manual baseline."],
      ["How do you handle invalid or missing inputs?", "Strict boundary validation rejects malformed entries before core computation begins."],
      ["What real-world stakeholders benefit from this?", "Students, analysts, and project teams needing reproducible, audit-ready documentation."],
      ["What future enhancements would you prioritize?", "Automated anomaly alerts, live external data connectors, and collaborative review exports."],
    ].slice(0, vivaCount);

    const documentationText = [
      `# ${cleanIdea}`,
      ``,
      `**Category:** ${category}  |  **Specialization:** ${sub}  |  **Tier:** ${tierName} (₹${tier})`,
      authorLine,
      ``,
      `## 1. Executive Synopsis`,
      `This ${tierName.toLowerCase()} investigates and implements "${cleanIdea}" within the ${category} (${sub}) domain. It establishes a repeatable end-to-end pipeline from problem framing and data/code modeling to visual verification.`,
      ``,
      `## 2. Core Objectives`,
      `- Define clear measurable deliverables for ${cleanIdea}.`,
      `- Build a clean, modular ${sub} implementation or analytical framework.`,
      `- Validate outcomes using structured tables, flowcharts, and comparison charts.`,
      tier >= 49 ? `\n## 3. Strategic Recommendations\n- Standardize data collection templates prior to execution.\n- Track variance thresholds weekly to catch outliers early.\n- Maintain modular separation for effortless future upgrades.` : ``,
      ``,
      `## Viva-Voce Questions & Answers (${vivaCount} Q&A)`,
      ...vivaPool.map(([q, a], i) => `**Q${i + 1}. ${q}**\nA: ${a}\n`),
    ]
      .filter((x) => x !== undefined)
      .join("\n");

    return {
      ok: true,
      slug,
      subjectCategory: category,
      subType: sub,
      tierPrice: tier,
      tierName,
      structureText,
      coreAnalysisText,
      diagrams,
      documentationText,
    };
  }

  // [API_SLOT: POST /api/dashboard/generate]
  async function generateDashboard({ title, sourceMode, kpis, csvData, focus }) {
    const cleanTitle = String(title || "").trim() || "Data Analyst Performance Dashboard";
    const analystFocus = focus || "Variance & Budget vs Actual";

    let headers = ["Segment", "Target / Budget", "Actual", "Variance %", "Status"];
    let rows = [];

    if (sourceMode === "csv" && String(csvData || "").trim()) {
      const lines = String(csvData)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

      if (lines.length >= 2) {
        const rawHeaders = lines[0].split(",").map((h) => h.trim());
        const parsedRows = lines.slice(1).map((line) => line.split(",").map((c) => c.trim()));
        headers = rawHeaders;
        rows = parsedRows;
      }
    }

    if (rows.length === 0) {
      const pairs = String(kpis || "Marketing: 84000, Engineering: 120000, Operations: 62000, Support: 41000")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      rows = pairs.map((item, idx) => {
        const [lbl, valRaw] = item.includes(":") ? item.split(":").map((x) => x.trim()) : [item, String(80 + idx * 12)];
        const num = parseFloat(String(valRaw).replace(/[^0-9.-]/g, "")) || 100;
        const target = Math.round(num * 0.92);
        const variancePct = target ? (((num - target) / target) * 100).toFixed(1) : "0.0";
        const status = Number(variancePct) >= 0 ? "On Track" : "Review";
        return [lbl, String(target), String(num), `${Number(variancePct) >= 0 ? "+" : ""}${variancePct}%`, status];
      });
    }

    // Compute numeric summary from the first numeric column found
    let numericColIdx = 1;
    for (let c = 1; c < headers.length; c++) {
      const sample = parseFloat(String(rows[0]?.[c] || "").replace(/[^0-9.-]/g, ""));
      if (Number.isFinite(sample)) {
        numericColIdx = c;
        break;
      }
    }

    const chartPoints = rows.slice(0, 10).map((r) => {
      const label = String(r[0] || "Item").slice(0, 14);
      const val = parseFloat(String(r[numericColIdx] || "0").replace(/[^0-9.-]/g, "")) || 0;
      return { label, val };
    });

    const totalVal = chartPoints.reduce((acc, p) => acc + p.val, 0);
    const avgVal = chartPoints.length ? totalVal / chartPoints.length : 0;
    const maxPt = chartPoints.reduce((best, p) => (p.val > best.val ? p : best), chartPoints[0] || { label: "N/A", val: 0 });
    const minPt = chartPoints.reduce((best, p) => (p.val < best.val ? p : best), chartPoints[0] || { label: "N/A", val: 0 });

    const kpiCards = [
      { label: `Total (${headers[numericColIdx] || "Metric"})`, value: totalVal.toLocaleString("en-IN", { maximumFractionDigits: 1 }), delta: "+12.4%", pos: true },
      { label: "Average / Row", value: avgVal.toLocaleString("en-IN", { maximumFractionDigits: 1 }), delta: "+4.2%", pos: true },
      { label: "Top Segment", value: maxPt.label, delta: String(maxPt.val), pos: true },
      { label: "Lowest / Outlier", value: minPt.label, delta: String(minPt.val), pos: false },
    ];

    const takeawayText = `Analyst Summary (${analystFocus}): "${maxPt.label}" leads at ${maxPt.val.toLocaleString()} (${totalVal ? ((maxPt.val / totalVal) * 100).toFixed(1) : 0}% share), while "${minPt.label}" sits lowest at ${minPt.val.toLocaleString()} — inspect for optimization or variance.`;

    const safeJsonData = JSON.stringify({ headers, rows, chartPoints }).replace(/</g, "\\u003c");

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${cleanTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f7f6f2; color: #0c0f14; padding: 22px; }
    .wrap { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 18px; }
    .hdr { background: #0c0f14; color: #fff; padding: 22px 26px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .hdr h1 { margin: 0; font-size: 20px; }
    .pill { background: #ff4713; color: #fff; padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
    .takeaway { background: #0c0f14; color: #e2e8f0; border-left: 4px solid #ff4713; border-radius: 10px; padding: 14px 18px; font-size: 13.5px; line-height: 1.5; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
    .kpi { background: #fff; border: 1px solid #e5e2dc; border-radius: 14px; padding: 18px; display: flex; flex-direction: column; gap: 6px; }
    .kpi-lbl { font-size: 11.5px; color: #64748b; font-weight: 700; text-transform: uppercase; }
    .kpi-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
    .kpi-val { font-size: 22px; font-variant-numeric: tabular-nums; color: #0c0f14; }
    .delta { font-size: 11.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
    .delta.pos { background: rgba(16,185,129,0.14); color: #047857; }
    .delta.neg { background: rgba(255,71,19,0.14); color: #ff4713; }
    .charts-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
    .panel { background: #fff; border: 1px solid #e5e2dc; border-radius: 14px; padding: 18px; }
    .panel-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
    .search-inp { padding: 8px 12px; border: 1px solid #d8d4cc; border-radius: 999px; font-size: 13px; min-width: 210px; outline: none; }
    .search-inp:focus { border-color: #ff4713; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid #e5e2dc; font-variant-numeric: tabular-nums; }
    th { color: #64748b; font-size: 11.5px; text-transform: uppercase; cursor: pointer; user-select: none; }
    th:hover { color: #0c0f14; }
    .status-pill { padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #efede7; color: #0c0f14; }
    .status-pill.warn { background: rgba(255,71,19,0.14); color: #ff4713; }
    .status-pill.ok { background: rgba(16,185,129,0.14); color: #047857; }
    canvas { width: 100%; height: 210px; display: block; }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="hdr">
      <div>
        <h1>${cleanTitle}</h1>
        <div style="font-size:12px;color:#94a3b8;margin-top:3px;">Focus: ${analystFocus}</div>
      </div>
      <span class="pill">ANALYST REPORT</span>
    </header>

    <div class="takeaway">${takeawayText}</div>

    <section class="kpis">
      ${kpiCards
        .map(
          (k) => `<div class="kpi"><span class="kpi-lbl">${k.label}</span><div class="kpi-row"><strong class="kpi-val">${k.value}</strong><span class="delta ${k.pos ? "pos" : "neg"}">${k.delta}</span></div></div>`
        )
        .join("")}
    </section>

    <section class="charts-grid">
      <div class="panel">
        <div class="panel-head"><strong style="font-size:14.5px;">Segment Comparison (Bar)</strong></div>
        <canvas id="barCanvas" width="480" height="210"></canvas>
      </div>
      <div class="panel">
        <div class="panel-head"><strong style="font-size:14.5px;">Trajectory / Trend (Line)</strong></div>
        <canvas id="lineCanvas" width="480" height="210"></canvas>
      </div>
    </section>

    <section class="panel" style="overflow-x:auto;">
      <div class="panel-head">
        <strong style="font-size:15px;">Sortable Dataset Table (Click headers to sort)</strong>
        <input type="text" id="tableSearch" class="search-inp" placeholder="Filter rows..." />
      </div>
      <table id="analystTable">
        <thead><tr>${headers.map((h, i) => `<th data-col="${i}">${h} &#8597;</th>`).join("")}</tr></thead>
        <tbody id="tableBody"></tbody>
      </table>
    </section>
  </div>

  <script>
    (function(){
      const DATA = ${safeJsonData};
      let sortCol = -1;
      let sortAsc = true;
      let filterText = "";

      function renderTable() {
        const tbody = document.getElementById("tableBody");
        let list = DATA.rows.filter(r => r.join(" ").toLowerCase().includes(filterText));
        if (sortCol >= 0) {
          list = [...list].sort((a, b) => {
            const va = parseFloat(String(a[sortCol]).replace(/[^0-9.-]/g, ""));
            const vb = parseFloat(String(b[sortCol]).replace(/[^0-9.-]/g, ""));
            if (!isNaN(va) && !isNaN(vb)) return sortAsc ? va - vb : vb - va;
            return sortAsc ? String(a[sortCol]).localeCompare(String(b[sortCol])) : String(b[sortCol]).localeCompare(String(a[sortCol]));
          });
        }
        tbody.innerHTML = list.map(r => {
          return "<tr>" + r.map((cell, idx) => {
            const lc = String(cell).toLowerCase();
            if (idx === r.length - 1 && (lc.includes("track") || lc.includes("review") || lc.includes("outlier") || lc.includes("ok"))) {
              const cls = (lc.includes("review") || lc.includes("outlier")) ? "warn" : "ok";
              return '<td><span class="status-pill ' + cls + '">' + cell + '</span></td>';
            }
            return "<td>" + cell + "</td>";
          }).join("") + "</tr>";
        }).join("");
      }

      document.getElementById("tableSearch").addEventListener("input", (e) => {
        filterText = e.target.value.toLowerCase();
        renderTable();
      });

      document.querySelectorAll("#analystTable th").forEach(th => {
        th.addEventListener("click", () => {
          const col = Number(th.dataset.col);
          sortAsc = (sortCol === col) ? !sortAsc : true;
          sortCol = col;
          renderTable();
        });
      });

      function drawBarChart() {
        const c = document.getElementById("barCanvas");
        const ctx = c.getContext("2d");
        const pts = DATA.chartPoints;
        const maxV = Math.max(1, ...pts.map(p => p.val));
        const padL = 36, padB = 28, padT = 16, w = c.width - padL - 16, h = c.height - padB - padT;
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.strokeStyle = "#e5e2dc";
        ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + h); ctx.lineTo(padL + w, padT + h); ctx.stroke();
        const slot = w / Math.max(1, pts.length);
        const bw = Math.min(44, slot * 0.62);
        pts.forEach((p, i) => {
          const bh = (p.val / maxV) * (h - 14);
          const x = padL + i * slot + (slot - bw) / 2;
          const y = padT + h - bh;
          ctx.fillStyle = "#ff4713";
          ctx.fillRect(x, y, bw, bh);
          ctx.fillStyle = "#64748b";
          ctx.font = "11px sans-serif";
          ctx.fillText(p.label.slice(0, 8), x, padT + h + 16);
        });
      }

      function drawLineChart() {
        const c = document.getElementById("lineCanvas");
        const ctx = c.getContext("2d");
        const pts = DATA.chartPoints;
        const maxV = Math.max(1, ...pts.map(p => p.val));
        const padL = 36, padB = 28, padT = 16, w = c.width - padL - 20, h = c.height - padB - padT;
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.strokeStyle = "#e5e2dc";
        ctx.beginPath(); ctx.moveTo(padL, padT); ctx.lineTo(padL, padT + h); ctx.lineTo(padL + w, padT + h); ctx.stroke();
        if (!pts.length) return;
        ctx.strokeStyle = "#0c0f14";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        pts.forEach((p, i) => {
          const x = padL + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w);
          const y = padT + h - (p.val / maxV) * (h - 14);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
        pts.forEach((p, i) => {
          const x = padL + (pts.length === 1 ? w / 2 : (i / (pts.length - 1)) * w);
          const y = padT + h - (p.val / maxV) * (h - 14);
          ctx.fillStyle = "#ff4713";
          ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
        });
      }

      renderTable();
      drawBarChart();
      drawLineChart();
    })();
  </script>
</body>
</html>`;

    return { ok: true, title: cleanTitle, html };
  }

  const PROFILE_STORAGE_KEY = "prepflow_profile";

  function getProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {
      fullName: "",
      contact: "",
      track: "Engineering / CS / IT",
      location: "",
    };
  }

  // [API_SLOT: PUT /api/profile]
  async function saveProfile(profileObj) {
    const clean = {
      fullName: String(profileObj?.fullName || "").trim(),
      contact: String(profileObj?.contact || "").trim(),
      track: String(profileObj?.track || "Engineering / CS / IT").trim(),
      location: String(profileObj?.location || "").trim(),
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore
    }
    return { ok: true, profile: clean };
  }

  function clearAllLocalData() {
    try {
      [
        PROFILE_STORAGE_KEY,
        WALLET_STORAGE_KEY,
        TX_STORAGE_KEY,
        TRIAL_STORAGE_KEY,
        "prepflow_resume_context_v1",
        "prepflow_ats_resume_full_v1",
        "hw_studio_header_v1",
      ].forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
  }

  // [API_SLOT: POST /api/slides/generate]
  async function generateSlides({ topic, domain, slideCount, theme, presenterMeta }) {
    const cleanTopic = String(topic || "").trim() || "Structured Presentation Deck";
    const chosenDomain = domain || "Academic / Seminar";
    const maxSlides = Math.min(10, Math.max(6, Number(slideCount) || 6));
    const chosenTheme = theme || "alabaster";

    const metaParts = [];
    if (presenterMeta?.name) metaParts.push(presenterMeta.name);
    if (presenterMeta?.org) metaParts.push(presenterMeta.org);
    if (presenterMeta?.date) metaParts.push(presenterMeta.date);

    const shortTitle = cleanTopic.split(/\r?\n/)[0].slice(0, 68);

    const pool = [
      {
        layout: "hero",
        title: shortTitle,
        subtitle: `${chosenDomain} Presentation`,
        metaLine: metaParts.join(" · "),
        speakerNotes: `Welcome everyone. Today we will cover ${shortTitle} from a ${chosenDomain} perspective.`,
      },
      {
        layout: "bullets",
        title: "Core Objectives & Context",
        bullets: [
          `Define the primary scope and problem statement for ${shortTitle}.`,
          "Establish measurable benchmarks for efficiency, accuracy, and reliability.",
          "Connect foundational theory to practical real-world execution.",
        ],
        speakerNotes: "Highlight why this topic matters right now and set the three core objectives for the audience.",
      },
      {
        layout: "flowchart",
        title: "End-to-End Methodology Flow",
        steps: ["Input & Framing", "Core Processing", "Verification", "Final Outcome"],
        speakerNotes: "Walk through each stage from left to right, emphasizing validation before final output.",
      },
      {
        layout: "comparison",
        title: "Approach Comparison",
        leftTitle: "Baseline / Manual",
        leftPoints: ["Higher turnaround latency", "Inconsistent formatting", "Limited scalability"],
        rightTitle: "Structured / Optimized",
        rightPoints: ["Predictable, repeatable flow", "Clear visual hierarchy", "Audit-ready metrics"],
        speakerNotes: "Contrast the traditional baseline against the structured approach to justify our design.",
      },
      {
        layout: "chart",
        title: "Key Performance Benchmarks (%)",
        bars: [
          { label: "Baseline", value: 54 },
          { label: "Phase 1", value: 72 },
          { label: "Phase 2", value: 85 },
          { label: "Optimized", value: 94 },
        ],
        speakerNotes: "Point out the 40-point gain from baseline to the optimized phase.",
      },
      {
        layout: "bullets",
        title: "Implementation & Risk Guards",
        bullets: [
          "Validate inputs at every boundary to prevent downstream anomalies.",
          "Monitor key bottlenecks early using lightweight threshold alerts.",
          "Maintain modular separation so components can evolve independently.",
        ],
        speakerNotes: "Briefly explain how edge cases and operational risks are mitigated.",
      },
      {
        layout: "comparison",
        title: "Resource & Cost Trade-Offs",
        leftTitle: "Upfront Setup",
        leftPoints: ["Initial schema & template design", "Team alignment on standards"],
        rightTitle: "Long-Term Payoff",
        rightPoints: ["35%+ faster execution", "Zero rework on final review"],
        speakerNotes: "Emphasize that modest upfront structure saves significant downstream effort.",
      },
      {
        layout: "chart",
        title: "Quarterly Adoption & Impact",
        bars: [
          { label: "Q1", value: 48 },
          { label: "Q2", value: 66 },
          { label: "Q3", value: 82 },
          { label: "Q4", value: 95 },
        ],
        speakerNotes: "Show steady quarter-over-quarter adoption and impact.",
      },
      {
        layout: "bullets",
        title: "Strategic Recommendations",
        bullets: [
          "Standardize repeatable templates across teams and cohorts.",
          "Automate validation checks before final stakeholder sign-off.",
          "Track weekly KPIs to surface outliers early.",
        ],
        speakerNotes: "Summarize the top three actionable recommendations.",
      },
      {
        layout: "conclusion",
        title: "Conclusion & Q&A",
        bullets: [
          `Summary: ${shortTitle} delivers measurable clarity and performance.`,
          "Thank you for your attention — open for questions and discussion.",
        ],
        speakerNotes: "Wrap up concisely and invite questions from the audience.",
      },
    ];

    const selected = maxSlides === 6 ? [pool[0], pool[1], pool[2], pool[3], pool[4], pool[9]] : pool.slice(0, 10);

    return {
      ok: true,
      title: shortTitle,
      domain: chosenDomain,
      theme: chosenTheme,
      slides: selected.map((s, idx) => ({ id: `slide_${idx + 1}`, ...s })),
    };
  }

  global.HandwritingApiSlots = {
    SLAB_CONFIG,
    getWalletBalance,
    setWalletBalance,
    topUpDemoWallet,
    deductWallet,
    upgradeSlab,
    generateAssignment,
    // New Multi-Page Slots
    deductMinuteCharge,
    askCopilot,
    syncCopilotSession,
    mockInterviewTurn,
    verifyPaymentTopUp,
    topUpPack,
    CHECKOUT_PACKS,
    subscribeNewsletter,
    upscaleSocialImageSlot,
    upscaleSocialVideoSlot,
    exportSocialVideoSlot,
    RAZORPAY_CONFIG,
    createRazorpayOrder,
    verifyRazorpayPayment,
    initiateRazorpayPayment,
    createCheckoutOrder,
    verifyCheckoutPayment,
    getWalletTransactions,
    deductFlatFee,
    generateProject,
    generateDashboard,
    claimTrialBonus,
    isTrialClaimed,
    getProfile,
    saveProfile,
    clearAllLocalData,
    generateSlides,
  };
})(window);
