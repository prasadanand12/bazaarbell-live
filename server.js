const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = Number(process.env.PORT) || 8080;
const PUBLIC_DIR = path.resolve(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon"
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "SAMEORIGIN",
  "Permissions-Policy": "camera=(), geolocation=(), microphone=()",
  "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  "Content-Security-Policy": "object-src 'none'; base-uri 'none'; frame-ancestors 'self';"
};

function cacheControlFor(urlPath) {
  if (urlPath === "/" || urlPath === "/index.html") {
    return "public, max-age=0, must-revalidate";
  }
  if (urlPath === "/styles.css") {
    return "public, max-age=3600, must-revalidate";
  }
  return "public, max-age=3600";
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (!req.url) {
    res.writeHead(400, SECURITY_HEADERS);
    res.end("Bad Request");
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { ...SECURITY_HEADERS, Allow: "GET, HEAD" });
    res.end("Method Not Allowed");
    return;
  }

  const parsed = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  let reqPath = "/";
  try {
    reqPath = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400, SECURITY_HEADERS);
    res.end("Bad Request");
    return;
  }

  if (reqPath === "/health" || reqPath === "/api/health") {
    if (req.method === "HEAD") {
      res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" });
      res.end();
      return;
    }
    sendJson(res, 200, { ok: true, service: "bazaarbell-live", timestamp: new Date().toISOString() });
    return;
  }

  // Block hidden/metadata files like _headers
  if (reqPath === "/_headers" || path.basename(reqPath).startsWith(".")) {
    res.writeHead(404, SECURITY_HEADERS);
    res.end("Not Found");
    return;
  }

  const relativePath = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
  const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

  if (resolvedPath !== PUBLIC_DIR && !resolvedPath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403, SECURITY_HEADERS);
    res.end("Forbidden");
    return;
  }

  fs.stat(resolvedPath, (statErr, stats) => {
    const filePath = !statErr && stats.isFile() ? resolvedPath : path.join(PUBLIC_DIR, "index.html");
    const ext = path.extname(filePath).toLowerCase();
    const isFallback = filePath !== resolvedPath;

    if (isFallback && ext !== ".html") {
      res.writeHead(404, SECURITY_HEADERS);
      res.end("Not Found");
      return;
    }

    // Return 404 for unknown paths with explicit non-HTML extensions (e.g., .js, .css, .png)
    if (isFallback && path.extname(reqPath) && path.extname(reqPath).toLowerCase() !== ".html") {
      res.writeHead(404, SECURITY_HEADERS);
      res.end("Not Found");
      return;
    }

    fs.readFile(filePath, (readErr, data) => {
      if (readErr) {
        res.writeHead(500, SECURITY_HEADERS);
        res.end("Internal Server Error");
        return;
      }

      const contentType = MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream";
      res.writeHead(200, {
        ...SECURITY_HEADERS,
        "Content-Type": contentType,
        "Cache-Control": cacheControlFor(isFallback ? "/index.html" : reqPath),
        "Content-Length": data.length
      });
      if (req.method === "HEAD") res.end();
      else res.end(data);
    });
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`BazaarBell Live listening on port ${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
