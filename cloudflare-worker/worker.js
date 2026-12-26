/**
 * BazaarBell Live Market Data Proxy (Cloudflare Worker - Free Tier: 100,000 req/day)
 * Supports:
 *   1. Twelve Data (env.TWELVEDATA_KEY) for NSE + US quotes
 *   2. Finnhub (env.FINNHUB_KEY) for US quotes
 *   3. Built-in Exchange Feed fallback (Yahoo Finance v8 chart) when no API key is configured
 */

const DEFAULT_SYMBOLS = [
  "RELIANCE:NSE",
  "TCS:NSE",
  "INFY:NSE",
  "ADANIENT:NSE",
  "AAPL",
  "NVDA"
];

const SYMBOL_RE = /^[A-Z0-9.\-:^]{1,20}$/;
const MAX_SYMBOLS = 24;
const TWELVEDATA_BATCH_SIZE = 8;

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=5",
      ...extraHeaders
    }
  });
}

function parseSymbols(rawParam) {
  const input = (rawParam || "").trim();
  const candidates = input ? input.split(",") : DEFAULT_SYMBOLS;
  const seen = new Set();
  const valid = [];
  for (const item of candidates) {
    const sym = item.trim().toUpperCase();
    if (!sym || seen.has(sym) || !SYMBOL_RE.test(sym)) continue;
    seen.add(sym);
    valid.push(sym);
    if (valid.length >= MAX_SYMBOLS) break;
  }
  return valid.length ? valid : DEFAULT_SYMBOLS;
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

async function fetchTwelveDataQuotes(symbols, apiKey) {
  const batches = chunkArray(symbols, TWELVEDATA_BATCH_SIZE);
  const quotes = [];
  const warnings = [];

  const responses = await Promise.allSettled(
    batches.map(async (batch) => {
      const tdUrl = `https://api.twelvedata.com/quote?symbol=${encodeURIComponent(batch.join(","))}&apikey=${encodeURIComponent(apiKey)}`;
      const res = await fetch(tdUrl);
      if (!res.ok) throw new Error(`Twelve Data HTTP ${res.status}`);
      const raw = await res.json();
      if (raw && raw.status === "error") throw new Error(raw.message || "Twelve Data API error");
      return raw;
    })
  );

  for (const outcome of responses) {
    if (outcome.status !== "fulfilled") {
      warnings.push(outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason));
      continue;
    }
    const raw = outcome.value;
    const items = raw && raw.symbol ? [raw] : Object.values(raw || {});
    for (const d of items) {
      if (!d || d.status === "error") {
        if (d && d.message) warnings.push(d.message);
        continue;
      }
      const price = parseFloat(d.close || d.price);
      if (!Number.isFinite(price) || price <= 0) continue;
      quotes.push({
        symbol: d.exchange === "NSE" ? `${d.symbol}:NSE` : d.symbol,
        price,
        prevClose: parseFloat(d.previous_close || 0) || 0,
        high: parseFloat(d.high || 0) || 0,
        low: parseFloat(d.low || 0) || 0,
        open: parseFloat(d.open || 0) || 0,
        volume: parseInt(d.volume || 0, 10) || 0
      });
    }
  }

  return { quotes, warnings };
}

async function fetchFinnhubQuotes(usSymbols, apiKey) {
  const quotes = [];
  const warnings = [];

  const results = await Promise.allSettled(
    usSymbols.map(async (sym) => {
      const res = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(sym)}&token=${encodeURIComponent(apiKey)}`
      );
      if (!res.ok) throw new Error(`Finnhub ${sym} HTTP ${res.status}`);
      const d = await res.json();
      if (d && typeof d.c === "number" && d.c > 0) {
        return {
          symbol: sym,
          price: d.c,
          prevClose: d.pc || 0,
          high: d.h || 0,
          low: d.l || 0,
          open: d.o || 0
        };
      }
      return null;
    })
  );

  for (const r of results) {
    if (r.status === "fulfilled" && r.value) quotes.push(r.value);
    else if (r.status === "rejected") warnings.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
  }

  return { quotes, warnings };
}

async function fetchYahooFallbackQuotes(symbols) {
  const quotes = [];
  const warnings = [];
  const results = await Promise.allSettled(
    symbols.map(async (sym) => {
      const isNse = sym.endsWith(":NSE") || sym.endsWith(".NS");
      const bare = sym.replace(/:NSE$/i, "").replace(/\.NS$/i, "");
      const yahooSym = isNse ? `${bare}.NS` : sym;
      const res = await fetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?interval=15m&range=1d`,
        { headers: { "User-Agent": "Mozilla/5.0 (compatible; BazaarBell/1.1)" } }
      );
      if (!res.ok) throw new Error(`Exchange feed ${sym} HTTP ${res.status}`);
      const raw = await res.json();
      const meta = raw?.chart?.result?.[0]?.meta;
      const q = raw?.chart?.result?.[0]?.indicators?.quote?.[0] || {};
      if (!meta || typeof meta.regularMarketPrice !== "number") return null;
      const firstOpen = Array.isArray(q.open) ? q.open.find((v) => typeof v === "number") : null;
      return {
        symbol: isNse ? `${bare}:NSE` : sym,
        price: Number(meta.regularMarketPrice.toFixed(2)),
        prevClose: Number((meta.chartPreviousClose ?? meta.previousClose ?? meta.regularMarketPrice).toFixed(2)),
        high: Number((meta.regularMarketDayHigh ?? meta.regularMarketPrice).toFixed(2)),
        low: Number((meta.regularMarketDayLow ?? meta.regularMarketPrice).toFixed(2)),
        open: Number((firstOpen ?? meta.chartPreviousClose ?? meta.regularMarketPrice).toFixed(2)),
        volume: Number(meta.regularMarketVolume || 0)
      };
    })
  );

  for (const r of results) {
    if (r.status === "fulfilled" && r.value) quotes.push(r.value);
    else if (r.status === "rejected") warnings.push(r.reason instanceof Error ? r.reason.message : String(r.reason));
  }
  return { quotes, warnings };
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed. Use GET." }, 405);
    }

    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return jsonResponse(
        {
          ok: true,
          service: "bazaarbell-live-api",
          providers: {
            twelvedata: Boolean(env.TWELVEDATA_KEY),
            finnhub: Boolean(env.FINNHUB_KEY),
            nseFallback: true
          },
          timestamp: new Date().toISOString()
        },
        200,
        { "Cache-Control": "no-store" }
      );
    }

    const symbols = parseSymbols(url.searchParams.get("symbols"));
    const quotesMap = new Map();
    const warnings = [];
    const usedProviders = [];

    if (env.TWELVEDATA_KEY) {
      const td = await fetchTwelveDataQuotes(symbols, env.TWELVEDATA_KEY);
      if (td.quotes.length > 0) usedProviders.push("twelvedata");
      for (const q of td.quotes) quotesMap.set(q.symbol, q);
      warnings.push(...td.warnings);
    }

    if (env.FINNHUB_KEY) {
      const missingUs = symbols.filter((s) => !s.includes(":") && !quotesMap.has(s));
      if (missingUs.length > 0) {
        const fh = await fetchFinnhubQuotes(missingUs, env.FINNHUB_KEY);
        if (fh.quotes.length > 0) usedProviders.push("finnhub");
        for (const q of fh.quotes) quotesMap.set(q.symbol, q);
        warnings.push(...fh.warnings);
      }
    }

    const missingAll = symbols.filter((s) => !quotesMap.has(s));
    if (missingAll.length > 0) {
      const yf = await fetchYahooFallbackQuotes(missingAll);
      if (yf.quotes.length > 0) usedProviders.push("nse-exchange-feed");
      for (const q of yf.quotes) quotesMap.set(q.symbol, q);
      warnings.push(...yf.warnings);
    }

    const quotes = Array.from(quotesMap.values());
    console.log(
      JSON.stringify({
        message: "quotes fetched",
        requested: symbols.length,
        returned: quotes.length,
        providers: usedProviders,
        warningsCount: warnings.length
      })
    );

    if (quotes.length === 0 && warnings.length > 0) {
      return jsonResponse(
        { error: "Upstream quote providers returned no data.", warnings },
        502,
        { "Cache-Control": "no-store" }
      );
    }

    return jsonResponse({
      provider: usedProviders.join("+") || "nse-exchange-feed",
      quotes,
      ...(warnings.length ? { warnings } : {})
    });
  }
};
