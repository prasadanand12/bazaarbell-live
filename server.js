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

const DEFAULT_INSTRUMENTS = [
  { symbol: "NIFTY 50", yahoo: "^NSEI", exchange: "INDEXNSE", market: "INDEX", currency: "INR" },
  { symbol: "SENSEX", yahoo: "^BSESN", exchange: "INDEXBOM", market: "INDEX", currency: "INR" },
  { symbol: "ADANIENT", yahoo: "ADANIENT.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "BAJAJ-AUTO", yahoo: "BAJAJ-AUTO.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "TRENT", yahoo: "TRENT.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "HINDALCO", yahoo: "HINDALCO.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "SBIN", yahoo: "SBIN.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "WIPRO", yahoo: "WIPRO.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "BHARTIARTL", yahoo: "BHARTIARTL.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "ITC", yahoo: "ITC.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "INFY", yahoo: "INFY.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "LT", yahoo: "LT.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "BAJFINANCE", yahoo: "BAJFINANCE.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "RELIANCE", yahoo: "RELIANCE.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "TCS", yahoo: "TCS.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "HDFCBANK", yahoo: "HDFCBANK.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "ICICIBANK", yahoo: "ICICIBANK.NS", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "MSFT", yahoo: "MSFT", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" },
  { symbol: "GOOGL", yahoo: "GOOGL", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" },
  { symbol: "AAPL", yahoo: "AAPL", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" },
  { symbol: "NVDA", yahoo: "NVDA", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" }
];

const DEFAULT_BY_SYMBOL = new Map(DEFAULT_INSTRUMENTS.map((d) => [d.symbol, d]));
const CACHE_TTL_MS = 3000;
const quoteCache = new Map();
const inflightRequests = new Map();

const istTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour12: false,
  hour: "2-digit",
  minute: "2-digit"
});

const usTimeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour12: false,
  hour: "2-digit",
  minute: "2-digit"
});

function getMarketSessionState(now = new Date()) {
  const istParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(now);
  const istDay = istParts.find((p) => p.type === "weekday")?.value || "";
  const istMins = Number(istParts.find((p) => p.type === "hour")?.value || 0) * 60 + Number(istParts.find((p) => p.type === "minute")?.value || 0);
  const nseOpen = !["Sat", "Sun"].includes(istDay) && istMins >= 9 * 60 + 15 && istMins <= 15 * 60 + 30;

  const usParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).formatToParts(now);
  const usDay = usParts.find((p) => p.type === "weekday")?.value || "";
  const usMins = Number(usParts.find((p) => p.type === "hour")?.value || 0) * 60 + Number(usParts.find((p) => p.type === "minute")?.value || 0);
  const usOpen = !["Sat", "Sun"].includes(usDay) && usMins >= 9 * 60 + 30 && usMins <= 16 * 60;

  return { nseOpen, usOpen };
}

function resolveInstruments(symbolsParam) {
  if (!symbolsParam || !symbolsParam.trim()) {
    return DEFAULT_INSTRUMENTS;
  }
  const seen = new Set();
  const list = [];
  for (const raw of symbolsParam.split(",")) {
    const clean = raw.trim().toUpperCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    const bare = clean.replace(/:NSE$/i, "").replace(/\.NS$/i, "");
    if (DEFAULT_BY_SYMBOL.has(clean)) {
      list.push(DEFAULT_BY_SYMBOL.get(clean));
    } else if (DEFAULT_BY_SYMBOL.has(bare)) {
      list.push(DEFAULT_BY_SYMBOL.get(bare));
    } else if (/^[A-Z0-9.\-:^]{1,20}$/.test(clean)) {
      const isNse = clean.endsWith(":NSE") || clean.endsWith(".NS");
      list.push({
        symbol: bare,
        yahoo: isNse ? `${bare}.NS` : clean,
        exchange: isNse ? "NSE" : "NASDAQ",
        market: isNse ? "NSE" : "NASDAQ",
        currency: isNse ? "INR" : "USD"
      });
    }
    if (list.length >= 25) break;
  }
  return list.length ? list : DEFAULT_INSTRUMENTS;
}

async function fetchYahooChartQuote(item) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(item.yahoo)}?interval=15m&range=1d`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; BazaarBell/1.1)",
        "Accept": "application/json"
      },
      signal: controller.signal
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${item.symbol}`);
    }
    const payload = await res.json();
    const chartRes = payload?.chart?.result?.[0];
    const meta = chartRes?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") {
      return null;
    }

    const q = chartRes?.indicators?.quote?.[0] || {};
    const timestamps = Array.isArray(chartRes?.timestamp) ? chartRes.timestamp : [];
    const closes = Array.isArray(q.close) ? q.close : [];
    const opens = Array.isArray(q.open) ? q.open : [];

    const labels = [];
    const history = [];
    const timeFormatter = item.currency === "INR" ? istTimeFmt : usTimeFmt;
    for (let i = 0; i < closes.length; i++) {
      const c = closes[i];
      const ts = timestamps[i];
      if (typeof c === "number" && Number.isFinite(c) && typeof ts === "number") {
        labels.push(timeFormatter.format(new Date(ts * 1000)));
        history.push(Number(c.toFixed(2)));
      }
    }

    const firstOpen = opens.find((v) => typeof v === "number" && Number.isFinite(v));
    const price = Number(meta.regularMarketPrice.toFixed(2));
    const prevClose = Number(((meta.chartPreviousClose ?? meta.previousClose ?? price)).toFixed(2));
    const high = Number(((meta.regularMarketDayHigh ?? Math.max(price, ...history))).toFixed(2));
    const low = Number(((meta.regularMarketDayLow ?? Math.min(price, ...history))).toFixed(2));
    const open = Number(((firstOpen ?? prevClose)).toFixed(2));
    const volume = Number(meta.regularMarketVolume || 0);

    return {
      symbol: item.symbol,
      exchange: item.exchange,
      market: item.market,
      currency: item.currency,
      price,
      prevClose,
      high,
      low,
      open,
      volume,
      marketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
      labels: labels.slice(-24),
      history: history.slice(-24)
    };
  } finally {
    clearTimeout(timer);
  }
}

async function getLiveQuotes(symbolsParam) {
  const instruments = resolveInstruments(symbolsParam);
  const cacheKey = instruments.map((i) => i.symbol).join(",");
  const cached = quoteCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }

  if (inflightRequests.has(cacheKey)) {
    return inflightRequests.get(cacheKey);
  }

  const job = (async () => {
    const settled = await Promise.allSettled(instruments.map((item) => fetchYahooChartQuote(item)));
    const quotes = [];
    const warnings = [];
    for (let i = 0; i < settled.length; i++) {
      const outcome = settled[i];
      if (outcome.status === "fulfilled" && outcome.value) {
        quotes.push(outcome.value);
      } else if (outcome.status === "rejected") {
        warnings.push(`${instruments[i].symbol}: ${outcome.reason?.message || "fetch failed"}`);
      }
    }

    const session = getMarketSessionState();
    const data = {
      provider: "bazaarbell-nse-live",
      source: "NSE/BSE/NASDAQ Exchange Feed",
      nseOpen: session.nseOpen,
      usOpen: session.usOpen,
      fetchedAt: new Date().toISOString(),
      quotes,
      ...(warnings.length ? { warnings } : {})
    };
    if (quotes.length > 0) {
      quoteCache.set(cacheKey, { ts: Date.now(), data });
    }
    return data;
  })();

  inflightRequests.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inflightRequests.delete(cacheKey);
  }
}

function cacheControlFor(urlPath) {
  if (urlPath === "/" || urlPath === "/index.html") {
    return "public, max-age=0, must-revalidate";
  }
  if (urlPath === "/styles.css") {
    return "public, max-age=3600, must-revalidate";
  }
  return "public, max-age=3600";
}

function sendJson(res, statusCode, payload, cacheControl = "no-store") {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cacheControl,
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  if (!req.url) {
    res.writeHead(400, SECURITY_HEADERS);
    res.end("Bad Request");
    return;
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    res.end();
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { ...SECURITY_HEADERS, Allow: "GET, HEAD, OPTIONS" });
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
    sendJson(res, 200, { ok: true, service: "bazaarbell-live", nseApi: true, timestamp: new Date().toISOString() });
    return;
  }

  if (reqPath === "/api/quotes") {
    try {
      const result = await getLiveQuotes(parsed.searchParams.get("symbols") || "");
      const status = result.quotes.length > 0 ? 200 : 502;
      if (req.method === "HEAD") {
        res.writeHead(status, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" });
        res.end();
        return;
      }
      sendJson(res, status, result, "public, max-age=3");
    } catch (err) {
      sendJson(res, 502, { error: "Unable to fetch live NSE market quotes.", detail: err?.message || String(err) });
    }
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
