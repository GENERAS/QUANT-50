# AGENTS.md — Operational Rules & Guardrails for OpenCode AI

You are developing **Kigali Quant**, a multi-strategy automated Binance USDⓈ-M Futures & Spot trading engine (`bot-engine/`) paired with a real-time React + Tailwind + Firebase Admin Command Center (`admin-dashboard/`).

**CRITICAL:** Read and obey every rule in this file before creating, modifying, or deleting any file in this repository.

---

## 1. Non-Negotiable Security Rules (Zero-Tolerance)
1. **ZERO Frontend Binance Calls:** Never import `ccxt`, never reference Binance private REST endpoints, and never decrypt API keys inside `admin-dashboard/`. The browser frontend is strictly a Control Plane that reads/writes to Firebase Firestore and calls Firebase Cloud Functions.
2. **Write-Only API Key Vault:** Binance API keys pasted in the UI must be sent over HTTPS to `firebase/functions/encryptApiKeys.js`, encrypted server-side using **AES-256-GCM** (`MASTER_ENCRYPTION_KEY`), and stored in `/encrypted_vault/binance`. Firestore Security Rules must strictly enforce `allow read: if false;` on `/encrypted_vault/{doc}` for all client browsers.
3. **In-RAM Decryption Only:** Only `bot-engine/src/core/securityVault.js` may decrypt API keys, holding them strictly in process RAM. Never log API keys, secrets, or decrypted ciphers to `console.log`, files, or Firestore `/system_logs`.
4. **Environment Safety:** Always default to Binance Futures Testnet (`sandboxMode = true` / `://binancefuture.com`) unless `environment === "MAINNET"` is explicitly set in Firestore.

---

## 2. Capital & Financial Guardrails ($50.00 Account Protection)
Never allow UI presets, strategy plugins, or AI self-learning modules to override these hard risk invariants:
1. **Default Position Sizing:** `$10.00` margin × `20x` leverage = `$200.00` notional position size (gives 5 independent bullets on a `$50.00` account).
2. **Fee-Adjusted Stop-Loss (`-$2.00` Hard Max Loss):**
   * Binance USDⓈ-M Futures round-trip Taker fee on a `$200` position is `~$0.20–$0.25` (`0.05%` per side, `0.045%` with BNB discount).
   * Always calculate the exchange Stop-Loss trigger price using **net price movement of `-$1.75`** (`$1.75 / quantity`) so that `-$1.75 price loss + ~$0.25 fees = -$2.00 maximum net loss`.
3. **Fee-Adjusted Take-Profit (`+$4.00` Net Target):**
   * Place standard Take-Profit triggers at **`+$4.25` net price movement** so after `~$0.25` fees, the user nets `+$4.00` (1:2 Risk-to-Reward).
4. **Exchange-Side Survival:** Every single trade entry MUST submit exchange-native `STOP_MARKET` and `TAKE_PROFIT_MARKET` orders (`reduceOnly: true`) immediately alongside the entry order so Binance's matching engine protects the position even if the VPS loses power or internet.
5. **Daily Kill-Switch (`-$6.00`):** Before every trade, check `/daily_stats/{YYYY-MM-DD}`. If `totalLossAmount >= 6.00` or `killSwitchTriggered === true`, abort immediately until `00:00 UTC` (unless manually reset by the admin in `/settings`).
6. **Anti-Tilt Cooldown:** Two consecutive losing trades (`-$4.00` cumulative) must trigger an automatic **30-minute cooldown** (`cooldownUntil`) halting new entries.
7. **Precision Sanitization:** Always sanitize prices and quantities using CCXT's `exchange.priceToPrecision(symbol, price)` and `exchange.amountToPrecision(symbol, amount)` before order submission.

---

## 3. Latency & Binance Anti-Ban Architecture
1. **Sub-200ms Execution Path:** In `bot-engine/`, execute Binance order calls **first** and write trade logs to Firebase Firestore asynchronously (*fire-and-forget*) **after** order confirmation. Never `await` Firestore writes before sending an order.
2. **Zero REST Polling for Prices:** Never call `fetchTicker()` or `fetchOHLCV()` in intervals/loops. All market data (`@kline_15m`, `@bookTicker`, `!forceOrder@arr`) must enter via persistent WebSockets (`ws`) which consume **0 API Request Weight**.
3. **Rate-Limit Header Guard:** Inspect `x-mbx-used-weight-1m` after REST calls. If weight exceeds `1800` (out of `2400`), pause non-emergency REST calls for `15 seconds`.
4. **Minimum Notional Routing:** `BTC/USDT` requires a `$100` minimum order on Binance Futures. Strategies that slice capital into smaller orders (`method2_grid.js` and `method5_dca.js`) MUST default to `SOL/USDT` (which allows `$5` minimum notional).
5. **Idempotency Lock:** Maintain an in-memory `isOrderInFlight` boolean lock so duplicate WebSocket ticks within the same millisecond can never trigger duplicate orders.

---

## 4. Coding Standards & Plugin Contracts
1. **Monorepo Boundaries:**
   * `bot-engine/` — Node.js v20+ ESM (`"type": "module"`), `ws`, `ccxt`, `technicalindicators`, `firebase-admin`, `@google/generative-ai`.
   * `admin-dashboard/` — React 18+, Vite, Tailwind CSS (`#0B0E14` Obsidian Terminal dark theme), `firebase` client SDK, `lucide-react`, `recharts`.
   * `firebase/` — `firestore.rules` and Cloud Functions (`encryptApiKeys.js`).
2. **Strategy Plugin Interface:** Every file in `bot-engine/src/strategies/` must export a standard interface:
   ```js
   export default {
     id: 'TREND_PULLBACK', // Must match key in Firestore enabledMethods
     defaultSymbol: 'BTC/USDT',
     evaluate(marketState, params, riskConfig) {
       // Must return { action: 'BUY' | 'SELL' | 'HOLD', symbol, marginUSD, leverage, slNetUSD, tpNetUSD, reason }
     }
   };
   ```
3. **Graceful Hot-Swapping:** When Firestore `control_panel` updates via `onSnapshot`, update in-memory config immediately without restarting the process. If a position is currently open when `operationMode` or `enabledMethods` changes, allow the open trade to finish before applying the new strategy to the next signal.
4. **AI Coach Boundary:** `geminiCoach.js` and `postMortem.js` may adjust entry indicator parameters (e.g., RSI thresholds) or pause underperforming strategies (`confidenceScore < 40`), but **must never** modify `maxLossUSD`, `leverage`, or `dailyLossLimitUSD`.

---

## 5. Approved Package Manifest
Installed/approved dependencies for this repository. Do not substitute without explicit approval.

### `bot-engine/` (dependencies)
- `ws`
- `ccxt`
- `technicalindicators`
- `firebase-admin`
- `@google/generative-ai`
- `dotenv`

### `admin-dashboard/` (dependencies)
- `firebase`
- `lucide-react`
- `recharts`
- `lightweight-charts`
- `react-router-dom`

### `admin-dashboard/` (devDependencies)
- `tailwindcss`
- `@tailwindcss/vite`

### `firebase/functions/` (dependencies)
- `firebase-functions`
- `firebase-admin`
