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
  { symbol: "NIFTY 50", yahoo: "^NSEI", name: "NIFTY 50 Benchmark Index", exchange: "INDEXNSE", market: "INDEX", currency: "INR" },
  { symbol: "SENSEX", yahoo: "^BSESN", name: "BSE SENSEX Benchmark Index", exchange: "INDEXBOM", market: "INDEX", currency: "INR" },
  { symbol: "ADANIENT", yahoo: "ADANIENT.NS", name: "Adani Enterprises Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "BAJAJ-AUTO", yahoo: "BAJAJ-AUTO.NS", name: "Bajaj Auto Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "TRENT", yahoo: "TRENT.NS", name: "Trent Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "HINDALCO", yahoo: "HINDALCO.NS", name: "Hindalco Industries Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "SBIN", yahoo: "SBIN.NS", name: "State Bank of India", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "WIPRO", yahoo: "WIPRO.NS", name: "Wipro Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "BHARTIARTL", yahoo: "BHARTIARTL.NS", name: "Bharti Airtel Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "ITC", yahoo: "ITC.NS", name: "ITC Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "INFY", yahoo: "INFY.NS", name: "Infosys Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "LT", yahoo: "LT.NS", name: "Larsen & Toubro Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "BAJFINANCE", yahoo: "BAJFINANCE.NS", name: "Bajaj Finance Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "RELIANCE", yahoo: "RELIANCE.NS", name: "Reliance Industries Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "TCS", yahoo: "TCS.NS", name: "Tata Consultancy Services Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "HDFCBANK", yahoo: "HDFCBANK.NS", name: "HDFC Bank Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  { symbol: "ICICIBANK", yahoo: "ICICIBANK.NS", name: "ICICI Bank Ltd", exchange: "NSE", market: "NSE", currency: "INR" },
  // Benchmark Commodities & Indian Commodity ETFs
  { symbol: "GOLD", yahoo: "GC=F", name: "Gold Futures (COMEX • $/oz)", exchange: "COMEX", market: "COMMODITY", currency: "USD", unit: "$/oz", aliases: "gold xau mcx bullion sona" },
  { symbol: "SILVER", yahoo: "SI=F", name: "Silver Futures (COMEX • $/oz)", exchange: "COMEX", market: "COMMODITY", currency: "USD", unit: "$/oz", aliases: "silver xag chandi mcx" },
  { symbol: "CRUDEOIL", yahoo: "CL=F", name: "Crude Oil WTI Futures (NYMEX • $/bbl)", exchange: "NYMEX", market: "COMMODITY", currency: "USD", unit: "$/bbl", aliases: "crude oil wti petroleum mcx" },
  { symbol: "BRENT", yahoo: "BZ=F", name: "Brent Crude Oil Futures (ICE • $/bbl)", exchange: "ICE", market: "COMMODITY", currency: "USD", unit: "$/bbl", aliases: "brent crude oil uk oil" },
  { symbol: "NATURALGAS", yahoo: "NG=F", name: "Natural Gas Futures (NYMEX • $/MMBtu)", exchange: "NYMEX", market: "COMMODITY", currency: "USD", unit: "$/MMBtu", aliases: "natural gas ng gas mcx" },
  { symbol: "COPPER", yahoo: "HG=F", name: "Copper Futures (COMEX • $/lb)", exchange: "COMEX", market: "COMMODITY", currency: "USD", unit: "$/lb", aliases: "copper metal mcx" },
  { symbol: "GOLDBEES", yahoo: "GOLDBEES.NS", name: "Nippon India Gold BeES ETF (NSE • ₹)", exchange: "NSE", market: "COMMODITY", currency: "INR", unit: "INR ETF", aliases: "gold bees etf mcx gold inr" },
  { symbol: "SILVERBEES", yahoo: "SILVERBEES.NS", name: "Nippon India Silver BeES ETF (NSE • ₹)", exchange: "NSE", market: "COMMODITY", currency: "INR", unit: "INR ETF", aliases: "silver bees etf mcx silver inr" },
  // US Tech Leaders
  { symbol: "MSFT", yahoo: "MSFT", name: "Microsoft Corp", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" },
  { symbol: "GOOGL", yahoo: "GOOGL", name: "Alphabet Inc Class A", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" },
  { symbol: "AAPL", yahoo: "AAPL", name: "Apple Inc", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" },
  { symbol: "NVDA", yahoo: "NVDA", name: "NVIDIA Corp", exchange: "NASDAQ", market: "NASDAQ", currency: "USD" }
];

const EXTRA_CATALOG_INSTRUMENTS = [
  // Commodities (Metals, Energy, Agri & Indian Commodity Stocks/ETFs)
  { symbol: "ALUMINIUM", yahoo: "ALI=F", name: "Aluminium Futures (COMEX • $/MT)", exchange: "COMEX", market: "COMMODITY", currency: "USD", unit: "$/MT", aliases: "aluminum aluminium metal mcx" },
  { symbol: "PLATINUM", yahoo: "PL=F", name: "Platinum Futures (NYMEX • $/oz)", exchange: "NYMEX", market: "COMMODITY", currency: "USD", unit: "$/oz", aliases: "platinum precious metal" },
  { symbol: "PALLADIUM", yahoo: "PA=F", name: "Palladium Futures (NYMEX • $/oz)", exchange: "NYMEX", market: "COMMODITY", currency: "USD", unit: "$/oz", aliases: "palladium precious metal" },
  { symbol: "WHEAT", yahoo: "ZW=F", name: "Wheat Futures (CBOT • US¢/bu)", exchange: "CBOT", market: "COMMODITY", currency: "USX", unit: "US¢/bu", aliases: "wheat grain agri" },
  { symbol: "CORN", yahoo: "ZC=F", name: "Corn / Maize Futures (CBOT • US¢/bu)", exchange: "CBOT", market: "COMMODITY", currency: "USX", unit: "US¢/bu", aliases: "corn maize grain agri" },
  { symbol: "SOYBEAN", yahoo: "ZS=F", name: "Soybean Futures (CBOT • US¢/bu)", exchange: "CBOT", market: "COMMODITY", currency: "USX", unit: "US¢/bu", aliases: "soybean soya bean agri" },
  { symbol: "COTTON", yahoo: "CT=F", name: "Cotton Futures (ICE • US¢/lb)", exchange: "ICE", market: "COMMODITY", currency: "USX", unit: "US¢/lb", aliases: "cotton kapas textile agri mcx" },
  { symbol: "SUGAR", yahoo: "SB=F", name: "Sugar #11 Futures (ICE • US¢/lb)", exchange: "ICE", market: "COMMODITY", currency: "USX", unit: "US¢/lb", aliases: "sugar agri" },
  { symbol: "COFFEE", yahoo: "KC=F", name: "Coffee Futures (ICE • US¢/lb)", exchange: "ICE", market: "COMMODITY", currency: "USX", unit: "US¢/lb", aliases: "coffee agri" },
  { symbol: "HDFCGOLD", yahoo: "HDFCGOLD.NS", name: "HDFC Gold ETF (NSE • ₹)", exchange: "NSE", market: "COMMODITY", currency: "INR", unit: "INR ETF", aliases: "hdfc gold etf inr" },
  { symbol: "SETFGOLD", yahoo: "SETFGOLD.NS", name: "SBI Gold ETF (NSE • ₹)", exchange: "NSE", market: "COMMODITY", currency: "INR", unit: "INR ETF", aliases: "sbi gold etf inr" },
  { symbol: "MCX", yahoo: "MCX.NS", name: "Multi Commodity Exchange of India Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "mcx multi commodity exchange india" },
  { symbol: "HINDCOPPER", yahoo: "HINDCOPPER.NS", name: "Hindustan Copper Ltd (NSE)", exchange: "NSE", market: "NSE", currency: "INR", aliases: "hindustan copper mining commodity" },
  { symbol: "USDINR", yahoo: "USDINR=X", name: "USD / INR Exchange Rate", exchange: "FX", market: "COMMODITY", currency: "INR", unit: "₹/USD", aliases: "usd inr dollar rupee forex currency" },
  // Popular Indian Indices & NSE/BSE Equities (+ Recent Corporate Renames/Demergers)
  { symbol: "BANK NIFTY", yahoo: "^NSEBANK", name: "NIFTY Bank Index", exchange: "INDEXNSE", market: "INDEX", currency: "INR", aliases: "banknifty nifty bank" },
  { symbol: "NIFTY IT", yahoo: "^CNXIT", name: "NIFTY IT Sector Index", exchange: "INDEXNSE", market: "INDEX", currency: "INR", aliases: "nifty it tech index" },
  { symbol: "ETERNAL", yahoo: "ETERNAL.NS", name: "Eternal Ltd (formerly Zomato)", exchange: "NSE", market: "NSE", currency: "INR", aliases: "zomato eternal food delivery blinkit" },
  { symbol: "TMPV", yahoo: "TMPV.NS", name: "Tata Motors Passenger Vehicles Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "tata motors tatamotors auto ev" },
  { symbol: "TMCV", yahoo: "TMCV.NS", name: "Tata Motors Commercial Vehicles Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "tata motors tatamotors commercial" },
  { symbol: "MARUTI", yahoo: "MARUTI.NS", name: "Maruti Suzuki India Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "maruti suzuki auto" },
  { symbol: "M&M", yahoo: "M&M.NS", name: "Mahindra & Mahindra Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "mahindra auto suv" },
  { symbol: "HAL", yahoo: "HAL.NS", name: "Hindustan Aeronautics Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "hal hindustan aeronautics defence" },
  { symbol: "BEL", yahoo: "BEL.NS", name: "Bharat Electronics Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "bel bharat electronics defence" },
  { symbol: "IRCTC", yahoo: "IRCTC.NS", name: "Indian Railway Catering & Tourism Corp", exchange: "NSE", market: "NSE", currency: "INR", aliases: "irctc railways" },
  { symbol: "SUZLON", yahoo: "SUZLON.NS", name: "Suzlon Energy Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "suzlon renewable wind energy" },
  { symbol: "TATASTEEL", yahoo: "TATASTEEL.NS", name: "Tata Steel Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "tata steel metal" },
  { symbol: "TATAPOWER", yahoo: "TATAPOWER.NS", name: "Tata Power Co Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "tata power energy" },
  { symbol: "TITAN", yahoo: "TITAN.NS", name: "Titan Company Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "titan tanishq jewellery gold" },
  { symbol: "ASIANPAINT", yahoo: "ASIANPAINT.NS", name: "Asian Paints Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "asian paints" },
  { symbol: "SUNPHARMA", yahoo: "SUNPHARMA.NS", name: "Sun Pharmaceutical Industries Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "sun pharma healthcare" },
  { symbol: "ONGC", yahoo: "ONGC.NS", name: "Oil and Natural Gas Corporation Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "ongc crude oil gas" },
  { symbol: "COALINDIA", yahoo: "COALINDIA.NS", name: "Coal India Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "coal india energy" },
  { symbol: "VEDL", yahoo: "VEDL.NS", name: "Vedanta Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "vedanta metals mining" },
  { symbol: "PAYTM", yahoo: "PAYTM.NS", name: "One 97 Communications Ltd (Paytm)", exchange: "NSE", market: "NSE", currency: "INR", aliases: "paytm one97 fintech" },
  { symbol: "NYKAA", yahoo: "NYKAA.NS", name: "FSN E-Commerce Ventures Ltd (Nykaa)", exchange: "NSE", market: "NSE", currency: "INR", aliases: "nykaa fsn ecommerce" },
  { symbol: "MRF", yahoo: "MRF.NS", name: "MRF Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "mrf tyres" },
  { symbol: "DIXON", yahoo: "DIXON.NS", name: "Dixon Technologies (India) Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "dixon electronics ems" },
  { symbol: "KOTAKBANK", yahoo: "KOTAKBANK.NS", name: "Kotak Mahindra Bank Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "kotak bank" },
  { symbol: "AXISBANK", yahoo: "AXISBANK.NS", name: "Axis Bank Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "axis bank" },
  { symbol: "MAZDOCK", yahoo: "MAZDOCK.NS", name: "Mazagon Dock Shipbuilders Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "mazagon dock defence shipyard" },
  { symbol: "RVNL", yahoo: "RVNL.NS", name: "Rail Vikas Nigam Ltd", exchange: "NSE", market: "NSE", currency: "INR", aliases: "rvnl railway infra" },
  { symbol: "NIFTYBEES", yahoo: "NIFTYBEES.NS", name: "Nippon India ETF Nifty 50 BeES", exchange: "NSE", market: "NSE", currency: "INR", aliases: "nifty bees etf" },
  { symbol: "BANKBEES", yahoo: "BANKBEES.NS", name: "Nippon India ETF Bank BeES", exchange: "NSE", market: "NSE", currency: "INR", aliases: "bank bees etf" }
];

const ALL_CATALOG_INSTRUMENTS = [...DEFAULT_INSTRUMENTS, ...EXTRA_CATALOG_INSTRUMENTS];
const CATALOG_BY_SYMBOL = new Map(ALL_CATALOG_INSTRUMENTS.map((d) => [d.symbol.toUpperCase(), d]));
const CATALOG_BY_YAHOO = new Map(ALL_CATALOG_INSTRUMENTS.map((d) => [d.yahoo.toUpperCase(), d]));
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
    const isNse = clean.endsWith(":NSE") || clean.endsWith(".NS");
    const isBse = clean.endsWith(".BO") || clean.endsWith(":BSE");
    const bare = clean.replace(/:NSE$/i, "").replace(/\.NS$/i, "").replace(/:BSE$/i, "");

    let spec = null;
    if (CATALOG_BY_YAHOO.has(clean)) {
      spec = CATALOG_BY_YAHOO.get(clean);
    } else if (CATALOG_BY_SYMBOL.has(clean)) {
      spec = CATALOG_BY_SYMBOL.get(clean);
    } else if (isNse && CATALOG_BY_YAHOO.has(`${bare}.NS`)) {
      spec = CATALOG_BY_YAHOO.get(`${bare}.NS`);
    } else if (isNse && CATALOG_BY_SYMBOL.has(bare)) {
      spec = CATALOG_BY_SYMBOL.get(bare);
    } else if (/^[A-Z0-9.\-:^=& ]{1,30}$/.test(clean)) {
      if (isNse) {
        spec = { symbol: bare, yahoo: `${bare}.NS`, exchange: "NSE", market: "NSE", currency: "INR" };
      } else if (isBse) {
        const bseStem = bare.replace(/\.BO$/i, "");
        spec = { symbol: `${bseStem}.BO`, yahoo: `${bseStem}.BO`, exchange: "BSE", market: "BSE", currency: "INR" };
      } else if (clean.endsWith("=F")) {
        spec = { symbol: clean, yahoo: clean, exchange: "COMMODITY", market: "COMMODITY", currency: "USD" };
      } else if (clean.endsWith("=X")) {
        spec = { symbol: clean.replace("=X", ""), yahoo: clean, exchange: "FX", market: "COMMODITY", currency: clean.includes("INR") ? "INR" : "USD" };
      } else if (clean.startsWith("^")) {
        const isInIdx = clean.startsWith("^NSE") || clean.startsWith("^BSE") || clean.startsWith("^CNX") || clean === "^INDIAVIX";
        spec = { symbol: clean, yahoo: clean, exchange: isInIdx ? "INDEXNSE" : "INDEX", market: "INDEX", currency: isInIdx ? "INR" : "USD" };
      } else {
        spec = { symbol: bare, yahoo: clean, exchange: "NASDAQ", market: "NASDAQ", currency: "USD" };
      }
    }

    if (spec && !seen.has(spec.yahoo)) {
      seen.add(clean);
      seen.add(spec.yahoo);
      seen.add(spec.symbol);
      list.push(spec);
    }
    if (list.length >= 45) break;
  }
  return list.length ? list : DEFAULT_INSTRUMENTS;
}

function normalizeExchangeLabel(meta, fallbackItem) {
  const full = String(meta?.fullExchangeName || "").trim().toUpperCase();
  const shortEx = String(meta?.exchangeName || "").trim().toUpperCase();
  if (full === "NSE" || shortEx === "NSI") return fallbackItem.market === "INDEX" ? "INDEXNSE" : "NSE";
  if (full === "BSE" || shortEx === "BSE" || shortEx === "BOM") return fallbackItem.market === "INDEX" ? "INDEXBOM" : "BSE";
  if (["COMEX", "NYMEX", "CBOT", "ICE", "CME"].includes(full)) return full;
  if (shortEx === "CMX") return "COMEX";
  if (shortEx === "NYM") return "NYMEX";
  if (shortEx === "CBT") return "CBOT";
  if (shortEx === "NYB") return "ICE";
  if (full === "NASDAQGS" || full === "NASDAQ" || shortEx === "NMS" || shortEx === "NGM") return "NASDAQ";
  if (full === "NYSE" || shortEx === "NYQ") return "NYSE";
  if (fallbackItem.exchange && fallbackItem.exchange !== "COMMODITY") return fallbackItem.exchange;
  return full || shortEx || "MKT";
}

function resolveDecimals(rawPrice, meta, currency) {
  const hint = Number(meta?.priceHint);
  if (Number.isFinite(rawPrice) && rawPrice > 0 && rawPrice < 25 && hint >= 4) return 4;
  if (Number.isFinite(rawPrice) && rawPrice > 0 && rawPrice < 100 && hint >= 3 && currency !== "INR") return 3;
  return 2;
}

function computeAccuratePrevClose(meta, rawPrice, decimals) {
  let rawPrev = meta?.chartPreviousClose ?? meta?.previousClose ?? rawPrice;
  if (
    typeof meta?.fulldayChange === "number" &&
    Number.isFinite(meta.fulldayChange) &&
    Math.abs(meta.fulldayChange) > 1e-6 &&
    Math.abs(rawPrev - rawPrice) < 1e-6
  ) {
    rawPrev = rawPrice - meta.fulldayChange;
  }
  return Number(Number(rawPrev).toFixed(decimals));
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

    const resolvedCurrency = String(meta.currency || item.currency || "USD").toUpperCase();
    const resolvedExchange = normalizeExchangeLabel(meta, item);
    const resolvedMarket = item.market === "COMMODITY" || meta.instrumentType === "FUTURE"
      ? "COMMODITY"
      : resolvedExchange === "BSE"
        ? "BSE"
        : resolvedExchange === "NSE"
          ? "NSE"
          : (meta.instrumentType === "INDEX" ? "INDEX" : item.market);

    const decimals = resolveDecimals(meta.regularMarketPrice, meta, resolvedCurrency);
    const q = chartRes?.indicators?.quote?.[0] || {};
    const timestamps = Array.isArray(chartRes?.timestamp) ? chartRes.timestamp : [];
    const closes = Array.isArray(q.close) ? q.close : [];
    const opens = Array.isArray(q.open) ? q.open : [];

    const labels = [];
    const history = [];
    const timeFormatter = resolvedCurrency === "INR" ? istTimeFmt : usTimeFmt;
    for (let i = 0; i < closes.length; i++) {
      const c = closes[i];
      const ts = timestamps[i];
      if (typeof c === "number" && Number.isFinite(c) && typeof ts === "number") {
        labels.push(timeFormatter.format(new Date(ts * 1000)));
        history.push(Number(c.toFixed(decimals)));
      }
    }

    const firstOpen = opens.find((v) => typeof v === "number" && Number.isFinite(v));
    const price = Number(meta.regularMarketPrice.toFixed(decimals));
    const prevClose = computeAccuratePrevClose(meta, meta.regularMarketPrice, decimals);
    const high = Number(((meta.regularMarketDayHigh ?? Math.max(price, ...history))).toFixed(decimals));
    const low = Number(((meta.regularMarketDayLow ?? Math.min(price, ...history))).toFixed(decimals));
    const open = Number(((firstOpen ?? prevClose)).toFixed(decimals));
    const volume = Number(meta.regularMarketVolume || 0);
    const high52 = typeof meta.fiftyTwoWeekHigh === "number" && Number.isFinite(meta.fiftyTwoWeekHigh)
      ? Number(meta.fiftyTwoWeekHigh.toFixed(decimals))
      : null;
    const low52 = typeof meta.fiftyTwoWeekLow === "number" && Number.isFinite(meta.fiftyTwoWeekLow)
      ? Number(meta.fiftyTwoWeekLow.toFixed(decimals))
      : null;

    return {
      symbol: item.symbol,
      yahoo: item.yahoo,
      name: item.name || meta.shortName || meta.longName || item.symbol,
      exchange: resolvedExchange,
      market: resolvedMarket,
      currency: resolvedCurrency,
      unit: item.unit || null,
      decimals,
      price,
      prevClose,
      high,
      low,
      open,
      high52,
      low52,
      volume,
      marketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null,
      labels: labels.slice(-24),
      history: history.slice(-24)
    };
  } finally {
    clearTimeout(timer);
  }
}

const chartCache = new Map();
const inflightChartRequests = new Map();

const CHART_RANGES = {
  "1D": { yahooRange: "1d", defaultInterval: "5m", cacheMs: 5000, allowed: ["1m", "2m", "5m", "15m", "30m", "1h"] },
  "5D": { yahooRange: "5d", defaultInterval: "15m", cacheMs: 30000, allowed: ["5m", "15m", "30m", "1h"] },
  "1M": { yahooRange: "1mo", defaultInterval: "1h", cacheMs: 60000, allowed: ["15m", "30m", "1h", "1d"] },
  "6M": { yahooRange: "6mo", defaultInterval: "1d", cacheMs: 300000, allowed: ["1h", "1d", "1wk"] },
  "1Y": { yahooRange: "1y", defaultInterval: "1d", cacheMs: 300000, allowed: ["1d", "1wk", "1mo"] },
  "5Y": { yahooRange: "5y", defaultInterval: "1wk", cacheMs: 600000, allowed: ["1d", "1wk", "1mo"] }
};

function normalizeRangeKey(raw) {
  const up = String(raw || "1D").trim().toUpperCase();
  if (up === "1MO") return "1M";
  if (up === "6MO") return "6M";
  return CHART_RANGES[up] ? up : "1D";
}

function normalizeIntervalKey(rawInterval, rangeKey) {
  const cfg = CHART_RANGES[rangeKey] || CHART_RANGES["1D"];
  const low = String(rawInterval || "auto").trim().toLowerCase();
  if (!low || low === "auto") return cfg.defaultInterval;
  if (cfg.allowed.includes(low)) return low;
  return cfg.defaultInterval;
}

function makeChartLabelFormatter(rangeKey, intervalKey, currency) {
  const timeZone = currency === "INR" ? "Asia/Kolkata" : "America/New_York";
  if (rangeKey === "1D") {
    return new Intl.DateTimeFormat(currency === "INR" ? "en-IN" : "en-US", {
      timeZone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit"
    });
  }
  if (rangeKey === "5D" || (rangeKey === "1M" && ["15m", "30m", "1h"].includes(intervalKey))) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
  }
  if (rangeKey === "5Y") {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone,
      month: "short",
      year: "2-digit"
    });
  }
  return new Intl.DateTimeFormat("en-IN", {
    timeZone,
    day: "2-digit",
    month: "short"
  });
}

async function getChartSeries(symbolParam, rangeParam, intervalParam) {
  const resolved = resolveInstruments(symbolParam || "NIFTY 50")[0];
  const rangeKey = normalizeRangeKey(rangeParam);
  const cfg = CHART_RANGES[rangeKey];
  const intervalKey = normalizeIntervalKey(intervalParam, rangeKey);
  const cacheKey = `${resolved.symbol}|${rangeKey}|${intervalKey}`;

  const cached = chartCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < cfg.cacheMs) {
    return { ...cached.data, cached: true };
  }

  if (inflightChartRequests.has(cacheKey)) {
    return inflightChartRequests.get(cacheKey);
  }

  const job = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(resolved.yahoo)}?interval=${encodeURIComponent(intervalKey)}&range=${encodeURIComponent(cfg.yahooRange)}`;
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; BazaarBell/1.1)",
          "Accept": "application/json"
        },
        signal: controller.signal
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${resolved.symbol}`);
      }
      const payload = await res.json();
      const chartRes = payload?.chart?.result?.[0];
      const meta = chartRes?.meta;
      if (!meta || typeof meta.regularMarketPrice !== "number") {
        throw new Error(`No chart data returned for ${resolved.symbol}`);
      }

      const resolvedCurrency = String(meta.currency || resolved.currency || "USD").toUpperCase();
      const resolvedExchange = normalizeExchangeLabel(meta, resolved);
      const resolvedMarket = resolved.market === "COMMODITY" || meta.instrumentType === "FUTURE"
        ? "COMMODITY"
        : resolvedExchange === "BSE"
          ? "BSE"
          : resolvedExchange === "NSE"
            ? "NSE"
            : (meta.instrumentType === "INDEX" ? "INDEX" : resolved.market);
      const decimals = resolveDecimals(meta.regularMarketPrice, meta, resolvedCurrency);

      const q = chartRes?.indicators?.quote?.[0] || {};
      const timestamps = Array.isArray(chartRes?.timestamp) ? chartRes.timestamp : [];
      const closes = Array.isArray(q.close) ? q.close : [];
      const highs = Array.isArray(q.high) ? q.high : [];
      const lows = Array.isArray(q.low) ? q.low : [];
      const volumes = Array.isArray(q.volume) ? q.volume : [];
      const fmt = makeChartLabelFormatter(rangeKey, intervalKey, resolvedCurrency);

      const labels = [];
      const history = [];
      let periodHigh = -Infinity;
      let periodLow = Infinity;
      let periodVol = 0;

      for (let i = 0; i < closes.length; i++) {
        const c = closes[i];
        const ts = timestamps[i];
        if (typeof c === "number" && Number.isFinite(c) && typeof ts === "number") {
          const val = Number(c.toFixed(decimals));
          labels.push(fmt.format(new Date(ts * 1000)));
          history.push(val);
          const h = typeof highs[i] === "number" && Number.isFinite(highs[i]) ? highs[i] : val;
          const l = typeof lows[i] === "number" && Number.isFinite(lows[i]) ? lows[i] : val;
          if (h > periodHigh) periodHigh = h;
          if (l < periodLow) periodLow = l;
          if (typeof volumes[i] === "number" && Number.isFinite(volumes[i])) periodVol += volumes[i];
        }
      }

      const price = Number(meta.regularMarketPrice.toFixed(decimals));
      const dayPrevClose = computeAccuratePrevClose(meta, meta.regularMarketPrice, decimals);
      const baseCloseRaw = rangeKey === "1D"
        ? (dayPrevClose ?? history[0] ?? price)
        : (history[0] ?? dayPrevClose ?? price);
      const basePrice = Number(Number(baseCloseRaw).toFixed(decimals));

      const data = {
        provider: "bazaarbell-nse-live",
        symbol: resolved.symbol,
        yahoo: resolved.yahoo,
        name: resolved.name || meta.shortName || meta.longName || resolved.symbol,
        exchange: resolvedExchange,
        market: resolvedMarket,
        currency: resolvedCurrency,
        unit: resolved.unit || null,
        decimals,
        range: rangeKey,
        interval: intervalKey,
        price,
        basePrice,
        dayPrevClose,
        periodHigh: Number((Number.isFinite(periodHigh) ? periodHigh : price).toFixed(decimals)),
        periodLow: Number((Number.isFinite(periodLow) ? periodLow : price).toFixed(decimals)),
        volume: Number(meta.regularMarketVolume || periodVol || 0),
        fetchedAt: new Date().toISOString(),
        labels,
        history
      };
      if (history.length > 0) {
        chartCache.set(cacheKey, { ts: Date.now(), data });
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  })();

  inflightChartRequests.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inflightChartRequests.delete(cacheKey);
  }
}

const searchCache = new Map();
const inflightSearchRequests = new Map();
const SEARCH_CACHE_TTL_MS = 60000;

function normalizeYahooSearchQuote(q) {
  if (!q || !q.symbol) return null;
  const yahoo = String(q.symbol).trim().toUpperCase();
  const qType = String(q.quoteType || "").toUpperCase();
  if (qType === "CRYPTOCURRENCY" || qType === "OPTION" || qType === "NONE") return null;

  const catalogMatch = CATALOG_BY_YAHOO.get(yahoo);
  if (catalogMatch) {
    return {
      symbol: catalogMatch.symbol,
      yahoo: catalogMatch.yahoo,
      name: catalogMatch.name,
      exchange: catalogMatch.exchange,
      market: catalogMatch.market,
      currency: catalogMatch.currency,
      unit: catalogMatch.unit || null,
      inCatalog: true
    };
  }

  const rawName = String(q.longname || q.shortname || yahoo).trim();
  const exchDisp = String(q.exchDisp || q.exchange || "").trim().toUpperCase();
  if (/^[0-9A-Z]+\.BO$/.test(yahoo) && qType === "MUTUALFUND") return null;

  if (yahoo.endsWith(".NS")) {
    return {
      symbol: yahoo.slice(0, -3),
      yahoo,
      name: rawName,
      exchange: "NSE",
      market: "NSE",
      currency: "INR",
      unit: null
    };
  }
  if (yahoo.endsWith(".BO")) {
    return {
      symbol: yahoo,
      yahoo,
      name: rawName,
      exchange: "BSE",
      market: "BSE",
      currency: "INR",
      unit: null
    };
  }
  if (yahoo.startsWith("^NSE") || yahoo.startsWith("^BSE") || yahoo.startsWith("^CNX") || yahoo === "^INDIAVIX") {
    return {
      symbol: yahoo,
      yahoo,
      name: rawName,
      exchange: yahoo.startsWith("^BSE") ? "INDEXBOM" : "INDEXNSE",
      market: "INDEX",
      currency: "INR",
      unit: null
    };
  }
  if (yahoo.endsWith("=F") || qType === "FUTURE") {
    if (/(^| )TAS( |$)/i.test(rawName) || /T=F$/i.test(yahoo) || /0=F$/i.test(yahoo) || /\d{2}\.(CMX|NYM|CBT|NYB)$/i.test(yahoo)) {
      return null;
    }
    const shortEx = String(q.exchange || "").trim().toUpperCase();
    const exMap = { CMX: "COMEX", NYM: "NYMEX", CBT: "CBOT", NYB: "ICE", CME: "CME" };
    return {
      symbol: yahoo,
      yahoo,
      name: rawName,
      exchange: exMap[shortEx] || exMap[exchDisp] || (exchDisp.includes("COMMOD") ? "COMEX" : exchDisp) || "COMMODITY",
      market: "COMMODITY",
      currency: "USD",
      unit: null
    };
  }
  if (yahoo === "USDINR=X" || yahoo === "EURINR=X" || yahoo === "GBPINR=X" || yahoo === "JPYINR=X") {
    return {
      symbol: yahoo.replace("=X", ""),
      yahoo,
      name: rawName,
      exchange: "FX",
      market: "COMMODITY",
      currency: "INR",
      unit: "INR FX"
    };
  }
  if (qType === "EQUITY" || qType === "ETF") {
    if (["NASDAQ", "NMS", "NGM", "NYSE", "NYQ", "PCX", "ARCA"].includes(exchDisp) || ["NMS", "NGM", "NYQ", "PCX"].includes(String(q.exchange || "").toUpperCase())) {
      const cleanEx = (exchDisp === "NYQ" || exchDisp === "NYSE") ? "NYSE" : "NASDAQ";
      return {
        symbol: yahoo,
        yahoo,
        name: rawName,
        exchange: cleanEx,
        market: "NASDAQ",
        currency: "USD",
        unit: null
      };
    }
  }
  return null;
}

async function fetchYahooSearchRaw(query, isIndiaRegion) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const params = new URLSearchParams({
      q: query,
      quotesCount: isIndiaRegion ? "20" : "15",
      newsCount: "0"
    });
    if (isIndiaRegion) {
      params.set("region", "IN");
      params.set("lang", "en-IN");
    }
    const url = `https://query1.finance.yahoo.com/v1/finance/search?${params.toString()}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; BazaarBell/1.1)",
        "Accept": "application/json"
      },
      signal: controller.signal
    });
    if (!res.ok) return [];
    const json = await res.json().catch(() => null);
    return Array.isArray(json?.quotes) ? json.quotes : [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function scoreSearchItem(item, queryLow, scope) {
  const symLow = item.symbol.toLowerCase();
  const yahLow = item.yahoo.toLowerCase();
  const nameLow = (item.name || "").toLowerCase();
  const aliasLow = (item.aliases || "").toLowerCase();
  const isIndia = item.market === "NSE" || item.market === "BSE" || (item.market === "INDEX" && item.currency === "INR");
  const isCommodity = item.market === "COMMODITY";

  if (scope === "INDIA" && !isIndia) return -9999;
  if (scope === "COMMODITY" && !isCommodity && !/(mcx|copper|gold|silver|oil|ongc|coal|alu|zinc|steel)/i.test(aliasLow + " " + nameLow)) {
    return -9999;
  }

  let score = 0;
  if (symLow === queryLow || yahLow === queryLow || `${symLow}.ns` === queryLow) score += 200;
  else if (symLow.startsWith(queryLow) || yahLow.startsWith(queryLow)) score += 120;
  else if (nameLow.includes(queryLow)) score += 80;
  else if (aliasLow.includes(queryLow)) score += 70;
  else if (symLow.includes(queryLow)) score += 60;

  if (item.inCatalog) score += 35;

  if (scope === "COMMODITY") {
    if (isCommodity) score += 140;
    if (item.unit) score += 25;
  } else if (scope === "INDIA") {
    if (item.market === "NSE") score += 90;
    else if (item.market === "INDEX") score += 75;
    else if (item.market === "BSE") score += 50;
  } else {
    if (item.market === "NSE") score += 65;
    else if (isCommodity) score += 62;
    else if (item.market === "INDEX" && item.currency === "INR") score += 55;
    else if (item.market === "BSE") score += 35;
  }
  return score;
}

async function searchInstruments(queryParam, scopeParam) {
  const query = String(queryParam || "").trim().slice(0, 60);
  const scopeRaw = String(scopeParam || "ALL").trim().toUpperCase();
  const scope = ["ALL", "INDIA", "COMMODITY"].includes(scopeRaw) ? scopeRaw : "ALL";
  const cacheKey = `${scope}|${query.toLowerCase()}`;

  if (!query) {
    const featured = ALL_CATALOG_INSTRUMENTS
      .filter((item) => {
        if (scope === "COMMODITY") return item.market === "COMMODITY";
        if (scope === "INDIA") return item.market === "NSE" || item.market === "INDEX";
        return item.market === "COMMODITY" || item.market === "NSE" || item.market === "INDEX";
      })
      .slice(0, 18)
      .map(({ aliases, ...rest }) => rest);
    return { query: "", scope, results: featured };
  }

  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < SEARCH_CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }

  if (inflightSearchRequests.has(cacheKey)) {
    return inflightSearchRequests.get(cacheKey);
  }

  const job = (async () => {
    const qLow = query.toLowerCase();
    const byYahoo = new Map();

    // 1. Curated Indian Equities, ETFs, Indices & Commodities (with aliases like Zomato / Tata Motors / MCX)
    for (const item of ALL_CATALOG_INSTRUMENTS) {
      const hay = `${item.symbol} ${item.yahoo} ${item.name} ${item.aliases || ""}`.toLowerCase();
      if (hay.includes(qLow)) {
        byYahoo.set(item.yahoo, { ...item, inCatalog: true });
      }
    }

    // 2. Live Yahoo Finance search across India region + global commodities/equities
    const fetchJobs = [];
    if (scope !== "COMMODITY") {
      fetchJobs.push(fetchYahooSearchRaw(query, true));
    }
    if (scope !== "INDIA") {
      fetchJobs.push(fetchYahooSearchRaw(query, false));
    }
    const settled = await Promise.all(fetchJobs);
    for (const batch of settled) {
      for (const raw of batch) {
        const norm = normalizeYahooSearchQuote(raw);
        if (norm && !byYahoo.has(norm.yahoo)) {
          byYahoo.set(norm.yahoo, norm);
        }
      }
    }

    const ranked = Array.from(byYahoo.values())
      .map((item) => ({ item, score: scoreSearchItem(item, qLow, scope) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 16)
      .map(({ item }) => {
        const { aliases, inCatalog, ...clean } = item;
        return clean;
      });

    const data = { query, scope, results: ranked, fetchedAt: new Date().toISOString() };
    if (searchCache.size > 300) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey) searchCache.delete(oldestKey);
    }
    searchCache.set(cacheKey, { ts: Date.now(), data });
    return data;
  })();

  inflightSearchRequests.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inflightSearchRequests.delete(cacheKey);
  }
}

async function getLiveQuotes(symbolsParam) {
  const instruments = resolveInstruments(symbolsParam);
  const cacheKey = instruments.map((i) => i.yahoo).join(",");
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
      source: "NSE/BSE/COMEX/NYMEX/NASDAQ Exchange Feed",
      nseOpen: session.nseOpen,
      usOpen: session.usOpen,
      fetchedAt: new Date().toISOString(),
      quotes,
      ...(warnings.length ? { warnings } : {})
    };
    if (quotes.length > 0) {
      if (quoteCache.size > 80) {
        const oldestKey = quoteCache.keys().next().value;
        if (oldestKey) quoteCache.delete(oldestKey);
      }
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

  if (reqPath === "/api/search") {
    try {
      const q = parsed.searchParams.get("q") || "";
      const scope = parsed.searchParams.get("scope") || "ALL";
      const result = await searchInstruments(q, scope);
      if (req.method === "HEAD") {
        res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" });
        res.end();
        return;
      }
      sendJson(res, 200, result, "public, max-age=60");
    } catch (err) {
      sendJson(res, 502, { error: "Unable to search instruments.", detail: err?.message || String(err) });
    }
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

  if (reqPath === "/api/chart") {
    try {
      const sym = parsed.searchParams.get("symbol") || "NIFTY 50";
      const range = parsed.searchParams.get("range") || "1D";
      const interval = parsed.searchParams.get("interval") || "auto";
      const result = await getChartSeries(sym, range, interval);
      if (req.method === "HEAD") {
        res.writeHead(200, { ...SECURITY_HEADERS, "Content-Type": "application/json; charset=utf-8" });
        res.end();
        return;
      }
      const maxAge = result.range === "1D" ? 5 : result.range === "5D" ? 30 : 60;
      sendJson(res, 200, result, `public, max-age=${maxAge}`);
    } catch (err) {
      sendJson(res, 502, { error: "Unable to fetch chart series.", detail: err?.message || String(err) });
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
