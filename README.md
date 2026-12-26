# BazaarBell Live (`@bazaarbell.in`)

Real-time Indian (NSE) & US (NASDAQ) market tracker, bullish/bearish breakout scanner, intraday support & resistance pivot matrix, technical indicators (EMA 9, SMA 20, VWAP, Bollinger Bands, RSI 14), live paper portfolio, bell alerts, and Cloudflare Worker market-data proxy.

## Development

```bash
npm install
npm run build
```

Serve `public/` locally with any static server:

```bash
npx serve public
```

See [DEPLOYMENT_STEPS.md](./DEPLOYMENT_STEPS.md) for Cloudflare Pages, custom domain (`bazaarbell.in`), Cloudflare Worker proxy, and AdSense setup.
