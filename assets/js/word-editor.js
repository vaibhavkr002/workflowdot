/**
 * word-editor.js
 * ---------------------------------------------------------------------------
 * 100% Deterministic, Zero-AI Interactive Browser Word Editor (.docx).
 * Includes Format Painter, Change Case, Hyperlinks, Symbols Popover,
 * Captions, Portrait/Landscape, Different First Page, Document Outline,
 * Review Comments, Selected Word Count, and OpenXML .docx export (JSZip).
 */

(function () {
  "use strict";

  const TEMPLATES = {
    blank: `<h1>Untitled Document</h1><p>Start typing your document here...</p>`,
    assignment: `<h1>Subject Assignment Report</h1><p><strong>Name:</strong> Student Name &nbsp;|&nbsp; <strong>Roll No:</strong> CS-2026-01</p><h2>1. Problem Statement</h2><p>State the core objective and scope of this assignment clearly.</p><h2>2. Methodology &amp; Analysis</h2><p>Present your step-by-step approach, observations, and supporting data.</p><table><thead><tr><th>Stage</th><th>Input</th><th>Expected Output</th></tr></thead><tbody><tr><td>Phase 1</td><td>Raw Data</td><td>Cleaned Dataset</td></tr><tr><td>Phase 2</td><td>Model</td><td>Verified Results</td></tr></tbody></table><p class="word-caption">Table 1: Methodology Stages &amp; Expected Deliverables</p><h2>3. Conclusion</h2><p>Summarize key takeaways and measurable outcomes.</p>`,
    letter: `<p><strong>To,</strong><br/>The Program Coordinator,<br/>Department of Computer Science</p><p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p><p><strong>Subject:</strong> Application for Project / Internship Approval</p><p>Respected Sir/Madam,</p><p>I am writing to request approval for my upcoming capstone project proposal. Attached is the structured synopsis and timeline for your kind review.</p><p>Thanking you,<br/><strong>Your Name</strong></p>`,
    report: `<h1>Capstone Project Report</h1><blockquote>Executive Summary: This report documents the architecture, implementation, and evaluation metrics of the proposed system.</blockquote><h2>1. Introduction</h2><p>Outline background context and motivation.</p><div class="word-callout-box"><strong>System Flow:</strong> Input Layer &rarr; Processing Engine &rarr; Validation &amp; Output</div><p class="word-caption">Figure 1: High-Level Processing Pipeline</p><h2>2. Comparative Metrics</h2><table><thead><tr><th>Metric</th><th>Baseline</th><th>Optimized</th></tr></thead><tbody><tr><td>Latency</td><td>420 ms</td><td>115 ms</td></tr><tr><td>Accuracy</td><td>78%</td><td>94%</td></tr></tbody></table>`,
  };

  let copiedFormat = null; // Format Painter style snapshot
  let comments = []; // In-memory review comments
  let captionCounter = { Table: 1, Figure: 1 };

  const el = {
    workspace: document.getElementById("wordWorkspace"),
    body: document.getElementById("wordEditorBody"),
    sheet: document.getElementById("wordSheet"),
    scaler: document.getElementById("wordSheetScaler"),
    headerBar: document.getElementById("wordHeaderBar"),
    footerBar: document.getElementById("wordFooterBar"),
    headerText: document.getElementById("wordHeaderText"),
    footerText: document.getElementById("wordFooterText"),
    headerDate: document.getElementById("wordHeaderDate"),
    hfToggle: document.getElementById("wordHfToggle"),
    diffFirstPage: document.getElementById("wordDiffFirstPage"),

    newDocBtn: document.getElementById("wordNewDocBtn"),
    templateSelect: document.getElementById("wordTemplateSelect"),
    openDocxInput: document.getElementById("wordOpenDocxInput"),
    toggleFindBtn: document.getElementById("wordToggleFindBtn"),
    toggleOutlineBtn: document.getElementById("wordToggleOutlineBtn"),
    toggleCommentsBtn: document.getElementById("wordToggleCommentsBtn"),

    findBar: document.getElementById("wordFindBar"),
    findInput: document.getElementById("wordFindInput"),
    replaceInput: document.getElementById("wordReplaceInput"),
    replaceAllBtn: document.getElementById("wordReplaceAllBtn"),
    closeFindBtn: document.getElementById("wordCloseFindBtn"),

    exportPdfBtn: document.getElementById("wordExportPdfBtn"),
    exportDocxBtn: document.getElementById("wordExportDocxBtn"),
    statExportPdfBtn: document.getElementById("statExportPdfBtn"),
    statExportDocxBtn: document.getElementById("statExportDocxBtn"),

    formatPainterBtn: document.getElementById("wordFormatPainterBtn"),
    caseSelect: document.getElementById("wordCaseSelect"),
    blockSelect: document.getElementById("wordBlockSelect"),
    fontSelect: document.getElementById("wordFontSelect"),
    fontSizeInput: document.getElementById("wordFontSizeInput"),
    foreColor: document.getElementById("wordForeColor"),
    hiliteColor: document.getElementById("wordHiliteColor"),
    lineSpacingSelect: document.getElementById("wordLineSpacingSelect"),

    addLinkBtn: document.getElementById("wordAddLinkBtn"),
    symbolsBtn: document.getElementById("wordSymbolsBtn"),
    symbolsPopover: document.getElementById("wordSymbolsPopover"),
    insertTableBtn: document.getElementById("wordInsertTableBtn"),
    addRowBtn: document.getElementById("wordAddRowBtn"),
    addColBtn: document.getElementById("wordAddColBtn"),
    insertImgInput: document.getElementById("wordInsertImgInput"),
    captionBtn: document.getElementById("wordCaptionBtn"),
    insertDiagramBtn: document.getElementById("wordInsertDiagramBtn"),
    insertHrBtn: document.getElementById("wordInsertHrBtn"),
    insertBreakBtn: document.getElementById("wordInsertBreakBtn"),
    orientSelect: document.getElementById("wordOrientSelect"),

    outlinePanel: document.getElementById("wordOutlinePanel"),
    outlineList: document.getElementById("wordOutlineList"),
    commentsPanel: document.getElementById("wordCommentsPanel"),
    commentsList: document.getElementById("wordCommentsList"),
    addCommentBtn: document.getElementById("wordAddCommentBtn"),

    statPages: document.getElementById("statPages"),
    statWords: document.getElementById("statWords"),
    statSelectedWords: document.getElementById("statSelectedWords"),
    statChars: document.getElementById("statChars"),
    marginSelect: document.getElementById("wordMarginSelect"),
    zoomSelect: document.getElementById("wordZoomSelect"),
  };

  function updateOutline() {
    const headings = Array.from(el.body.querySelectorAll("h1, h2, h3"));
    if (!headings.length) {
      el.outlineList.innerHTML = `<span style="font-size:12px;color:#64748b;">Add Heading 1–3 to see outline.</span>`;
      return;
    }

    el.outlineList.innerHTML = "";
    headings.forEach((h) => {
      const level = Number(h.tagName.slice(1));
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "outline-item";
      btn.style.paddingLeft = `${8 + (level - 1) * 12}px`;
      btn.style.fontWeight = level === 1 ? "700" : "500";
      btn.textContent = h.textContent.trim() || `Heading ${level}`;
      btn.addEventListener("click", () => {
        h.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      el.outlineList.appendChild(btn);
    });
  }

  function updateStats() {
    const text = (el.body.innerText || "").trim();
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const chars = text.length;
    const manualBreaks = el.body.querySelectorAll(".word-page-break").length;
    const heightPages = Math.max(1, Math.ceil(el.body.scrollHeight / 980));
    const totalPages = Math.max(1 + manualBreaks, heightPages);

    el.statWords.textContent = `Words: ${words}`;
    el.statChars.textContent = `Characters: ${chars}`;
    el.statPages.textContent = `Pages: ${totalPages}`;
    updateOutline();
  }

  function updateSelectionStats() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !el.body.contains(sel.anchorNode)) {
      el.statSelectedWords.classList.add("hidden");
      return;
    }
    const selText = sel.toString().trim();
    const selWords = selText ? selText.split(/\s+/).filter(Boolean).length : 0;
    if (selWords > 0) {
      el.statSelectedWords.textContent = `Selected: ${selWords}w`;
      el.statSelectedWords.classList.remove("hidden");
    } else {
      el.statSelectedWords.classList.add("hidden");
    }
  }

  function exec(cmd, value = null) {
    el.body.focus();
    document.execCommand(cmd, false, value);
    updateStats();
  }

  function applyFontSizePx(px) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (range.collapsed) return;
    const span = document.createElement("span");
    span.style.fontSize = `${px}px`;
    span.appendChild(range.extractContents());
    range.insertNode(span);
    updateStats();
  }

  function transformSelectedCase(mode) {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const raw = sel.toString();
    let next = raw;
    if (mode === "upper") next = raw.toUpperCase();
    else if (mode === "lower") next = raw.toLowerCase();
    else if (mode === "title") {
      next = raw.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    } else if (mode === "sentence") {
      next = raw.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g, (c) => c.toUpperCase());
    }
    exec("insertText", next);
  }

  function renderComments() {
    if (!comments.length) {
      el.commentsList.innerHTML = `<span style="font-size:12px;color:#64748b;">Select text and click + Add to attach a local review note.</span>`;
      return;
    }
    el.commentsList.innerHTML = "";
    comments.forEach((c) => {
      const card = document.createElement("div");
      card.className = `comment-card ${c.resolved ? "resolved" : ""}`;
      card.innerHTML = `
        <div style="font-family:var(--font-mono);font-size:10.5px;color:#64748b;">"${c.excerpt}"</div>
        <div style="font-weight:600;color:#0f172a;">${c.note}</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="rb-btn" style="padding:2px 7px;font-size:11px;" data-resolve="${c.id}">${c.resolved ? "Reopen" : "Resolve"}</button>
          <button type="button" class="rb-btn" style="padding:2px 7px;font-size:11px;color:#e11d48;" data-del="${c.id}">Delete</button>
        </div>
      `;
      el.commentsList.appendChild(card);
    });
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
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

  function findClosestTable() {
    const sel = window.getSelection();
    if (!sel || !sel.anchorNode) return null;
    const node = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
    return node ? node.closest("table") : null;
  }

  function refreshHeaderFooterVisibility() {
    const show = el.hfToggle.checked && !el.diffFirstPage.checked;
    el.headerBar.classList.toggle("hidden", !show);
    el.footerBar.classList.toggle("hidden", !show);
  }

  function refreshWorkspaceColumns() {
    el.workspace.classList.toggle("no-outline", el.outlinePanel.classList.contains("hidden"));
    el.workspace.classList.toggle("no-comments", el.commentsPanel.classList.contains("hidden"));
  }

  async function exportToDocx() {
    if (!window.JSZip) {
      window.AppShell.showToast("JSZip is still loading.", "error");
      return;
    }

    const zip = new window.JSZip();
    const paragraphsXml = [];
    const rels = [];
    let imgCount = 0;

    function processNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent.trim();
        if (t) paragraphsXml.push(`<w:p><w:r><w:t xml:space="preserve">${escapeXml(t)}</w:t></w:r></w:p>`);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.tagName.toUpperCase();

      if (node.classList.contains("word-page-break")) {
        paragraphsXml.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
        return;
      }

      if (tag === "HR") {
        paragraphsXml.push(`<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="CBD5E1"/></w:pBdr></w:pPr></w:p>`);
        return;
      }

      if (tag === "TABLE") {
        const rows = Array.from(node.querySelectorAll("tr"));
        const rowsXml = rows
          .map((tr) => {
            const cells = Array.from(tr.querySelectorAll("th, td"));
            const cellsXml = cells
              .map(
                (cell) =>
                  `<w:tc><w:tcPr><w:tcBorders><w:top w:val="single" w:sz="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:color="CBD5E1"/></w:tcBorders></w:tcPr><w:p><w:r><w:t xml:space="preserve">${escapeXml(cell.textContent.trim())}</w:t></w:r></w:p></w:tc>`
              )
              .join("");
            return `<w:tr>${cellsXml}</w:tr>`;
          })
          .join("");
        paragraphsXml.push(`<w:tbl>${rowsXml}</w:tbl>`);
        return;
      }

      if (tag === "UL" || tag === "OL") {
        const items = Array.from(node.querySelectorAll("li"));
        items.forEach((li, idx) => {
          const prefix = tag === "OL" ? `${idx + 1}. ` : "• ";
          paragraphsXml.push(
            `<w:p><w:r><w:t xml:space="preserve">${escapeXml(prefix + li.textContent.trim())}</w:t></w:r></w:p>`
          );
        });
        return;
      }

      const imgs = node.tagName === "IMG" ? [node] : Array.from(node.querySelectorAll("img"));
      if (imgs.length > 0 && node.textContent.trim() === "") {
        imgs.forEach((imgEl) => {
          if (!imgEl.src.startsWith("data:image/")) return;
          imgCount++;
          const rId = `rIdImg${imgCount}`;
          const isPng = imgEl.src.includes("image/png");
          const fname = `image${imgCount}.${isPng ? "png" : "jpg"}`;
          zip.file(`word/media/${fname}`, dataUrlToUint8Array(imgEl.src));
          rels.push(
            `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${fname}"/>`
          );
          const emuW = 4572000;
          const emuH = Math.round(emuW * ((imgEl.naturalHeight || 300) / Math.max(1, imgEl.naturalWidth || 400)));
          paragraphsXml.push(
            `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${emuW}" cy="${emuH}"/><wp:docPr id="${imgCount}" name="${fname}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${imgCount}" name="${fname}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emuW}" cy="${emuH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
          );
        });
        return;
      }

      const isHeading = ["H1", "H2", "H3"].includes(tag);
      const sz = tag === "H1" ? 36 : tag === "H2" ? 28 : tag === "H3" ? 24 : 22;
      const boldTag = isHeading || node.querySelector("strong, b") ? "<w:b/>" : "";
      const italicTag = node.querySelector("em, i") || node.classList.contains("word-caption") ? "<w:i/>" : "";
      const underTag = node.querySelector("u") ? '<w:u w:val="single"/>' : "";

      paragraphsXml.push(
        `<w:p><w:r><w:rPr>${boldTag}${italicTag}${underTag}<w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(node.textContent.trim())}</w:t></w:r></w:p>`
      );
    }

    if (el.hfToggle.checked && !el.diffFirstPage.checked && el.headerText.textContent.trim()) {
      paragraphsXml.push(
        `<w:p><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="64748B"/></w:rPr><w:t>${escapeXml(el.headerText.textContent.trim())}</w:t></w:r></w:p>`
      );
    }

    Array.from(el.body.childNodes).forEach(processNode);

    if (el.hfToggle.checked && !el.diffFirstPage.checked && el.footerText.textContent.trim()) {
      paragraphsXml.push(
        `<w:p><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="64748B"/></w:rPr><w:t>${escapeXml(el.footerText.textContent.trim())}</w:t></w:r></w:p>`
      );
    }

    zip.file(
      "[Content_Types].xml",
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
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
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphsXml.join("")}</w:body></w:document>`
    );

    const blob = await zip.generateAsync({
      type: "blob",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "workflow-document.docx";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    window.AppShell.showToast("Downloaded .docx document!", "success");
  }

  document.addEventListener("DOMContentLoaded", () => {
    el.headerDate.textContent = new Date().toLocaleDateString();
    updateStats();

    el.body.addEventListener("input", updateStats);
    document.addEventListener("selectionchange", updateSelectionStats);

    // Ribbon commands
    document.querySelectorAll(".rb-btn[data-cmd]").forEach((btn) => {
      btn.addEventListener("click", () => exec(btn.dataset.cmd));
    });

    // Format Painter
    el.formatPainterBtn.addEventListener("click", () => {
      const sel = window.getSelection();
      if (!sel || !sel.anchorNode || !el.body.contains(sel.anchorNode)) {
        window.AppShell.showToast("Place cursor in formatted text first, then click Format Painter.", "info");
        return;
      }
      const node = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
      const cs = window.getComputedStyle(node);
      copiedFormat = {
        fontFamily: cs.fontFamily,
        fontSize: cs.fontSize,
        color: cs.color,
        fontWeight: cs.fontWeight,
        fontStyle: cs.fontStyle,
        textDecorationLine: cs.textDecorationLine,
        textAlign: cs.textAlign,
      };
      el.formatPainterBtn.classList.add("active");
      window.AppShell.showToast("Format copied! Highlight target text to apply.", "info");
    });

    el.body.addEventListener("mouseup", () => {
      if (!copiedFormat) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

      const range = sel.getRangeAt(0);
      const span = document.createElement("span");
      span.style.fontFamily = copiedFormat.fontFamily;
      span.style.fontSize = copiedFormat.fontSize;
      span.style.color = copiedFormat.color;
      span.style.fontWeight = copiedFormat.fontWeight;
      span.style.fontStyle = copiedFormat.fontStyle;
      if (copiedFormat.textDecorationLine && copiedFormat.textDecorationLine !== "none") {
        span.style.textDecoration = copiedFormat.textDecorationLine;
      }
      span.appendChild(range.extractContents());
      range.insertNode(span);

      copiedFormat = null;
      el.formatPainterBtn.classList.remove("active");
      updateStats();
    });

    // Change Case
    el.caseSelect.addEventListener("change", () => {
      if (el.caseSelect.value) {
        transformSelectedCase(el.caseSelect.value);
        el.caseSelect.value = "";
      }
    });

    el.blockSelect.addEventListener("change", () => exec("formatBlock", el.blockSelect.value));
    el.fontSelect.addEventListener("change", () => exec("fontName", el.fontSelect.value));
    el.fontSizeInput.addEventListener("change", () => {
      applyFontSizePx(Math.max(8, Math.min(72, Number(el.fontSizeInput.value) || 15)));
    });

    el.foreColor.addEventListener("input", () => exec("foreColor", el.foreColor.value));
    el.hiliteColor.addEventListener("input", () => exec("hiliteColor", el.hiliteColor.value));
    el.lineSpacingSelect.addEventListener("change", () => {
      el.body.style.lineHeight = el.lineSpacingSelect.value;
    });

    // Hyperlink
    el.addLinkBtn.addEventListener("click", () => {
      const selText = window.getSelection()?.toString().trim() || "Reference Link";
      const url = window.prompt("Enter URL (https://...):", "https://");
      if (!url) return;
      exec("insertHTML", `<a href="${url}" target="_blank" rel="noopener noreferrer">${selText}</a>`);
    });

    // Symbols Popover
    el.symbolsBtn.addEventListener("click", () => {
      el.symbolsPopover.classList.toggle("hidden");
    });

    el.symbolsPopover.addEventListener("click", (e) => {
      const btn = e.target.closest(".sym-btn");
      if (!btn) return;
      exec("insertText", btn.textContent);
      el.symbolsPopover.classList.add("hidden");
    });

    // Templates & Open .docx
    el.newDocBtn.addEventListener("click", () => {
      el.body.innerHTML = TEMPLATES.blank;
      updateStats();
    });

    el.templateSelect.addEventListener("change", () => {
      const key = el.templateSelect.value;
      if (key && TEMPLATES[key]) {
        el.body.innerHTML = TEMPLATES[key];
        updateStats();
      }
      el.templateSelect.value = "";
    });

    el.openDocxInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!window.mammoth) {
        window.AppShell.showToast("Mammoth .docx reader is still loading.", "error");
        return;
      }
      try {
        const res = await window.mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        el.body.innerHTML = res.value || "<p></p>";
        updateStats();
        window.AppShell.showToast(`Opened ${file.name} in browser.`, "success");
      } catch (err) {
        window.AppShell.showToast("Failed to open .docx: " + err.message, "error");
      }
      e.target.value = "";
    });

    // Find & Replace
    el.toggleFindBtn.addEventListener("click", () => el.findBar.classList.toggle("hidden"));
    el.closeFindBtn.addEventListener("click", () => el.findBar.classList.add("hidden"));
    el.replaceAllBtn.addEventListener("click", () => {
      const find = el.findInput.value;
      if (!find) return;
      const rep = el.replaceInput.value;
      const walker = document.createTreeWalker(el.body, NodeFilter.SHOW_TEXT);
      let node;
      let count = 0;
      while ((node = walker.nextNode())) {
        if (node.nodeValue.includes(find)) {
          const parts = node.nodeValue.split(find);
          count += parts.length - 1;
          node.nodeValue = parts.join(rep);
        }
      }
      updateStats();
      window.AppShell.showToast(`Replaced ${count} occurrence(s).`, "info");
    });

    // Tables, Images, Captions, Diagrams, Breaks
    el.insertTableBtn.addEventListener("click", () => {
      const html = `<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Data 1</td><td>Data 2</td><td>Data 3</td></tr><tr><td>Data 4</td><td>Data 5</td><td>Data 6</td></tr></tbody></table><p></p>`;
      exec("insertHTML", html);
    });

    el.addRowBtn.addEventListener("click", () => {
      const tbl = findClosestTable();
      if (!tbl) return;
      const cols = tbl.rows[0]?.cells.length || 3;
      const tr = tbl.insertRow();
      for (let i = 0; i < cols; i++) {
        const td = tr.insertCell();
        td.textContent = "Cell";
      }
    });

    el.addColBtn.addEventListener("click", () => {
      const tbl = findClosestTable();
      if (!tbl) return;
      Array.from(tbl.rows).forEach((tr, rIdx) => {
        const cell = document.createElement(rIdx === 0 ? "th" : "td");
        cell.textContent = rIdx === 0 ? "Header" : "Cell";
        tr.appendChild(cell);
      });
    });

    el.insertImgInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        exec("insertHTML", `<div class="word-img-wrap"><img src="${reader.result}" style="width:360px;" alt="Inserted image"/></div><p></p>`);
      };
      reader.readAsDataURL(file);
      e.target.value = "";
    });

    el.captionBtn.addEventListener("click", () => {
      const kind = findClosestTable() ? "Table" : "Figure";
      const num = captionCounter[kind]++;
      const label = window.prompt(`Enter ${kind} caption:`, `${kind} ${num}: Summary Description`);
      if (!label) return;
      exec("insertHTML", `<p class="word-caption">${label}</p><p></p>`);
    });

    el.insertDiagramBtn.addEventListener("click", () => {
      exec("insertHTML", `<div class="word-callout-box"><strong>Diagram / Flow:</strong> Step A &rarr; Step B &rarr; Step C</div><p></p>`);
    });

    el.insertHrBtn.addEventListener("click", () => exec("insertHTML", `<hr/><p></p>`));
    el.insertBreakBtn.addEventListener("click", () => {
      exec("insertHTML", `<div class="word-page-break" contenteditable="false">— PAGE BREAK —</div><p></p>`);
    });

    // Page Setup & Side Panels
    el.orientSelect.addEventListener("change", () => {
      el.sheet.classList.toggle("landscape", el.orientSelect.value === "landscape");
    });

    el.hfToggle.addEventListener("change", refreshHeaderFooterVisibility);
    el.diffFirstPage.addEventListener("change", refreshHeaderFooterVisibility);

    el.toggleOutlineBtn.addEventListener("click", () => {
      el.outlinePanel.classList.toggle("hidden");
      el.toggleOutlineBtn.classList.toggle("active", !el.outlinePanel.classList.contains("hidden"));
      refreshWorkspaceColumns();
    });

    el.toggleCommentsBtn.addEventListener("click", () => {
      el.commentsPanel.classList.toggle("hidden");
      el.toggleCommentsBtn.classList.toggle("active", !el.commentsPanel.classList.contains("hidden"));
      refreshWorkspaceColumns();
    });

    // Review Comments
    el.addCommentBtn.addEventListener("click", () => {
      const excerpt = (window.getSelection()?.toString().trim() || "Document Section").slice(0, 38);
      const note = window.prompt(`Add review comment for "${excerpt}":`);
      if (!note) return;
      comments.unshift({ id: "c_" + Date.now(), excerpt, note, resolved: false });
      renderComments();
    });

    el.commentsList.addEventListener("click", (e) => {
      const resId = e.target.dataset.resolve;
      const delId = e.target.dataset.del;
      if (resId) {
        const target = comments.find((c) => c.id === resId);
        if (target) target.resolved = !target.resolved;
        renderComments();
      } else if (delId) {
        comments = comments.filter((c) => c.id !== delId);
        renderComments();
      }
    });

    // Margin & Zoom Presets
    el.marginSelect.addEventListener("change", () => {
      const val = el.marginSelect.value;
      if (val === "narrow") el.sheet.style.padding = "12.7mm";
      else if (val === "thesis") el.sheet.style.padding = "25.4mm 25.4mm 25.4mm 38.1mm";
      else el.sheet.style.padding = "25.4mm";
    });

    el.zoomSelect.addEventListener("change", () => {
      el.scaler.style.transform = `scale(${el.zoomSelect.value})`;
    });

    // Exports
    el.exportPdfBtn.addEventListener("click", () => window.print());
    el.statExportPdfBtn.addEventListener("click", () => window.print());
    el.exportDocxBtn.addEventListener("click", exportToDocx);
    el.statExportDocxBtn.addEventListener("click", exportToDocx);
  });
})();
