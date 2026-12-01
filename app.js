(() => {
  "use strict";

  // =========================================================================
  // Certificate Template Layout Config (based on 1024x682 template pixels)
  // Adjust these values if you ever swap assets/certificate-template.jpg
  // =========================================================================
  const CERT_CONFIG = {
    templateSrc: "assets/certificate-template.jpg",
    baseWidth: 1024,
    baseHeight: 682,
    renderScale: 2, // 2048 x 1364 HD output

    name: {
      centerX: 512,
      baselineY: 473, // sits cleanly above the y=484 black underline
      maxWidth: 500,
      maxFontSize: 36,
      minFontSize: 18,
      fontFamily: '"Space Grotesk", -apple-system, BlinkMacSystemFont, sans-serif',
      fontWeight: "700",
      color: "#0E0E10",
    },

    certId: {
      centerX: 883.5,
      baselineY: 639, // sits cleanly above the y=643 underline inside ID badge
      maxWidth: 100,
      fontSize: 13.5,
      fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      fontWeight: "700",
      color: "#0E0E10",
    },
  };

  // =========================================================================
  // DOM Elements
  // =========================================================================
  const lookupSection = document.getElementById("lookupSection");
  const resultSection = document.getElementById("resultSection");
  const cornerSticker = document.getElementById("cornerSticker");

  // Tabs
  const tabClaim = document.getElementById("tabClaim");
  const tabVerify = document.getElementById("tabVerify");
  const panelClaim = document.getElementById("panelClaim");
  const panelVerify = document.getElementById("panelVerify");

  // Claim form
  const lookupForm = document.getElementById("lookupForm");
  const mobileInput = document.getElementById("mobileInput");
  const formFeedback = document.getElementById("formFeedback");

  // Verify form
  const verifyForm = document.getElementById("verifyForm");
  const verifyIdInput = document.getElementById("verifyIdInput");
  const verifyFeedback = document.getElementById("verifyFeedback");
  const verifyResult = document.getElementById("verifyResult");
  const verifiedCertId = document.getElementById("verifiedCertId");
  const verifiedName = document.getElementById("verifiedName");
  const verifiedBranchSem = document.getElementById("verifiedBranchSem");
  const copyVerifyLinkBtn = document.getElementById("copyVerifyLinkBtn");

  // Certificate preview & actions
  const displayName = document.getElementById("displayName");
  const displayBranchSem = document.getElementById("displayBranchSem");
  const displayCertId = document.getElementById("displayCertId");
  const resetBtn = document.getElementById("resetBtn");

  const certCanvas = document.getElementById("certCanvas");
  const canvasLoading = document.getElementById("canvasLoading");
  const downloadPngBtn = document.getElementById("downloadPngBtn");
  const downloadPdfBtn = document.getElementById("downloadPdfBtn");
  const linkedinBtn = document.getElementById("linkedinBtn");
  const shareBtn = document.getElementById("shareBtn");
  const copyCaptionBtn = document.getElementById("copyCaptionBtn");

  const confettiCanvas = document.getElementById("confettiCanvas");
  const toastEl = document.getElementById("toast");

  let currentParticipant = null;
  let lastVerifiedId = null;
  let templateImagePromise = null;
  let toastTimer = null;

  // Build fast Certificate ID lookup index from participants registry
  const certIdIndex = new Map();
  Object.values(window.WTC_PARTICIPANTS || {}).forEach((p) => {
    if (p && p.certId) {
      certIdIndex.set(p.certId.toUpperCase(), p);
    }
  });

  // =========================================================================
  // Pure-JS SHA-256 (works everywhere: HTTPS, localhost, and file://)
  // =========================================================================
  function sha256Hex(ascii) {
    const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
    const maxWord = Math.pow(2, 32);
    let result = "";
    const words = [];
    const asciiBitLength = ascii.length * 8;

    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += "\x80";
    while ((ascii.length % 64) - 56) ascii += "\x00";
    for (let i = 0; i < ascii.length; i++) {
      const j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);

      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];

        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);

        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }

      for (let i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? "0" : "") + b.toString(16);
      }
    }
    return result;
  }

  // =========================================================================
  // Helpers
  // =========================================================================
  function normalizePhone(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    if (digits.length > 10) {
      return digits.slice(-10);
    }
    return digits;
  }

  function normalizeCertId(raw) {
    const cleaned = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!cleaned) return "";
    // Allow shorthand like "1" or "040" -> "WTC26-001" / "WTC26-040"
    if (/^\d{1,3}$/.test(cleaned)) {
      return `WTC26-${cleaned.padStart(3, "0")}`;
    }
    // Allow "WTC26001" -> "WTC26-001"
    const matchNoDash = cleaned.match(/^WTC26(\d{1,3})$/);
    if (matchNoDash) {
      return `WTC26-${matchNoDash[1].padStart(3, "0")}`;
    }
    const matchDash = cleaned.match(/^WTC26-(\d{1,3})$/);
    if (matchDash) {
      return `WTC26-${matchDash[1].padStart(3, "0")}`;
    }
    return cleaned;
  }

  function getBaseUrl() {
    if (window.location.protocol === "file:") {
      return window.location.href.split("?")[0].split("#")[0];
    }
    return `${window.location.origin}${window.location.pathname}`;
  }

  function buildVerifyUrl(certId) {
    return `${getBaseUrl()}?verify=${encodeURIComponent(certId)}`;
  }

  function buildLinkedInUrl(participant) {
    const params = new URLSearchParams({
      startTask: "CERTIFICATION_NAME",
      name: "WHAT THE CODE?! 2K26 — Vibe Coding Workshop",
      organizationName: "Developers Club, JCET Hubballi",
      issueYear: "2026",
      issueMonth: "12",
      certId: participant.certId,
    });
    // Only attach certUrl when hosted on http(s)
    if (window.location.protocol.startsWith("http")) {
      params.set("certUrl", buildVerifyUrl(participant.certId));
    }
    return `https://www.linkedin.com/profile/add?${params.toString()}`;
  }

  function buildSocialCaption(participant) {
    const lines = [
      `Excited to share my Certificate of Participation from WHAT THE CODE?! 2K26 — Vibe Coding Workshop organized by Developers Club, JCET Hubballi (1–2 December 2026)! ⚡`,
      ``,
      `No experience. No limits. Just vibes. Built real-world mini projects with AI-powered coding and learned a ton along the way.`,
      ``,
      `Certificate ID: ${participant.certId}`,
    ];
    if (window.location.protocol.startsWith("http")) {
      lines.push(`Verify: ${buildVerifyUrl(participant.certId)}`);
    }
    lines.push(``, `#WhatTheCode2K26 #VibeCoding #DevelopersClubJCET #JCETHubballi #BuildLearnHackVibe`);
    return lines.join("\n");
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2800);
  }

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }

  function showFeedback(el, message, type = "error") {
    el.textContent = message;
    el.className = `feedback-box ${type}`;
    el.hidden = false;
  }

  function clearFeedback(el) {
    el.hidden = true;
    el.textContent = "";
  }

  function safeFilename(name) {
    return (
      "WhatTheCode_2K26_" +
      String(name || "Certificate")
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
    );
  }

  function formatBranchSem(p) {
    return [p.branch, p.sem ? `${p.sem} Sem` : ""].filter(Boolean).join(" · ");
  }

  function loadTemplateImage() {
    if (!templateImagePromise) {
      templateImagePromise = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () =>
          reject(new Error("Could not load certificate template image."));
        img.src = CERT_CONFIG.templateSrc;
      });
    }
    return templateImagePromise;
  }

  // Preload template image right away so generation is instant
  loadTemplateImage().catch(() => {});

  // =========================================================================
  // Lightweight Theme Confetti Burst (Lime + Pink + Ink + White)
  // =========================================================================
  function launchConfetti() {
    if (
      !confettiCanvas ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }

    const ctx = confettiCanvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    confettiCanvas.width = vw * dpr;
    confettiCanvas.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#D4FF00", "#FF1E8E", "#0E0E10", "#FFFFFF", "#D4FF00", "#FF1E8E"];
    const pieces = [];
    const count = 85;

    for (let i = 0; i < count; i++) {
      const fromLeft = i % 2 === 0;
      pieces.push({
        x: fromLeft ? vw * 0.15 + Math.random() * vw * 0.25 : vw * 0.6 + Math.random() * vw * 0.25,
        y: vh * 0.22 + (Math.random() - 0.5) * 60,
        vx: (Math.random() - 0.5) * 11,
        vy: -7 - Math.random() * 7,
        size: 6 + Math.random() * 6,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28,
        alpha: 1,
      });
    }

    let frame = 0;
    const maxFrames = 135;

    function tick() {
      ctx.clearRect(0, 0, vw, vh);
      frame++;

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32; // gravity
        p.vx *= 0.99;
        p.rot += p.vRot;
        if (frame > 85) {
          p.alpha = Math.max(0, 1 - (frame - 85) / (maxFrames - 85));
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }

      if (frame < maxFrames) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, vw, vh);
      }
    }

    requestAnimationFrame(tick);
  }

  // =========================================================================
  // Tab Switching (Download vs Verify)
  // =========================================================================
  function switchTab(mode) {
    const isVerify = mode === "verify";

    tabClaim.classList.toggle("active", !isVerify);
    tabClaim.setAttribute("aria-selected", String(!isVerify));
    panelClaim.hidden = isVerify;

    tabVerify.classList.toggle("active", isVerify);
    tabVerify.setAttribute("aria-selected", String(isVerify));
    panelVerify.hidden = !isVerify;

    cornerSticker.textContent = isVerify ? "VERIFY REAL" : "CLAIM YOURS";

    if (!isVerify && window.location.search.includes("verify=")) {
      try {
        window.history.replaceState({}, "", getBaseUrl());
      } catch (_) {}
    }
  }

  tabClaim.addEventListener("click", () => switchTab("claim"));
  tabVerify.addEventListener("click", () => {
    switchTab("verify");
    verifyIdInput.focus();
  });

  // =========================================================================
  // Canvas Certificate Renderer
  // =========================================================================
  async function renderCertificate(participant) {
    canvasLoading.hidden = false;
    downloadPngBtn.disabled = true;
    downloadPdfBtn.disabled = true;
    shareBtn.disabled = true;

    try {
      const [img] = await Promise.all([
        loadTemplateImage(),
        document.fonts ? document.fonts.ready : Promise.resolve(),
      ]);

      const scale = CERT_CONFIG.renderScale;
      const width = CERT_CONFIG.baseWidth * scale;
      const height = CERT_CONFIG.baseHeight * scale;

      certCanvas.width = width;
      certCanvas.height = height;

      const ctx = certCanvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // 1. Draw full-bleed certificate template
      ctx.drawImage(img, 0, 0, width, height);

      // 2. Draw participant Full Name (auto-sized to fit inside the lime bar)
      const nCfg = CERT_CONFIG.name;
      let fontSize = nCfg.maxFontSize * scale;
      const minSize = nCfg.minFontSize * scale;
      const maxNameWidth = nCfg.maxWidth * scale;

      ctx.fillStyle = nCfg.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      while (fontSize > minSize) {
        ctx.font = `${nCfg.fontWeight} ${fontSize}px ${nCfg.fontFamily}`;
        if (ctx.measureText(participant.name).width <= maxNameWidth) {
          break;
        }
        fontSize -= 1;
      }

      ctx.fillText(
        participant.name,
        nCfg.centerX * scale,
        nCfg.baselineY * scale,
        maxNameWidth
      );

      // 3. Draw Certificate ID on the bottom-right lime badge
      const idCfg = CERT_CONFIG.certId;
      ctx.font = `${idCfg.fontWeight} ${idCfg.fontSize * scale}px ${idCfg.fontFamily}`;
      ctx.fillStyle = idCfg.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(
        participant.certId,
        idCfg.centerX * scale,
        idCfg.baselineY * scale,
        idCfg.maxWidth * scale
      );

      downloadPngBtn.disabled = false;
      downloadPdfBtn.disabled = false;
      shareBtn.disabled = false;
      launchConfetti();
    } catch (err) {
      console.error(err);
      showFeedback(
        formFeedback,
        "Failed to render certificate image. Please refresh the page and try again.",
        "error"
      );
    } finally {
      canvasLoading.hidden = true;
    }
  }

  // =========================================================================
  // Claim Lookup Handler
  // =========================================================================
  lookupForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFeedback(formFeedback);

    const phone = normalizePhone(mobileInput.value);
    if (phone.length !== 10) {
      showFeedback(
        formFeedback,
        "Please enter a valid 10-digit registered mobile number.",
        "warning"
      );
      mobileInput.focus();
      return;
    }

    const participants = window.WTC_PARTICIPANTS || {};
    const salt = window.WTC_CERT_SALT || "";
    const hash = sha256Hex(`${salt}${phone}`);
    const match = participants[hash];

    if (!match) {
      showFeedback(
        formFeedback,
        "No certificate found for this mobile number. Double-check the number you registered with, or contact Srujan (96633 41218) / Zeeshan (74834 62669).",
        "error"
      );
      return;
    }

    currentParticipant = match;
    displayName.textContent = match.name;
    displayBranchSem.textContent = formatBranchSem(match);
    displayCertId.textContent = `ID: ${match.certId}`;
    linkedinBtn.href = buildLinkedInUrl(match);

    lookupSection.hidden = true;
    resultSection.hidden = false;
    resultSection.scrollIntoView({ behavior: "smooth", block: "start" });

    await renderCertificate(match);
  });

  mobileInput.addEventListener("input", () => {
    if (!formFeedback.hidden) {
      clearFeedback(formFeedback);
    }
  });

  resetBtn.addEventListener("click", () => {
    currentParticipant = null;
    resultSection.hidden = true;
    lookupSection.hidden = false;
    mobileInput.value = "";
    clearFeedback(formFeedback);
    mobileInput.focus();
  });

  // =========================================================================
  // Certificate Verification Handler (?verify=WTC26-001)
  // =========================================================================
  function runVerification(rawId, updateUrl = true) {
    clearFeedback(verifyFeedback);
    verifyResult.hidden = true;

    const normalized = normalizeCertId(rawId);
    if (!normalized) {
      showFeedback(verifyFeedback, "Please enter a Certificate ID (e.g. WTC26-001).", "warning");
      return;
    }

    const match = certIdIndex.get(normalized);
    if (!match) {
      showFeedback(
        verifyFeedback,
        `No authentic certificate found matching "${normalized}". Please check the ID printed on the bottom-right of the certificate.`,
        "error"
      );
      return;
    }

    lastVerifiedId = match.certId;
    verifyIdInput.value = match.certId;
    verifiedCertId.textContent = match.certId;
    verifiedName.textContent = match.name;
    verifiedBranchSem.textContent = formatBranchSem(match);
    verifyResult.hidden = false;

    if (updateUrl && window.location.protocol.startsWith("http")) {
      try {
        window.history.replaceState({}, "", buildVerifyUrl(match.certId));
      } catch (_) {}
    }
  }

  verifyForm.addEventListener("submit", (e) => {
    e.preventDefault();
    runVerification(verifyIdInput.value, true);
  });

  verifyIdInput.addEventListener("input", () => {
    if (!verifyFeedback.hidden) {
      clearFeedback(verifyFeedback);
    }
  });

  copyVerifyLinkBtn.addEventListener("click", async () => {
    if (!lastVerifiedId) return;
    try {
      await copyText(buildVerifyUrl(lastVerifiedId));
      showToast("✓ Verification link copied!");
    } catch (_) {
      showToast("Could not copy link.");
    }
  });

  // Check URL query ?verify=WTC26-XXX on load
  const initialVerifyParam = new URLSearchParams(window.location.search).get("verify");
  if (initialVerifyParam) {
    switchTab("verify");
    runVerification(initialVerifyParam, false);
  }

  // =========================================================================
  // Download & Share Handlers (HD PNG, Print-Ready PDF, Native Share, Caption)
  // =========================================================================
  downloadPngBtn.addEventListener("click", () => {
    if (!currentParticipant) return;

    const filename = `${safeFilename(currentParticipant.name)}.png`;
    try {
      certCanvas.toBlob((blob) => {
        if (!blob) {
          showToast("Could not generate PNG file.");
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast("✓ HD PNG downloaded!");
      }, "image/png");
    } catch (err) {
      console.error(err);
      alert(
        "Browser security blocked exporting from file://. Please open this site via a local server or host it on Netlify/Vercel/GitHub Pages."
      );
    }
  });

  downloadPdfBtn.addEventListener("click", () => {
    if (!currentParticipant) return;

    const jspdfLib = window.jspdf;
    if (!jspdfLib || !jspdfLib.jsPDF) {
      alert(
        "PDF library is still loading or offline. You can download the HD PNG right now, or check your internet connection for PDF export."
      );
      return;
    }

    const filename = `${safeFilename(currentParticipant.name)}.pdf`;
    try {
      const { jsPDF } = jspdfLib;
      const pdfWidth = 297;
      const pdfHeight = Number(
        ((CERT_CONFIG.baseHeight / CERT_CONFIG.baseWidth) * pdfWidth).toFixed(2)
      );

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [pdfWidth, pdfHeight],
        compress: true,
      });

      const imgData = certCanvas.toDataURL("image/jpeg", 0.96);
      pdf.addImage(imgData, "JPEG", 0, 0, pdfWidth, pdfHeight, undefined, "FAST");
      pdf.save(filename);
      showToast("✓ Print-ready PDF downloaded!");
    } catch (err) {
      console.error(err);
      alert("Could not generate PDF. Please make sure the site is served over HTTP/HTTPS.");
    }
  });

  shareBtn.addEventListener("click", () => {
    if (!currentParticipant) return;

    const caption = buildSocialCaption(currentParticipant);
    const filename = `${safeFilename(currentParticipant.name)}.png`;

    certCanvas.toBlob(async (blob) => {
      try {
        if (blob && navigator.share && navigator.canShare) {
          const file = new File([blob], filename, { type: "image/png" });
          const shareData = {
            title: "WHAT THE CODE?! 2K26 — E-Certificate",
            text: caption,
            files: [file],
          };
          if (navigator.canShare(shareData)) {
            await navigator.share(shareData);
            return;
          }
        }
        // Fallback for desktop browsers without Web Share file support
        await copyText(caption);
        showToast("✓ Caption copied! Attach your PNG to share.");
      } catch (err) {
        if (err && err.name === "AbortError") return;
        await copyText(caption);
        showToast("✓ Caption copied! Attach your PNG to share.");
      }
    }, "image/png");
  });

  copyCaptionBtn.addEventListener("click", async () => {
    if (!currentParticipant) return;
    try {
      await copyText(buildSocialCaption(currentParticipant));
      showToast("✓ LinkedIn / Social caption copied!");
    } catch (_) {
      showToast("Could not copy caption.");
    }
  });
})();
