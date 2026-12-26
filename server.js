import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import rivalHandler from "./api/rival.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;

// Load local .env for development (Render provides env vars directly)
function loadLocalEnv() {
  const envPath = path.join(ROOT_DIR, ".env");
  if (!fs.existsSync(envPath)) return;
  try {
    const content = fs.readFileSync(envPath, "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn("Could not read local .env:", err.message);
  }
}

loadLocalEnv();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".vrm": "model/gltf-binary",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const BLOCKED_FILES = new Set([
  ".env",
  ".env.local",
  ".gitignore",
  "server.js",
  "package.json",
  "render.yaml",
  "vercel.json",
]);

function readRequestBody(req, limitBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > limitBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function createResponseShim(res) {
  let statusCode = 200;
  return {
    setHeader: (name, value) => res.setHeader(name, value),
    status: (code) => {
      statusCode = code;
      res.statusCode = code;
      return {
        json: (obj) => {
          if (!res.headersSent) {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
          }
          res.statusCode = statusCode;
          res.end(JSON.stringify(obj));
        },
        send: (data) => {
          res.statusCode = statusCode;
          res.end(data);
        },
      };
    },
    json: (obj) => {
      if (!res.headersSent) {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      res.statusCode = statusCode;
      res.end(JSON.stringify(obj));
    },
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  // Health check for Render
  if (pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("ok");
    return;
  }

  // API endpoint: reuse Vercel serverless handler api/rival.js
  if (pathname === "/api/rival") {
    try {
      const rawBody = req.method === "POST" ? await readRequestBody(req) : "";
      let parsedBody = {};
      if (rawBody) {
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "Invalid JSON body", fallback: true }));
          return;
        }
      }
      const reqShim = {
        method: req.method,
        headers: req.headers,
        body: parsedBody,
      };
      const resShim = createResponseShim(res);
      await rivalHandler(reqShim, resShim);
    } catch (err) {
      console.error("[/api/rival] error:", err);
      if (!res.headersSent) {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      }
      res.end(JSON.stringify({ fallback: true, reason: "server_error" }));
    }
    return;
  }

  // Only allow GET / HEAD for static assets
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method not allowed");
    return;
  }

  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");
  const baseName = path.basename(safePath).toLowerCase();

  // Never serve dotfiles, node_modules, api/, or server config
  if (
    baseName.startsWith(".") ||
    BLOCKED_FILES.has(baseName) ||
    safePath.startsWith("api" + path.sep) ||
    safePath.startsWith("node_modules" + path.sep)
  ) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  const fullPath = path.join(ROOT_DIR, safePath);
  if (!fullPath.startsWith(ROOT_DIR)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(fullPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const headers = {
      "Content-Type": contentType,
      "Content-Length": stats.size,
      "X-Content-Type-Options": "nosniff",
    };

    // Cache heavy VRM models, backgrounds & audio cleanly; keep HTML/JS fresh
    if (ext === ".vrm" || ext === ".jpg" || ext === ".png" || ext === ".svg" || ext === ".mp3") {
      headers["Cache-Control"] = "public, max-age=86400";
    } else {
      headers["Cache-Control"] = "no-cache";
    }

    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(fullPath).pipe(res);
  });
});

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Say Hi First running on http://0.0.0.0:${PORT}`);
});

