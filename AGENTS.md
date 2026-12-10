# TraceX - Architectural Blueprint & Agent Guidelines

TraceX is a mobile-first, zero-backend Single Page Application (SPA) for real-time cryptocurrency tracking, technical chart analysis, portfolio management, and on-chain intelligence. Built for web and Android/iOS Capacitor packaging.

---

## 1. Core Architecture & Tech Stack

- **Framework:** React 19 + TypeScript (Strict mode) + Vite 8
- **Styling:** Tailwind CSS v4 + Vanilla CSS Design Tokens (`src/index.css`)
- **State Management:** Zustand with LocalStorage Persistence (`tracex-storage-v3`)
- **Chart Engine:** TradingView Lightweight Charts (Lazy-loaded)
- **Data Pipeline:**
  - Real-time ticker feeds: Binance Public WebSocket Combined Stream (`wss://stream.binance.com:9443`) with batched updates and Page Visibility API throttling.
  - Search & Historical Klines: Binance Public REST API (`api.binance.com`).
  - Macro Sentiment: Alternative.me Fear & Greed Index API (`api.alternative.me`).
  - Bitcoin MVRV: Coin Metrics Community API (`CapMVRVCur`) primary with `bitcoin-data.com` fallback, hourly cache, and source-date freshness.
  - Market Breadth: Top 20 USDT markets by quote volume, classified above their 20-day and 50-day daily moving averages.
  - Volatility: BTC daily ATR14 derived from Binance spot klines.
  - Stablecoin Liquidity: DefiLlama global USD-pegged stablecoin supply with 7-day and 30-day changes.
  - Market Dominance: Coinlore Global API (`api.coinlore.net/api/global/`).
  - Futures Intelligence: Binance Futures REST API (`fapi.binance.com` for Long/Short, Funding Rate, Taker Volume, and Open Interest).

---

## 2. Directory Structure

```
src/
├── components/
│   ├── analytics/        # Macro, on-chain, derivatives & technical terminal
│   │   ├── AnalyticsView.tsx       # Loading, refresh and section controller
│   │   ├── AnalyticsSkeleton.tsx   # Responsive loading state
│   │   ├── AnalyticsPrimitives.tsx # Shared cards, source and stale indicators
│   │   ├── MarketGateCard.tsx     # Compact four-signal market regime summary + active signals
│   │   ├── MarketConditionsPanel.tsx # Breadth, volatility and liquidity detail
│   │   ├── CyclePanel.tsx          # Sentiment, MVRV and dominance
│   │   ├── DerivativesPanel.tsx   # Positioning, funding + APR, taker and OI
│   │   ├── FuturesMatrixCard.tsx   # Multi-asset futures basis & annualized funding table
│   │   ├── SectorRotationCard.tsx  # Category volume-weighted performance matrix
│   │   ├── TechnicalScreenerCard.tsx # Multi-asset daily technical signal matrix
│   │   └── TechnicalPanel.tsx      # BTC price, RSI, MAs, MACD, returns & S/R bands
│   ├── chart/            # TradingView Lightweight Charts & Technical Overlays
│   │   ├── DetailChartModal.tsx (Code-split with React.lazy, adaptive light/dark canvas)
│   │   └── volumeCandleSeries.ts
│   ├── common/           # Navigation, Header, Shell, Shared Modal, Banners
│   │   ├── BottomNav.tsx   (mobile <1024px)
│   │   ├── BrandLogo.tsx   # TraceX institutional SVG monogram mark
│   │   ├── Sidebar.tsx     (desktop ≥1024px)
│   │   ├── Modal.tsx       (ONLY overlay pattern — portal, Esc/backdrop close, scroll lock)
│   │   ├── CommandPaletteModal.tsx # Global Ctrl+K/⌘K command, navigation & coin launcher
│   │   ├── TradeCalculatorModal.tsx # Position Risk (R:R) & DCA simulator
│   │   ├── TerminalPrimitives.tsx # Shared terminal cards, headers, tabs, metrics & banners
│   │   ├── terminalTokens.ts
│   │   ├── Header.tsx
│   │   ├── OfflineBanner.tsx
│   │   ├── PullToRefresh.tsx
│   │   └── navItems.ts     (single source of truth for tab nav items)
│   ├── home/             # BTC cockpit, signal rail and wallet snapshot
│   │   └── HomeDashboardView.tsx
│   ├── markets/          # Watchlist, Search, Categories, Sort Chips, Sparklines
│   │   ├── AddWatchlistModal.tsx
│   │   ├── MarketItem.tsx
│   │   ├── MarketList.tsx
│   │   └── MarketTrendsBanner.tsx
│   └── portfolio/        # Ledger, PnL, DCA Merging, Risk & Rebalance, Sell Modals
│       ├── AddAssetModal.tsx
│       ├── CashReserveBadge.tsx
│       ├── PortfolioGroupSwitcher.tsx
│       ├── PortfolioItem.tsx
│       ├── PortfolioList.tsx
│       ├── PortfolioRiskPanel.tsx
│       ├── PortfolioSummary.tsx
│       ├── SellAssetModal.tsx
│       ├── SmartImportModal.tsx
│       └── TransactionHistoryPanel.tsx
├── hooks/
│   ├── useBinanceWebSocket.ts # Batched stream + visibility pause
│   ├── useColorScheme.ts      # Reactive two-state light/dark preference + system sync
│   ├── useNetworkStatus.ts    # Online/offline connection monitor
│   ├── useWalletDisplay.ts    # TRY balance values and USD price formatting
│   ├── useSwipeNavigation.ts  # Touch-only tab swipe (mobile)
│   └── useTabHotkeys.ts       # Desktop keys 1-4 switch tabs
├── services/
│   ├── analyticsEnhancementsApi.ts # Sector rotation, futures basis matrix & tech screener
│   ├── binanceApi.ts          # Spot REST endpoints (Klines, Search)
│   ├── marketConditionsApi.ts # Breadth, ATR helpers and stablecoin liquidity
│   ├── onChainApi.ts          # Multi-period FNG, MVRV, Dominance, Taker Vol, RSI/MACD
│   └── storageCache.ts        # Namespaced localStorage cache with timestamp
├── store/
│   └── useCryptoStore.ts      # Central portfolio/market Zustand store
├── types/
│   └── crypto.ts              # TypeScript interfaces & domain types
└── utils/
    ├── formatters.ts          # Currency, percentage, timestamp helpers
    ├── haptics.ts             # Web Vibration API tactile touch helper
    ├── portfolioAnalytics.ts  # HHI risk metrics, stress scenarios, rebalance & CSV ledger
    ├── portfolioValuation.ts  # Quote-aware USD valuation and PnL
    ├── technicalIndicators.ts # Shared EMA/SMA/RSI/ATR/MACD primitives
    └── tradeCalculator.ts     # Position sizing (R:R) & DCA scenario math
```

---

## 3. Design System: "TraceX Institutional"

All UI elements must strictly adhere to the corporate fintech TraceX Institutional design system:

1. **Color Tokens (Light & Institutional Dark Mode via `<meta name="color-scheme">` + `@custom-variant dark`):**
   - Background Canvas: `#f8fafc` (`bg-slate-50`) / Dark: `#020617` (`dark:bg-slate-950`)
   - Primary Surfaces (Cards / Modals / Sidebar / Header): `#ffffff` (`bg-white`) / Dark: `#0f172a` (`dark:bg-slate-900`)
   - Secondary Inset Surfaces: `#f1f5f9` (`bg-slate-100`) / Dark: `#1e293b` (`dark:bg-slate-800`)
   - Executive Dark Accent Surfaces: `#0f172a` (`bg-slate-900`)
   - Brand Accent Primary: `#2563eb` (`bg-blue-600`, focus ring `#2563eb`, active nav `bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300`)
   - Profit / Loss: `#10b981` / `bg-emerald-50 text-emerald-700` and `#ef4444` / `bg-rose-50 text-rose-700` (with corresponding `dark:*` badges)
2. **Borders & Shadows:**
   - Hairline 1px borders: `border-slate-200` (`#e2e8f0`) on cards/dividers and `border-slate-300` (`#cbd5e1`) on inputs/controls
   - Soft diffused elevation: `shadow-2xs`, `shadow-xs`, `shadow-sm`, `shadow-lg`, `shadow-2xl` (no hard offset shadows)
   - Tactile micro-feedback: `transition-colors`, `active:scale-[0.98]`
3. **Typography & Icons:**
   - Clean sans-serif UI typography: `Inter` (`--font-sans`) with `tabular-nums` on all prices, balances, volumes, and percentages (`JetBrains Mono` reserved for code/technical values)
   - Sentence/Title case headings with `text-wrap: balance`; no `[BRACKETS]`, `//` slash dividers, or Unicode `➔` arrows
   - **NO CHEAP EMOJIS:** Never use cartoon emojis (`🔥`, `⚡`, `🐸`, `🤖`, `🏆`). Always use clean Lucide SVG icons with `stroke-[1.75]` or `stroke-[2]`.
4. **Shared Terminal UI:** page headers, card frames, metric tiles, segmented tabs and status banners use `components/common/TerminalPrimitives.tsx`; page-specific styling belongs in the owning feature.

---

## 4. Responsive Layout (Mobile ↔ Desktop)

- **Breakpoints (Tailwind):** `md: 768px` = tablet width/unclamp, `lg: 1024px` = desktop shell, `xl/2xl` = density steps. Mobile keeps `max-w-lg` centered column; from `md:` the shell unclamps (`App.tsx <main>`); `2xl` caps at `1600px`.
- **Navigation:** shared `NAV_ITEMS` in `navItems.ts`. `BottomNav` renders `<lg` only; `Sidebar` renders `≥lg` only. Never duplicate the tab list.
- **Shell width is controlled only in `App.tsx` + `Header.tsx` inner** (`max-w-lg md:max-w-none 2xl:max-w-[1600px] mx-auto`). Views must NOT set their own `max-w-* mx-auto` on their root (they add padding `px-4 md:px-6` only).
- **Lists → grids:** Markets/Portfolio switch to `md:grid-cols-2 xl:grid-cols-3`; Home uses its existing `lg:grid-cols-3` cockpit; Portfolio keeps its existing summary-plus-grid layout.
- **Modals:** always `components/common/Modal.tsx` (`variant="sheet"` default → bottom sheet on mobile, centered from `sm:`; `variant="centered"` for forms). Sizes scale wider at `lg:`. No hand-rolled `fixed inset-0` overlays.
- **Desktop affordances:** hover lift/feedback (`lg:hover:-translate-y-0.5`), `:focus-visible` ink ring (index.css), text selection enabled `≥lg`, keys `1–4` tab switch, `Esc` closes topmost dialog only.
- **Motion:** transform/opacity only, 150–300ms, `prefers-reduced-motion` kills all keyframe animations (index.css).

---

## 5. Coding Standards

- **Strict TypeScript:** No `any`. Explicit interfaces for all data structures and component props.
- **Functional Paradigm:** Pure functional components and React Hooks.
- **Defensive API Calls:** Every external fetch (`bitcoin-data.com`, `alternative.me`, `binance.com`) must have a `try/catch` fallback to cached or mathematical default values so the UI never breaks.
- **Performance Budget:**
  - Heavy libraries (like chart engines) must remain lazy-loaded with `React.lazy()` and `Suspense`.
  - WebSocket ticker updates must be batched (never update Zustand on every single raw WebSocket packet).
  - Background tabs must suspend WebSocket connections to preserve device battery.
- **Mobile First:** Ensure all touch targets are $\ge 44\text{px}$, notch safe-area paddings (`pt-safe`, `pb-safe`) are respected, and overscroll handles smoothly — then verify the same screen at `md:`/`lg:`/`xl:` (multi-column, no dead bottom-nav padding).
