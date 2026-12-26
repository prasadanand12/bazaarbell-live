# BazaarBell Live Dashboard — Complete Deployment & Launch Guide

This repository contains everything needed to build and deploy **BazaarBell** (`bazaarbell.in`) for **$0/month hosting** on Cloudflare Pages & Workers with free SSL, live market data API polling, AdSense readiness, and 24/7 uptime monitoring.

## Project Structure
- `public/index.html` — BazaarBell real-time dashboard (Bullish/Bearish Breakouts, Live Resistance & Support Pivot Matrix, Price Action Indicators, Market News, Live Market Data API Panel, and Zero-CLS Ad Slots) with SRI-verified external scripts and accessible `<dialog>` / sortable table semantics.
- `public/styles.css` — Precompiled, minified Tailwind CSS (`npm run build` from `src/input.css` + `tailwind.config.js`).
- `public/_headers` — Cloudflare Pages security headers (`CSP`, `X-Frame-Options`, `Permissions-Policy`, `COOP`, `Referrer-Policy`, `X-Content-Type-Options`) and cache rules.
- `public/robots.txt` & `public/sitemap.xml` — Search engine indexing files for `bazaarbell.in`.
- `public/ads.txt` — Google AdSense verification file (update with your Publisher ID).
- `cloudflare-worker/worker.js` & `cloudflare-worker/wrangler.jsonc` — Optional free Cloudflare Worker proxy (`bazaarbell-live-api`) with batch symbol support, Finnhub US fallback, `/health` endpoint, and Workers Logs & Traces enabled.

---

## Step 1: Build Locally (Optional if Editing Styles)
```bash
npm install
npm run build
```
This compiles `src/input.css` into `public/styles.css`.

## Step 2: Deploy Static Site Free on Cloudflare Pages (24/7 Hosting)

### Option A — Connect GitHub Repo (Recommended for Auto-Deploys)
1. Sign in to **https://dash.cloudflare.com/** (free account).
2. Go to **Workers & Pages** → **Create** → **Pages** → **Import an existing Git repository**.
3. Select `bazaarbell-live`.
4. Set:
   - **Build command**: `npm run build` (or leave blank since `public/styles.css` is prebuilt)
   - **Build output directory**: `public`
5. Click **Save and Deploy**. Your site goes live on `https://bazaarbell-live.pages.dev`.

### Option B — Direct Upload / Wrangler CLI
```bash
npx wrangler pages deploy public --project-name=bazaarbell-live
```

## Step 3: Connect Your Custom Domain (`bazaarbell.in`)
1. Inside your Cloudflare Pages project, open **Custom domains** → **Set up a custom domain**.
2. Enter `bazaarbell.in` (or `live.bazaarbell.in`).
3. Follow Cloudflare's prompt to add the CNAME record (or switch nameservers) at your registrar (**Porkbun**, **GoDaddy India**, or **BigRock**). Free HTTPS/SSL activates automatically.

## Step 4: Connect Real-Time Market Data (Live Market Data API Panel)
You have two free options built directly into the **Live Market Data API** panel on the right side of the dashboard:

### Option A — Quick Direct Key (Browser Session Only)
1. Create a free API key at **https://twelvedata.com/** (covers Indian **NSE** + **US** stocks) or **https://finnhub.io/** (US stocks).
2. Open your live dashboard → **Live Market Data API** panel → select your provider, paste your API key, pick a refresh interval (`30s` recommended for free tier), and click **Connect & Poll**.

### Option B — Private Cloudflare Worker Proxy (Best for Public Traffic)
1. Deploy the Worker from `cloudflare-worker/`:
   ```bash
   cd cloudflare-worker
   npx wrangler deploy
   npx wrangler secret put TWELVEDATA_KEY
   # Optional US fallback:
   npx wrangler secret put FINNHUB_KEY
   ```
2. Verify health at `https://bazaarbell-live-api.<your-subdomain>.workers.dev/health`.
3. Select **Cloudflare Worker Proxy (Custom)** in the dashboard's **Live Market Data API** panel, paste your Worker URL, and click **Connect & Poll**.

> Note: `wrangler.jsonc` enables Workers Logs, Issues, and 5% sampled Traces. Usage beyond the Cloudflare free tier allowance may incur observability charges; see [Cloudflare Observability Pricing](https://developers.cloudflare.com/observability/pricing/).

## Step 5: Enable Google AdSense (When Ready)
1. Replace `pub-XXXXXXXXXXXXXXXX` inside `public/ads.txt` with your Google AdSense Publisher ID.
2. In `public/index.html`, add your AdSense `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX" crossorigin="anonymous"></script>` inside `<head>`, and drop `<ins class="adsbygoogle">` blocks into `AD_SLOT_1`, `AD_SLOT_2`, and `AD_SLOT_3`.
3. Redeploy to Cloudflare Pages. Use the header's **Ads: ON / OFF** button anytime you want a clean, ad-free screen for recording Reels or Shorts.

## Step 6: Set Up Free 24/7 Uptime Monitoring
1. Create a free account at **https://uptimerobot.com/**.
2. Click **+ Add New Monitor** → **HTTP(s)** → enter `https://bazaarbell.in` (and optionally your Worker `/health` URL) → set interval to **5 minutes** → add your alert contact.
