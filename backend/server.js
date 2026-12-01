/**
 * PREPFLOW. Social Video Resolver Service
 * ---------------------------------------------------------------------------
 * Serves:
 *   - GET  /health
 *   - POST /api/social/video-fetch
 *   - POST /api/social/video-download
 */

try {
  require("dotenv").config();
} catch {
  // Optional if environment variables are provided directly
}

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = Number(process.env.PORT) || 4000;

const extraOrigins = String(process.env.CORS_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow file:// testing (origin === "null" or undefined) and local dev servers
      if (!origin || origin === "null") {
        return callback(null, true);
      }
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
        return callback(null, true);
      }
      if (extraOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "1mb" }));

function normalizePlatform(rawUrl, providedPlatform) {
  const hint = String(providedPlatform || "").trim().toLowerCase();
  const u = String(rawUrl || "").trim().toLowerCase();

  if (u.includes("instagram.com") || u.includes("instagr.am") || hint === "instagram") {
    return "instagram";
  }
  if (u.includes("youtube.com") || u.includes("youtu.be") || hint === "youtube" || hint === "shorts") {
    return "youtube";
  }
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(u) || hint === "direct" || hint === "direct video") {
    return "direct";
  }
  return "social";
}

function parseVideoUrl(rawUrl, providedPlatform) {
  const cleanUrl = String(rawUrl || "").trim();
  let parsed;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }

  if (!/^https?:$/i.test(parsed.protocol)) {
    return { valid: false, error: "Only HTTP and HTTPS URLs are supported." };
  }

  const platform = normalizePlatform(cleanUrl, providedPlatform);
  let videoId = "";
  let startTimeSec = null;

  const tParam = parsed.searchParams.get("t") || parsed.searchParams.get("start") || "";
  if (tParam) {
    const secs = parseInt(tParam.replace(/s$/i, ""), 10);
    if (Number.isFinite(secs) && secs >= 0) startTimeSec = secs;
  }

  if (platform === "youtube") {
    if (parsed.hostname.includes("youtu.be")) {
      videoId = parsed.pathname.replace(/^\//, "").split("/")[0] || "";
    } else if (parsed.pathname.includes("/shorts/")) {
      videoId = (parsed.pathname.split("/shorts/")[1] || "").split("/")[0] || "";
    } else {
      videoId = parsed.searchParams.get("v") || "";
    }
  } else if (platform === "instagram") {
    const match = parsed.pathname.match(/\/(?:reel|p|tv)\/([^/?#]+)/i);
    if (match && match[1]) videoId = match[1];
  } else if (platform === "direct") {
    videoId = parsed.pathname.split("/").pop() || "video";
  }

  return {
    valid: true,
    cleanUrl,
    platform,
    videoId,
    startTimeSec,
    ext: (parsed.pathname.split(".").pop() || "mp4").toLowerCase(),
  };
}

// // [RESOLVER_HOOK: plug in yt-dlp / stream resolver / API provider here]
async function resolveThirdPartyStream({ cleanUrl, platform, videoId, startTimeSec }) {
  // Replace this stub with yt-dlp-wrap, a Cobalt/RapidAPI call, or your own media extractor.
  // Expected return when connected:
  // {
  //   ok: true,
  //   platform,
  //   title: "Video Title",
  //   thumbnail: "https://...",
  //   duration: 42,
  //   formats: [
  //     { id: "1080p", label: "1080p MP4 (HD)", quality: "1080p", ext: "mp4", url: "https://..." },
  //     { id: "720p", label: "720p MP4 (Standard)", quality: "720p", ext: "mp4", url: "https://..." },
  //     { id: "audio", label: "Audio Track (MP3)", quality: "128kbps", ext: "mp3", url: "https://..." }
  //   ]
  // }
  return {
    ok: false,
    needsResolver: true,
    platform,
    videoId,
    startTimeSec,
    title: `${platform.toUpperCase()} Clip${videoId ? ` (${videoId})` : ""}`,
    thumbnail: null,
    duration: null,
    formats: [],
    sourceUrl: cleanUrl,
    message: `Parsed ${platform} URL cleanly, but no third-party extractor is attached to [RESOLVER_HOOK] yet.`,
  };
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "prepflow-social-resolver" });
});

app.post("/api/social/video-fetch", async (req, res) => {
  try {
    const { url, platform: providedPlatform } = req.body || {};
    const parsed = parseVideoUrl(url, providedPlatform);
    if (!parsed.valid) {
      return res.status(400).json({ ok: false, error: parsed.error });
    }

    if (parsed.platform === "direct") {
      return res.json({
        ok: true,
        platform: "direct",
        title: parsed.videoId || "Direct Media Clip",
        thumbnail: null,
        duration: null,
        formats: [
          {
            id: "original",
            label: "Direct Stream (Original)",
            quality: "Original",
            ext: parsed.ext || "mp4",
            url: parsed.cleanUrl,
          },
        ],
      });
    }

    const resolved = await resolveThirdPartyStream(parsed);
    return res.json(resolved);
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: (err && err.message) || "Internal resolver error.",
    });
  }
});

app.post("/api/social/video-download", async (req, res) => {
  try {
    const { url, platform: providedPlatform, format = "mp4", quality = "hd" } = req.body || {};
    const parsed = parseVideoUrl(url, providedPlatform);
    if (!parsed.valid) {
      return res.status(400).json({ ok: false, error: parsed.error });
    }

    const safeExt = String(format).toLowerCase().includes("mp3") ? "mp3" : parsed.ext || "mp4";
    const filename = `prepflow-${parsed.platform}-${quality}-${Date.now()}.${safeExt}`;

    if (parsed.platform === "direct") {
      return res.json({
        ok: true,
        platform: parsed.platform,
        downloadUrl: parsed.cleanUrl,
        filename,
      });
    }

    const resolved = await resolveThirdPartyStream(parsed);
    if (resolved.ok && Array.isArray(resolved.formats) && resolved.formats.length > 0) {
      const matched =
        resolved.formats.find((f) => f.id === format || f.quality === quality) || resolved.formats[0];
      return res.json({
        ok: true,
        platform: parsed.platform,
        downloadUrl: matched.url,
        filename,
      });
    }

    return res.status(422).json({
      ok: false,
      needsResolver: true,
      platform: parsed.platform,
      message:
        "Attach a stream extractor in resolveThirdPartyStream() to generate a direct downloadUrl for third-party social platforms.",
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: (err && err.message) || "Download resolver error.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`PREPFLOW Social Resolver listening on http://localhost:${PORT}`);
});
