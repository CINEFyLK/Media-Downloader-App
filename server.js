import { createServer } from "node:http";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { readdir, unlink } from "node:fs/promises";
import { join, resolve, extname, basename } from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT || 3000);
const ROOT = process.cwd();
const PUBLIC_DIR = join(ROOT, "public");
const DOWNLOAD_DIR = join(ROOT, "downloads");
const MAX_BODY_BYTES = 1024 * 16;
const JOB_TTL_MS = 1000 * 60 * 45;

mkdirSync(DOWNLOAD_DIR, { recursive: true });

const jobs = new Map();
const downloaderCandidates = [
  { command: "yt-dlp", prefixArgs: [] },
  { command: "yt-dlp.exe", prefixArgs: [] },
  { command: "py", prefixArgs: ["-m", "yt_dlp"] },
  { command: "python", prefixArgs: ["-m", "yt_dlp"] }
];
const mimeTypes = new Map([
  [".html", "text/html; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
  [".ico", "image/x-icon"],
  [".mp4", "video/mp4"],
  [".webm", "video/webm"],
  [".m4a", "audio/mp4"],
  [".mp3", "audio/mpeg"]
]);

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendText(res, status, message) {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  res.end(message);
}

function parseBody(req) {
  return new Promise((resolveBody, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolveBody(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Request body must be valid JSON."));
      }
    });
    req.on("error", reject);
  });
}

function detectPlatform(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const isYouTube = host === "youtube.com" || host === "youtu.be" || host.endsWith(".youtube.com");
  const isTikTok = host === "tiktok.com" || host.endsWith(".tiktok.com");
  const isInstagram = host === "instagram.com" || host.endsWith(".instagram.com");
  const isTwitter = host === "twitter.com" || host === "x.com" || host.endsWith(".twitter.com") || host.endsWith(".x.com");
  const isSoundCloud = host === "soundcloud.com" || host.endsWith(".soundcloud.com");
  const isTwitch = host === "twitch.tv" || host.endsWith(".twitch.tv");
  const isVimeo = host === "vimeo.com" || host.endsWith(".vimeo.com");
  const isFacebook = host === "facebook.com" || host.endsWith(".facebook.com");

  if (isYouTube) return "youtube";
  if (isTikTok) return "tiktok";
  if (isInstagram) return "instagram";
  if (isTwitter) return "twitter";
  if (isSoundCloud) return "soundcloud";
  if (isTwitch) return "twitch";
  if (isVimeo) return "vimeo";
  if (isFacebook) return "facebook";

  if (parsed.protocol === "http:" || parsed.protocol === "https:") {
    return "generic";
  }
  return null;
}

function getJob(id) {
  const job = jobs.get(id);
  if (!job) return null;

  if (Date.now() - job.createdAt > JOB_TTL_MS) {
    jobs.delete(id);
    return null;
  }

  return job;
}

function safeDownloadPath(filename) {
  const fullPath = resolve(DOWNLOAD_DIR, filename);
  if (!fullPath.startsWith(resolve(DOWNLOAD_DIR))) {
    throw new Error("Invalid download path.");
  }
  return fullPath;
}

async function pruneOldDownloads() {
  const files = await readdir(DOWNLOAD_DIR, { withFileTypes: true }).catch(() => []);
  const now = Date.now();

  await Promise.all(
    files
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const filePath = join(DOWNLOAD_DIR, entry.name);
        const stats = statSync(filePath);
        if (now - stats.mtimeMs > JOB_TTL_MS) {
          await unlink(filePath).catch(() => {});
        }
      })
  );
}

function runDownloader(job, options) {
  const formatArgs =
    options.format === "audio"
      ? ["--extract-audio", "--audio-format", "mp3", "--audio-quality", "0"]
      : ["-f", options.quality === "best" ? "bv*+ba/b" : `bv*[height<=${options.quality}]+ba/b[height<=${options.quality}]/b`];

  const outputTemplate = join(DOWNLOAD_DIR, `${job.id}.%(ext)s`);
  const args = [
    "--no-playlist",
    "--restrict-filenames",
    "--windows-filenames",
    "--merge-output-format",
    "mp4",
    "--output",
    outputTemplate,
    ...formatArgs,
    options.url
  ];

  job.status = "running";
  job.message = "Preparing download...";

  startDownloaderCandidate(job, args, 0);
}

function startDownloaderCandidate(job, args, candidateIndex) {
  const candidate = downloaderCandidates[candidateIndex];
  if (!candidate) {
    job.status = "failed";
    job.message = "yt-dlp is not installed or is not available on PATH or as a Python module.";
    return;
  }

  const displayCommand = [candidate.command, ...candidate.prefixArgs].join(" ");
  const child = spawn(candidate.command, [...candidate.prefixArgs, ...args], { windowsHide: true });
  let spawnFailed = false;

  job.logs.push(`Started ${displayCommand}.`);

  child.stdout.on("data", (chunk) => {
    const text = chunk.toString();
    job.logs.push(text.trim());

    const progressMatch = text.match(/\[download\]\s+([\d.]+)%/);
    const speedMatch = text.match(/at\s+([\d.]+(?:[a-zA-Z]+\/s|B\/s))/i) || text.match(/at\s+([\d.]+\s*[a-zA-Z]+\/s)/i);
    const etaMatch = text.match(/ETA\s+([\d:]+)/i);

    if (progressMatch) {
      job.progress = Number(progressMatch[1]);
      const speed = speedMatch ? speedMatch[1] : null;
      const eta = etaMatch ? etaMatch[1] : null;
      
      let msg = `Downloading ${progressMatch[1]}%`;
      if (speed) {
        job.speed = speed;
        msg += ` at ${speed}`;
      }
      if (eta) {
        job.eta = eta;
        msg += ` (ETA ${eta})`;
      }
      job.message = msg;
    }
  });

  child.stderr.on("data", (chunk) => {
    const text = chunk.toString().trim();
    if (text) job.logs.push(text);
  });

  child.on("error", (error) => {
    spawnFailed = true;

    if (error.code === "ENOENT") {
      job.logs.push(`${displayCommand} was not found. Trying another yt-dlp launcher.`);
      startDownloaderCandidate(job, args, candidateIndex + 1);
      return;
    }

    job.status = "failed";
    job.message = error.message;
  });

  child.on("close", async (code) => {
    if (spawnFailed || job.status === "failed") return;

    if (code !== 0) {
      job.status = "failed";
      job.message = "The downloader could not complete this URL. Check permissions, availability, and platform restrictions.";
      return;
    }

    const files = await readdir(DOWNLOAD_DIR).catch(() => []);
    const outputFile = files.find((file) => file.startsWith(`${job.id}.`));

    if (!outputFile) {
      job.status = "failed";
      job.message = "Download finished but no output file was created.";
      return;
    }

    job.status = "done";
    job.progress = 100;
    job.filename = outputFile;
    job.message = "Download ready.";
  });
}

function formatDuration(seconds) {
  if (isNaN(seconds) || seconds < 0) return "00:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function fetchVideoInfo(url) {
  return new Promise((resolveInfo, reject) => {
    runInfoCandidate(url, 0, resolveInfo, reject);
  });
}

function runInfoCandidate(url, candidateIndex, resolveInfo, reject) {
  const candidate = downloaderCandidates[candidateIndex];
  if (!candidate) {
    reject(new Error("yt-dlp is not installed or not found."));
    return;
  }

  const args = [...candidate.prefixArgs, "--no-playlist", "--dump-json", url];
  const child = spawn(candidate.command, args, { windowsHide: true });
  
  let stdoutData = "";
  let stderrData = "";
  let spawnFailed = false;

  child.stdout.on("data", (chunk) => {
    stdoutData += chunk.toString();
  });

  child.stderr.on("data", (chunk) => {
    stderrData += chunk.toString();
  });

  child.on("error", (error) => {
    spawnFailed = true;
    if (error.code === "ENOENT") {
      runInfoCandidate(url, candidateIndex + 1, resolveInfo, reject);
      return;
    }
    reject(error);
  });

  child.on("close", (code) => {
    if (spawnFailed) return;
    if (code !== 0) {
      reject(new Error(stderrData.trim() || `yt-dlp closed with code ${code}`));
      return;
    }

    try {
      const data = JSON.parse(stdoutData);
      
      const resolutions = [];
      if (Array.isArray(data.formats)) {
        const heights = new Set();
        for (const f of data.formats) {
          if (f.height && !heights.has(f.height) && [144, 240, 360, 480, 720, 1080, 1440, 2160].includes(f.height)) {
            heights.add(f.height);
          }
        }
        resolutions.push(...Array.from(heights).sort((a, b) => b - a));
      }

      resolveInfo({
        title: data.title || "Unknown Title",
        thumbnail: data.thumbnail || data.thumbnails?.[0]?.url || null,
        duration: data.duration ? formatDuration(data.duration) : "Unknown duration",
        durationSeconds: data.duration || 0,
        uploader: data.uploader || data.channel || "Unknown Channel",
        platform: detectPlatform(url),
        resolutions
      });
    } catch (e) {
      reject(new Error("Failed to parse video information."));
    }
  });
}

async function handleApi(req, res, path) {
  if (path === "/api/info" && req.method === "POST") {
    let body;
    try {
      body = await parseBody(req);
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    const url = String(body.url || "").trim();
    const platform = detectPlatform(url);

    if (!platform) {
      sendJson(res, 400, { error: "Enter a valid media URL." });
      return;
    }

    try {
      const info = await fetchVideoInfo(url);
      sendJson(res, 200, info);
    } catch (error) {
      sendJson(res, 500, { error: error.message || "Failed to fetch video info." });
    }
    return;
  }

  if (path === "/api/downloads" && req.method === "POST") {
    let body;
    try {
      body = await parseBody(req);
    } catch (error) {
      sendJson(res, 400, { error: error.message });
      return;
    }

    const url = String(body.url || "").trim();
    const format = body.format === "audio" ? "audio" : "video";
    const quality = ["360", "480", "720", "1080", "best"].includes(body.quality) ? body.quality : "720";
    const hasPermission = body.hasPermission === true;
    const platform = detectPlatform(url);

    if (!platform) {
      sendJson(res, 400, { error: "Enter a valid media URL." });
      return;
    }

    if (!hasPermission) {
      sendJson(res, 400, { error: "Confirm that you own the video or have permission to download it." });
      return;
    }

    await pruneOldDownloads();

    const job = {
      id: randomUUID(),
      createdAt: Date.now(),
      status: "queued",
      platform,
      progress: 0,
      message: "Queued...",
      logs: [],
      filename: null
    };

    jobs.set(job.id, job);
    runDownloader(job, { url, format, quality });

    sendJson(res, 202, {
      id: job.id,
      status: job.status,
      platform: job.platform,
      message: job.message
    });
    return;
  }

  const statusMatch = path.match(/^\/api\/downloads\/([a-f0-9-]+)$/);
  if (statusMatch && req.method === "GET") {
    const job = getJob(statusMatch[1]);
    if (!job) {
      sendJson(res, 404, { error: "Download job not found." });
      return;
    }

    sendJson(res, 200, {
      id: job.id,
      status: job.status,
      platform: job.platform,
      progress: job.progress,
      message: job.message,
      downloadUrl: job.status === "done" ? `/api/files/${job.id}` : null
    });
    return;
  }

  const fileMatch = path.match(/^\/api\/files\/([a-f0-9-]+)$/);
  if (fileMatch && req.method === "GET") {
    const job = getJob(fileMatch[1]);
    if (!job || job.status !== "done" || !job.filename) {
      sendJson(res, 404, { error: "File not found." });
      return;
    }

    const filePath = safeDownloadPath(job.filename);
    if (!existsSync(filePath)) {
      sendJson(res, 404, { error: "File no longer exists." });
      return;
    }

    const stats = statSync(filePath);
    const type = mimeTypes.get(extname(filePath).toLowerCase()) || "application/octet-stream";

    res.writeHead(200, {
      "content-type": type,
      "content-length": stats.size,
      "content-disposition": `attachment; filename="${basename(job.filename)}"`
    });
    createReadStream(filePath).pipe(res);
    return;
  }

  sendJson(res, 404, { error: "API route not found." });
}

function serveStatic(req, res, path) {
  const requested = path === "/" ? "/index.html" : path;
  const filePath = resolve(PUBLIC_DIR, `.${decodeURIComponent(requested)}`);

  if (!filePath.startsWith(resolve(PUBLIC_DIR)) || !existsSync(filePath) || !statSync(filePath).isFile()) {
    sendText(res, 404, "Not found");
    return;
  }

  const type = mimeTypes.get(extname(filePath).toLowerCase()) || "application/octet-stream";
  res.writeHead(200, { "content-type": type });
  createReadStream(filePath).pipe(res);
}

const server = createServer(async (req, res) => {
  const requestUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  try {
    if (requestUrl.pathname.startsWith("/api/")) {
      await handleApi(req, res, requestUrl.pathname);
      return;
    }

    serveStatic(req, res, requestUrl.pathname);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "Unexpected server error." });
  }
});

server.listen(PORT, () => {
  console.log(`Kyrexi downloader running at http://localhost:${PORT}`);
});
