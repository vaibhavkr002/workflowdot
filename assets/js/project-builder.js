/**
 * project-builder.js
 * ---------------------------------------------------------------------------
 * All-Subject End-to-End Project Maker (₹15 / ₹29 / ₹49) with dynamic
 * Subject -> Sub-Type selectors, HTML5 Canvas Diagrams & Charts renderer,
 * and Copy / .md / Word (.docx with embedded diagram PNGs) / .zip exports.
 */

(function () {
  "use strict";

  const SUBTYPE_MAP = {
    "CS / IT & Software": [
      "HTML/CSS/JS Web App",
      "Python / AI-ML Pipeline",
      "Full-Stack Node + SQL",
      "DBMS / System Architecture",
    ],
    "MBA / Finance / Marketing / Commerce": [
      "Financial Variance & Ratio Study",
      "Marketing Strategy & Funnel",
      "OJT / Operations Management",
      "Business Plan & ROI Model",
    ],
    "Engineering (ECE / EE / Mech / Civil / IoT)": [
      "IoT / Embedded System Design",
      "Mechanical / CAD Simulation Report",
      "Electrical / Power Systems",
      "Civil / Structural Analysis",
    ],
    "Science / Medical / Law / Humanities / School": [
      "Investigatory Science Report",
      "Case Study & Legal Analysis",
      "Clinical / Public Health Study",
      "Academic Research Paper",
    ],
  };

  let activeTierPrice = 15;
  let activeTab = "structure";
  let lastResult = null;
  let renderedDiagramCanvases = []; // { title, canvas }

  const el = {
    ideaInput: document.getElementById("projIdeaInput"),
    ideaError: document.getElementById("projIdeaError"),
    studentName: document.getElementById("projStudentName"),
    college: document.getElementById("projCollege"),
    subjectSelect: document.getElementById("projSubjectSelect"),
    subTypeSelect: document.getElementById("projSubTypeSelect"),
    tierGrid: document.getElementById("projTierGrid"),
    customAddonsPanel: document.getElementById("customAddonsPanel"),
    customTierPriceBadge: document.getElementById("customTierPriceBadge"),
    customCapBadge: document.getElementById("customCapBadge"),
    generateBtn: document.getElementById("generateProjBtn"),
    viewer: document.getElementById("projOutputViewer"),
    diagramsContainer: document.getElementById("projDiagramsContainer"),
    copyBtn: document.getElementById("copyProjTabBtn"),
    mdBtn: document.getElementById("downloadProjMdBtn"),
    docxBtn: document.getElementById("downloadProjDocxBtn"),
    zipBtn: document.getElementById("downloadProjZipBtn"),
  };

  function populateSubTypes() {
    const options = SUBTYPE_MAP[el.subjectSelect.value] || ["General Project"];
    el.subTypeSelect.innerHTML = options
      .map((opt) => `<option value="${opt}">${opt}</option>`)
      .join("");
  }

  function drawDiagramCanvas(spec) {
    const canvas = document.createElement("canvas");
    canvas.width = 760;
    canvas.height = spec.kind === "barchart" ? 280 : 230;
    const ctx = canvas.getContext("2d");

    // Warm paper background
    ctx.fillStyle = "#fdfcf8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header bar
    ctx.fillStyle = "#0c0f14";
    ctx.font = "700 15px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(spec.title || "Project Diagram", 22, 32);

    if (spec.kind === "flowchart") {
      const steps = spec.steps || [];
      const boxW = 152;
      const boxH = 54;
      const gap = 28;
      const startX = 24;
      const y = 96;

      steps.forEach((lbl, idx) => {
        const bx = startX + idx * (boxW + gap);
        ctx.fillStyle = idx === steps.length - 1 ? "#ff4713" : "#0c0f14";
        ctx.beginPath();
        ctx.roundRect(bx, y, boxW, boxH, 10);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.font = "600 12.5px 'Plus Jakarta Sans', sans-serif";
        const text = lbl.length > 18 ? lbl.slice(0, 17) + "…" : lbl;
        const tw = ctx.measureText(text).width;
        ctx.fillText(text, bx + (boxW - tw) / 2, y + 32);

        if (idx < steps.length - 1) {
          const ax1 = bx + boxW + 4;
          const ax2 = bx + boxW + gap - 4;
          const ay = y + boxH / 2;
          ctx.strokeStyle = "#ff4713";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(ax1, ay);
          ctx.lineTo(ax2, ay);
          ctx.lineTo(ax2 - 6, ay - 5);
          ctx.moveTo(ax2, ay);
          ctx.lineTo(ax2 - 6, ay + 5);
          ctx.stroke();
        }
      });
    } else if (spec.kind === "blocks") {
      const layers = spec.layers || [];
      const boxW = 216;
      const boxH = 92;
      const gap = 26;
      const startX = 26;
      const y = 76;

      layers.forEach((layer, idx) => {
        const bx = startX + idx * (boxW + gap);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = idx === 1 ? "#ff4713" : "#0c0f14";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, y, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = idx === 1 ? "#ff4713" : "#0c0f14";
        ctx.font = "700 13.5px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(layer.name, bx + 14, y + 32);

        ctx.fillStyle = "#475569";
        ctx.font = "500 12px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(String(layer.detail || "").slice(0, 28), bx + 14, y + 58);

        if (idx < layers.length - 1) {
          const ax1 = bx + boxW + 4;
          const ax2 = bx + boxW + gap - 4;
          const ay = y + boxH / 2;
          ctx.strokeStyle = "#0c0f14";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ax1, ay);
          ctx.lineTo(ax2, ay);
          ctx.lineTo(ax2 - 5, ay - 4);
          ctx.moveTo(ax2, ay);
          ctx.lineTo(ax2 - 5, ay + 4);
          ctx.stroke();
        }
      });
    } else if (spec.kind === "barchart") {
      const bars = spec.bars || [];
      const padL = 54;
      const padT = 62;
      const chartW = 650;
      const chartH = 170;
      const maxV = Math.max(10, ...bars.map((b) => b.value));

      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padL, padT);
      ctx.lineTo(padL, padT + chartH);
      ctx.lineTo(padL + chartW, padT + chartH);
      ctx.stroke();

      const slot = chartW / Math.max(1, bars.length);
      const bw = Math.min(72, slot * 0.52);

      bars.forEach((b, idx) => {
        const bh = (b.value / maxV) * (chartH - 24);
        const bx = padL + idx * slot + (slot - bw) / 2;
        const by = padT + chartH - bh;

        ctx.fillStyle = idx === bars.length - 1 ? "#ff4713" : "#0c0f14";
        ctx.fillRect(bx, by, bw, bh);

        ctx.fillStyle = "#0c0f14";
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.fillText(`${b.value}%`, bx + bw / 2 - 14, by - 7);

        ctx.fillStyle = "#475569";
        ctx.font = "600 12px 'Plus Jakarta Sans', sans-serif";
        ctx.fillText(b.label, bx + bw / 2 - 18, padT + chartH + 20);
      });
    }

    return canvas;
  }

  function renderDiagrams() {
    el.diagramsContainer.innerHTML = "";
    renderedDiagramCanvases = [];
    if (!lastResult || !lastResult.diagrams) return;

    lastResult.diagrams.forEach((spec) => {
      const card = document.createElement("div");
      card.className = "diagram-card";
      const canvas = drawDiagramCanvas(spec);
      renderedDiagramCanvases.push({ title: spec.title, canvas });
      card.appendChild(canvas);
      el.diagramsContainer.appendChild(card);
    });
  }

  function getActiveText() {
    if (!lastResult) return "";
    if (activeTab === "analysis") return lastResult.coreAnalysisText;
    if (activeTab === "docs") return lastResult.documentationText;
    if (activeTab === "diagrams") {
      return lastResult.diagrams.map((d) => d.title).join("\n");
    }
    return lastResult.structureText;
  }

  function updateTabView() {
    if (!lastResult) return;
    if (activeTab === "diagrams") {
      el.viewer.classList.add("hidden");
      el.diagramsContainer.classList.remove("hidden");
    } else {
      el.diagramsContainer.classList.add("hidden");
      el.viewer.classList.remove("hidden");
      el.viewer.textContent = getActiveText();
    }
  }

  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(",")[1];
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  document.addEventListener("DOMContentLoaded", () => {
    populateSubTypes();
    el.subjectSelect.addEventListener("change", populateSubTypes);

    el.ideaInput.addEventListener("input", () => {
      if (el.ideaInput.value.trim()) el.ideaError.classList.add("hidden");
    });

    let isCustomTier = false;

    function computeCustomPrice() {
      let selectedAddOnsSum = 0;
      document.querySelectorAll(".custom-addon-check:checked").forEach((chk) => {
        selectedAddOnsSum += Number(chk.dataset.addonPrice) || 0;
      });
      const clamped = Math.min(100, Math.max(10, 10 + selectedAddOnsSum));
      if (el.customTierPriceBadge) el.customTierPriceBadge.textContent = `₹${clamped}`;
      if (el.customCapBadge) {
        const atCeiling = 10 + selectedAddOnsSum >= 100;
        el.customCapBadge.textContent = atCeiling ? "Capped at ₹100 Max" : "Max ₹100";
        el.customCapBadge.className = atCeiling ? "badge badge-vermilion" : "badge";
      }
      return clamped;
    }

    el.tierGrid.addEventListener("click", (e) => {
      const card = e.target.closest(".tier-card");
      if (!card) return;
      isCustomTier = card.dataset.tier === "custom";
      if (el.customAddonsPanel) {
        el.customAddonsPanel.style.display = isCustomTier ? "flex" : "none";
      }
      activeTierPrice = isCustomTier ? computeCustomPrice() : Number(card.dataset.price) || 15;
      el.tierGrid.querySelectorAll(".tier-card").forEach((c) => {
        const match = c === card;
        c.classList.toggle("active", match);
        c.setAttribute("aria-checked", match ? "true" : "false");
      });
      el.generateBtn.textContent = isCustomTier
        ? `Generate Custom Project (₹${activeTierPrice}) →`
        : `Generate Project (₹${activeTierPrice}) →`;
    });

    document.querySelectorAll(".custom-addon-check").forEach((chk) => {
      chk.addEventListener("change", () => {
        if (!isCustomTier) return;
        activeTierPrice = computeCustomPrice();
        el.generateBtn.textContent = `Generate Custom Project (₹${activeTierPrice}) →`;
      });
    });

    document.querySelectorAll(".tab-row .filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-row .filter-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeTab = btn.dataset.tab;
        updateTabView();
      });
    });

    el.generateBtn.addEventListener("click", async () => {
      const idea = el.ideaInput.value.trim();
      if (!idea) {
        el.ideaError.classList.remove("hidden");
        el.ideaInput.focus();
        return;
      }
      el.ideaError.classList.add("hidden");
      el.generateBtn.disabled = true;

      try {
        // // [API_SLOT: POST /api/wallet/deduct]
        const walletRes = await window.HandwritingApiSlots.deductFlatFee({
          amount: activeTierPrice,
          label: isCustomTier ? `Custom Project (₹${activeTierPrice})` : `Project Maker (₹${activeTierPrice})`,
        });
        window.AppShell.refreshWallet();

        if (!walletRes.ok) {
          window.AppShell.showToast(walletRes.error, "error");
          return;
        }

        const genRes = await window.HandwritingApiSlots.generateProject({
          idea,
          subjectCategory: el.subjectSelect.value,
          subType: el.subTypeSelect.value,
          tierPrice: activeTierPrice,
          studentMeta: {
            name: el.studentName.value.trim(),
            college: el.college.value.trim(),
          },
        });

        if (genRes.ok) {
          lastResult = genRes;
          renderDiagrams();
          updateTabView();
          window.AppShell.showToast(`Generated ${genRes.tierName} (₹${activeTierPrice} deducted).`, "success");
        }
      } finally {
        el.generateBtn.disabled = false;
      }
    });

    el.copyBtn.addEventListener("click", async () => {
      const txt = getActiveText();
      if (!txt) return;
      await navigator.clipboard.writeText(txt);
      window.AppShell.showToast("Copied current tab to clipboard!", "success");
    });

    el.mdBtn.addEventListener("click", () => {
      if (!lastResult) {
        window.AppShell.showToast("Generate a project first.", "error");
        return;
      }
      const md = [
        lastResult.documentationText,
        `\n## Structure / Index\n\`\`\`\n${lastResult.structureText}\n\`\`\``,
        `\n## Core Code / Analysis\n\`\`\`\n${lastResult.coreAnalysisText}\n\`\`\``,
      ].join("\n");
      const blob = new Blob([md], { type: "text/markdown" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${lastResult.slug}.md`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    // Export Word (.docx) with formatted sections + rendered diagram PNGs
    el.docxBtn.addEventListener("click", async () => {
      if (!lastResult) {
        window.AppShell.showToast("Generate a project first.", "error");
        return;
      }
      if (!window.JSZip) {
        window.AppShell.showToast("JSZip is still loading.", "error");
        return;
      }

      const zip = new window.JSZip();
      const textLines = [
        ...lastResult.documentationText.split(/\r?\n/),
        "",
        "=== STRUCTURE / INDEX ===",
        ...lastResult.structureText.split(/\r?\n/),
        "",
        "=== CORE CODE / ANALYSIS ===",
        ...lastResult.coreAnalysisText.split(/\r?\n/),
      ];

      const bodyParagraphs = textLines.map(
        (line) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
      );

      const rels = [];
      const emuW = 5943600; // ~6.5 in
      const emuH = 1981200; // proportional

      renderedDiagramCanvases.forEach((item, idx) => {
        const rId = `rId${idx + 1}`;
        const fname = `diagram${idx + 1}.png`;
        zip.file(`word/media/${fname}`, dataUrlToUint8Array(item.canvas.toDataURL("image/png")));
        rels.push(
          `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${fname}"/>`
        );
        bodyParagraphs.push(`
          <w:p>
            <w:r>
              <w:drawing>
                <wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
                  <wp:extent cx="${emuW}" cy="${emuH}"/>
                  <wp:docPr id="${idx + 1}" name="${fname}"/>
                  <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
                    <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                      <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                        <pic:nvPicPr><pic:cNvPr id="${idx + 1}" name="${fname}"/><pic:cNvPicPr/></pic:nvPicPr>
                        <pic:blipFill>
                          <a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>
                          <a:stretch><a:fillRect/></a:stretch>
                        </pic:blipFill>
                        <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuW}" cy="${emuH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
                      </pic:pic>
                    </a:graphicData>
                  </a:graphic>
                </wp:inline>
              </w:drawing>
            </w:r>
          </w:p>
        `);
      });

      zip.file(
        "[Content_Types].xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
      );
      zip.file(
        "_rels/.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`
      );
      zip.file(
        "word/_rels/document.xml.rels",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join("")}</Relationships>`
      );
      zip.file(
        "word/document.xml",
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${bodyParagraphs.join("")}</w:body></w:document>`
      );

      const blob = await zip.generateAsync({
        type: "blob",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${lastResult.slug}-report.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      window.AppShell.showToast("Exported Word (.docx) with diagrams!", "success");
    });

    // Export .zip bundle
    el.zipBtn.addEventListener("click", async () => {
      if (!lastResult) {
        window.AppShell.showToast("Generate a project first.", "error");
        return;
      }
      if (!window.JSZip) return;

      const zip = new window.JSZip();
      const root = zip.folder(lastResult.slug);
      root.file("README.md", lastResult.documentationText);
      root.file("STRUCTURE.txt", lastResult.structureText);
      const ext = lastResult.subType.toLowerCase().includes("python") ? "py" : "txt";
      root.file(`CORE_WORK.${ext}`, lastResult.coreAnalysisText);

      const diagFolder = root.folder("diagrams");
      renderedDiagramCanvases.forEach((item, idx) => {
        diagFolder.file(`diagram-${idx + 1}.png`, dataUrlToUint8Array(item.canvas.toDataURL("image/png")));
      });

      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${lastResult.slug}-bundle.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
      window.AppShell.showToast("Downloaded full project ZIP bundle!", "success");
    });
  });
})();
