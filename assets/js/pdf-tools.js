/**
 * pdf-tools.js
 * ---------------------------------------------------------------------------
 * Dedicated 100% Client-side PDF Converter (PDF <-> Word, Image <-> PDF,
 * PDF -> PNG) and PDF Page Operations (Merge, Split/Extract, Reorder/Delete).
 * Zero server file storage.
 */

(function () {
  "use strict";

  function triggerDownload(bytes, filename, mime = "application/pdf") {
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  function parsePageRanges(rangeStr, totalPages) {
    const indices = new Set();
    const parts = String(rangeStr || "")
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    for (const part of parts) {
      if (part.includes("-")) {
        const [a, b] = part.split("-").map((n) => parseInt(n.trim(), 10));
        if (Number.isFinite(a) && Number.isFinite(b)) {
          const start = Math.max(1, Math.min(a, b));
          const end = Math.min(totalPages, Math.max(a, b));
          for (let i = start; i <= end; i++) indices.add(i - 1);
        }
      } else {
        const single = parseInt(part, 10);
        if (Number.isFinite(single) && single >= 1 && single <= totalPages) {
          indices.add(single - 1);
        }
      }
    }
    return Array.from(indices).sort((a, b) => a - b);
  }

  function parseOrderedSequence(seqStr, totalPages) {
    return String(seqStr || "")
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= totalPages)
      .map((n) => n - 1);
  }

  function escapeXml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function ensurePdfJsWorker() {
    if (window.pdfjsLib && window.pdfjsLib.GlobalWorkerOptions) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const mergeInput = document.getElementById("mergePdfInput");
    const mergeInfo = document.getElementById("mergePdfInfo");
    const mergeBtn = document.getElementById("mergePdfBtn");

    const imgInput = document.getElementById("imgToPdfInput");
    const imgInfo = document.getElementById("imgToPdfInfo");
    const imgBtn = document.getElementById("imgToPdfBtn");

    const splitInput = document.getElementById("splitPdfInput");
    const splitRange = document.getElementById("splitRangeInput");
    const splitBtn = document.getElementById("splitPdfBtn");

    const reorderInput = document.getElementById("reorderPdfInput");
    const reorderSeq = document.getElementById("reorderSeqInput");
    const reorderBtn = document.getElementById("reorderPdfBtn");

    const pdfToWordInput = document.getElementById("pdfToWordInput");
    const pdfToWordBtn = document.getElementById("pdfToWordBtn");

    const wordToPdfInput = document.getElementById("wordToPdfInput");
    const wordToPdfBtn = document.getElementById("wordToPdfBtn");

    const pdfToPngInput = document.getElementById("pdfToPngInput");
    const pdfToPngBtn = document.getElementById("pdfToPngBtn");

    mergeInput.addEventListener("change", () => {
      mergeInfo.textContent = mergeInput.files.length
        ? `${mergeInput.files.length} PDF file(s) ready.`
        : "No files selected.";
    });

    imgInput.addEventListener("change", () => {
      imgInfo.textContent = imgInput.files.length
        ? `${imgInput.files.length} image(s) ready.`
        : "No images selected.";
    });

    // PDF -> Word (.docx)
    pdfToWordBtn.addEventListener("click", async () => {
      if (!window.pdfjsLib || !window.JSZip) {
        window.AppShell.showToast("PDF.js or JSZip is still loading.", "error");
        return;
      }
      const file = pdfToWordInput.files?.[0];
      if (!file) {
        window.AppShell.showToast("Select a PDF file first.", "error");
        return;
      }

      pdfToWordBtn.disabled = true;
      ensurePdfJsWorker();
      try {
        const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const paragraphs = [];
        for (let p = 1; p <= pdf.numPages; p++) {
          const page = await pdf.getPage(p);
          const content = await page.getTextContent();
          const text = content.items.map((it) => it.str).join(" ").trim();
          paragraphs.push(`<w:p><w:r><w:t>${escapeXml(text || `[Page ${p}]`)}</w:t></w:r></w:p>`);
        }

        const zip = new window.JSZip();
        zip.file(
          "[Content_Types].xml",
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`
        );
        zip.file(
          "_rels/.rels",
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`
        );
        zip.file(
          "word/document.xml",
          `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.join("")}</w:body></w:document>`
        );

        const blob = await zip.generateAsync({
          type: "blob",
          mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });
        triggerDownload(blob, "converted-document.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        window.AppShell.showToast(`Converted ${pdf.numPages} page(s) to Word (.docx)!`, "success");
      } finally {
        pdfToWordBtn.disabled = false;
      }
    });

    // Word (.docx) / Text -> PDF
    wordToPdfBtn.addEventListener("click", async () => {
      if (!window.jspdf || !window.jspdf.jsPDF) return;
      const file = wordToPdfInput.files?.[0];
      if (!file) {
        window.AppShell.showToast("Select a .docx or .txt file first.", "error");
        return;
      }

      wordToPdfBtn.disabled = true;
      try {
        let extractedText = "";
        if (file.name.toLowerCase().endsWith(".docx") && window.JSZip) {
          const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
          const docXml = await zip.file("word/document.xml")?.async("string");
          if (docXml) {
            const xml = new DOMParser().parseFromString(docXml, "application/xml");
            extractedText = Array.from(xml.getElementsByTagName("w:p"))
              .map((n) => n.textContent)
              .join("\n");
          }
        } else {
          extractedText = await file.text();
        }

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
        const lines = pdf.splitTextToSize(extractedText || "Empty document", 515);
        let y = 48;
        for (const line of lines) {
          if (y > 790) {
            pdf.addPage();
            y = 48;
          }
          pdf.text(line, 40, y);
          y += 16;
        }
        pdf.save("converted-from-word.pdf");
        window.AppShell.showToast("Converted to PDF!", "success");
      } finally {
        wordToPdfBtn.disabled = false;
      }
    });

    // Images -> PDF
    imgBtn.addEventListener("click", async () => {
      if (!window.jspdf || !window.jspdf.jsPDF) return;
      if (!imgInput.files.length) {
        window.AppShell.showToast("Select one or more JPG/PNG images first.", "error");
        return;
      }

      imgBtn.disabled = true;
      try {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();

        for (let i = 0; i < imgInput.files.length; i++) {
          const file = imgInput.files[i];
          const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.readAsDataURL(file);
          });
          const dims = await new Promise((resolve) => {
            const img = new Image();
            img.onload = () => resolve({ w: img.width, h: img.height });
            img.src = dataUrl;
          });
          if (i > 0) pdf.addPage();
          const ratio = Math.min((pageW - 40) / dims.w, (pageH - 40) / dims.h);
          const drawW = dims.w * ratio;
          const drawH = dims.h * ratio;
          const fmt = file.type.includes("png") ? "PNG" : "JPEG";
          pdf.addImage(dataUrl, fmt, (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);
        }

        pdf.save("images-bundle.pdf");
        window.AppShell.showToast("Converted images to A4 PDF!", "success");
      } finally {
        imgBtn.disabled = false;
      }
    });

    // PDF -> PNG
    pdfToPngBtn.addEventListener("click", async () => {
      if (!window.pdfjsLib) return;
      const file = pdfToPngInput.files?.[0];
      if (!file) {
        window.AppShell.showToast("Select a PDF file first.", "error");
        return;
      }

      pdfToPngBtn.disabled = true;
      ensurePdfJsWorker();
      try {
        const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const limit = Math.min(pdf.numPages, 10);
        for (let p = 1; p <= limit; p++) {
          const page = await pdf.getPage(p);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
          const link = document.createElement("a");
          link.download = `pdf-page-${p}.png`;
          link.href = canvas.toDataURL("image/png");
          link.click();
        }
        window.AppShell.showToast(`Exported ${limit} PNG page(s)!`, "success");
      } finally {
        pdfToPngBtn.disabled = false;
      }
    });

    // Merge PDFs
    mergeBtn.addEventListener("click", async () => {
      if (!window.PDFLib) return;
      if (mergeInput.files.length < 2) {
        window.AppShell.showToast("Select at least 2 PDF files to merge.", "error");
        return;
      }
      mergeBtn.disabled = true;
      try {
        const mergedPdf = await window.PDFLib.PDFDocument.create();
        for (const file of mergeInput.files) {
          const src = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
          const copied = await mergedPdf.copyPages(src, src.getPageIndices());
          copied.forEach((p) => mergedPdf.addPage(p));
        }
        triggerDownload(await mergedPdf.save(), "merged-document.pdf");
        window.AppShell.showToast("Merged PDF downloaded!", "success");
      } finally {
        mergeBtn.disabled = false;
      }
    });

    // Split / Extract Pages
    splitBtn.addEventListener("click", async () => {
      if (!window.PDFLib) return;
      const file = splitInput.files?.[0];
      if (!file) {
        window.AppShell.showToast("Select a PDF file first.", "error");
        return;
      }
      splitBtn.disabled = true;
      try {
        const src = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
        const indices = parsePageRanges(splitRange.value, src.getPageCount());
        if (!indices.length) {
          window.AppShell.showToast(`Invalid page range (Total: ${src.getPageCount()}).`, "error");
          return;
        }
        const outDoc = await window.PDFLib.PDFDocument.create();
        const copied = await outDoc.copyPages(src, indices);
        copied.forEach((p) => outDoc.addPage(p));
        triggerDownload(await outDoc.save(), "extracted-pages.pdf");
        window.AppShell.showToast(`Extracted ${indices.length} page(s)!`, "success");
      } finally {
        splitBtn.disabled = false;
      }
    });

    // Reorder / Delete Pages
    reorderBtn.addEventListener("click", async () => {
      if (!window.PDFLib) return;
      const file = reorderInput.files?.[0];
      if (!file) {
        window.AppShell.showToast("Select a PDF file first.", "error");
        return;
      }
      reorderBtn.disabled = true;
      try {
        const src = await window.PDFLib.PDFDocument.load(await file.arrayBuffer());
        const seq = parseOrderedSequence(reorderSeq.value, src.getPageCount());
        if (!seq.length) {
          window.AppShell.showToast(`Enter valid page numbers (1 to ${src.getPageCount()}).`, "error");
          return;
        }
        const outDoc = await window.PDFLib.PDFDocument.create();
        const copied = await outDoc.copyPages(src, seq);
        copied.forEach((p) => outDoc.addPage(p));
        triggerDownload(await outDoc.save(), "edited-reordered.pdf");
        window.AppShell.showToast(`Saved ${seq.length} reordered page(s)!`, "success");
      } finally {
        reorderBtn.disabled = false;
      }
    });
  });
})();
