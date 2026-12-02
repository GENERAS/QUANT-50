# ARCHITECTURE.md — Kigali Quant System Blueprint & Product Specification

## 1. System Overview & Topology
**Kigali Quant** is an event-driven, decoupled algorithmic trading system built for a **$50.00 USDT** Binance Futures & Spot account, featuring a **<200ms Node.js Trading Engine** and a **Real-Time Web Admin Dashboard**.

```text
+-----------------------------------------------------------------------------+

|                    CONTROL PLANE (admin-dashboard/)                         |
|  React + Tailwind + Firebase Auth ---> Firestore / Cloud Functions (AES-256)|
+--------------------------------------+--------------------------------------+
                                       | (gRPC onSnapshot < 100ms)
                                       v
+-----------------------------------------------------------------------------+

|                    DATA PLANE (bot-engine/ on Tokyo VPS)                    |
|  Binance WS (<30ms) -> IndicatorStore -> 6-Gate Pipeline -> CCXT Executor   |
+--------------------------------------+--------------------------------------+
                                       | (REST API < 120ms)
                                       v
+-----------------------------------------------------------------------------+

|                    EXCHANGE LAYER (Binance Futures & Spot)                  |
|  Matching Engine: Market Entry + Native STOP_MARKET (-$2) & TP (+$4)        |
+-----------------------------------------------------------------------------+
```

---

## 2. Monorepo Directory Structure

```text
kigali-quant-system/
├── AGENTS.md                        # Mandatory rules for OpenCode AI
├── ARCHITECTURE.md                  # This system blueprint
├── bot-engine/
│   ├── package.json
│   ├── .env                         # MASTER_ENCRYPTION_KEY, FIREBASE_SERVICE_ACCOUNT
│   └── src/
│       ├── index.js                 # Bootstraps WS, Firebase onSnapshot, Heartbeat, Graceful Exit
│       ├── core/
│       │   ├── pipeline.js          # 6-Gate Decision Pipeline (<5ms)
│       │   ├── riskManager.js       # Fee-adjusted SL/TP math, -$6 Kill-Switch, 30m Cooldown
│       │   ├── regimeDetector.js    # AUTO mode market classifier (ADX 14 + BB Width)
│       │   ├── orderExecutor.js     # Atomic CCXT order + exchange SL/TP + Weight monitor
│       │   └── securityVault.js     # AES-256-GCM in-RAM decryption
│       ├── streams/
│       │   ├── binanceWs.js         # Persistent WebSocket manager (@kline, @bookTicker, !forceOrder)
│       │   └── indicatorStore.js    # Rolling candle buffer & technicalindicators runner
│       ├── strategies/
│       │   ├── index.js             # Strategy registry
│       │   ├── method1_trend.js     # Trend + Pullback Scalping
│       │   ├── method2_grid.js      # Sideways Limit Grid Trading
│       │   ├── method3_breakout.js  # Bollinger Squeeze OCO Breakout
│       │   ├── method4_liq.js       # Liquidation Cascade Rebound
│       │   ├── method5_dca.js       # 3x Safety-Order DCA Bot
│       │   └── method6_arb.js       # Delta-Neutral Funding / Triangular Arbitrage
│       └── learning/
│           ├── postMortem.js        # Tags losses (SLIPPAGE, CHOP, BAD_TIME) & Confidence Scores
│           └── geminiCoach.js       # Weekly Gemini API trade analysis & parameter suggestions
├── admin-dashboard/
│   ├── package.json
│   └── src/
│       ├── lib/firebase.js
│       ├── hooks/{useBotSettings.js, useLiveTrades.js}
│       ├── components/{layout, dashboard, strategies, settings, ai}/
│       └── pages/{LoginPage.jsx, DashboardPage.jsx, StrategiesPage.jsx, AiInsightsPage.jsx, SettingsPage.jsx, LogsPage.jsx}
└── firebase/
    ├── firestore.rules
    └── functions/encryptApiKeys.js
```

---

## 3. The 6-Gate Execution Pipeline (`bot-engine/src/core/pipeline.js`)
Every WebSocket market tick executes through 6 deterministic gates in under `5ms`:
1. **Gate 1 — System & Kill-Switch:** Verify `botEnabled === true`, `todayLoss < $6.00`, and `Date.now() > cooldownUntil`.
2. **Gate 2 — Concurrency Lock:** Verify `isOrderInFlight === false` and open positions `< maxOpenPositions`.
3. **Gate 3 — Macro News & Spread Guard:** Abort if current UTC time is within `±15 minutes` of scheduled high-impact macro releases (CPI, FOMC, NFP) or if bid-ask spread `> 0.05%`.
4. **Gate 4 — Orchestration Router:**
   * `MANUAL`: Route exclusively to `manualSelectedMethod` (if enabled).
   * `SCHEDULED`: Match current **Africa/Kigali (CAT / UTC+2)** hour to `schedule` map.
   * `AUTO`: Query `regimeDetector.js` (`ADX 14` & `Bollinger Band Width`) and select the highest-scoring enabled strategy (`confidenceScore >= 40`).
5. **Gate 5 — Signal & Fee-Adjusted Math:** Evaluate active strategy plugin; compute exact coin quantity, `-$1.75` price-distance Stop-Loss (`-$2.00` net after fees), and `+$4.25` price-distance Take-Profit (`+$4.00` net).
6. **Gate 6 — Atomic Execution & Async Sync:** Dispatch Market + `STOP_MARKET` + `TAKE_PROFIT_MARKET` to Binance; log trade to Firestore asynchronously after confirmation.

---

## 4. The 6 Built-In Strategy Modules (`bot-engine/src/strategies/`)

| ID | File | Market Regime | Symbol & Sizing | Risk / Reward Targets |
| :--- | :--- | :--- | :--- | :--- |
| `TREND_PULLBACK` | `method1_trend.js` | Strong Trend (`ADX > 25`), Price >/< `EMA 200`, `RSI 14` `<35` (Long) or `>65` (Short), Vol > SMA | `BTC/USDT` or `SOL/USDT`, `$10` Margin @ `20x` (`$200` pos) | SL: `-$2.00` net (`-$1.75` move)<br>TP: `+$4.00` net (`+$4.25` move) |
| `GRID` | `method2_grid.js` | Sideways / Ranging (`ADX < 20`) | `SOL/USDT`, `$30` split across 6 `Limit` orders (`$5` @ `5x` = `$25`/grid) | Master SL outside range: `-$2.00`<br>TP: `+$0.25–$0.35` per grid flip |
| `BREAKOUT` | `method3_breakout.js` | Volatility Squeeze (`BB Width` at 24h low) | `BTC/USDT`, `$10` Margin @ `20x`, OCO `STOP_MARKET` above/below range | SL: `-$2.00` net<br>TP: `+$5.00` net |
| `LIQUIDATION` | `method4_liq.js` | Forced Liquidation Spike (`!forceOrder@arr` `>$15M` in `10s` & `>1.2%` wick) | `BTC/USDT` or `SOL/USDT`, `$10` Margin @ `20x` fade entry | SL: `-$2.00` net<br>TP: `+$3.00` net |
| `DCA` | `method5_dca.js` | Mild Pullbacks | `SOL/USDT`, `3x` leverage, `$45` basket (`$5` base, `$7` @ `-1.5%`, `$11` @ `-3%`, `$22` @ `-5%`) | Hard Basket SL: `-7%` (`-$5.20`)<br>Dynamic TP: `+1.2%` above avg entry |
| `ARBITRAGE` | `method6_arb.js` | High Bullish Funding (`>0.04%` / 8h) or Spot spread | `SOL/USDT` (`$24` Spot + `$24` `1x` Short) — best at `$250+` capital | Delta-Neutral (`~$0` directional risk) |

---

## 5. Self-Learning & Gemini AI Coach (`bot-engine/src/learning/`)
1. **Post-Mortem Mistake Tagging (`postMortem.js`):** Every closed losing trade is analyzed and tagged:
   * `SLIPPAGE_ERROR`: Fill price slipped significantly vs signal price → temporarily blacklists pair for 60 mins.
   * `FALSE_BREAKOUT`: Stopped out within 5 minutes during low-volume chop → lowers `TREND`/`BREAKOUT` score and favors `GRID`.
   * `BAD_TIME_WINDOW`: Flags recurring losing hours (e.g., high-volatility US market open) in CAT.
2. **Confidence Scoring (`0–100`):** Calculated over a rolling window of the last 20 trades per strategy. If a strategy drops below `40`, it enters `PAUSED (Learning Cooldown)` in `AUTO` mode.
3. **Weekly Gemini Coach (`geminiCoach.js`):** Summarizes weekly trades from Firestore and sends them to `@google/generative-ai` (`gemini-2.5-flash`) to generate human-reviewable parameter recommendations on `/ai-insights`.

---

## 6. Firestore Database Schema

1. **`bot_settings/control_panel` (Read/Write by Admin; Read via `onSnapshot` by Engine):**
   * `botEnabled` (boolean), `environment` (`"TESTNET"` | `"MAINNET"`), `operationMode` (`"AUTO"` | `"MANUAL"` | `"SCHEDULED"`), `manualSelectedMethod` (string), `engineHeartbeat` (timestamp), `wsLatencyMs` (number), `walletBalanceUSDT` (number), `bnbFeeBalance` (number)
   * `enabledMethods`: `{ TREND_PULLBACK: true, GRID: true, BREAKOUT: true, LIQUIDATION: true, DCA: false, ARBITRAGE: false }`
   * `strategyParams`: `{ [methodId]: { symbol, timeframe, ...indicatorParams } }`
   * `strategyScores`: `{ [methodId]: { confidenceScore, netPnL, winRate, status } }`
   * `schedule`: `{ "00:00-08:00": "GRID", "08:00-15:00": "GRID", "15:00-22:00": "TREND_PULLBACK", "22:00-00:00": "BREAKOUT" }`
   * `riskConfig`: `{ marginUSD: 10, leverage: 20, maxLossUSD: 2.0, takeProfitUSD: 4.0, dailyLossLimitUSD: 6.0, cooldownMinutes: 30, subtractFeesFromSL: true, newsFilterEnabled: true }`
   * `commands`: `{ panicCloseAll: false, testConnection: false, resetDailyKillSwitch: false }`
2. **`encrypted_vault/binance` (Strictly `allow read, write: if false` for browsers; written only by Cloud Function, read only by Node.js Admin SDK):**
   * `apiKeyCipher` (string), `secretCipher` (string), `iv` (string), `authTag` (string), `updatedAt` (timestamp)
3. **`daily_stats/{YYYY-MM-DD}`:**
   * `date`, `startingBalance`, `netPnL`, `totalLossAmount`, `tradesCount`, `winsCount`, `lossesCount`, `consecutiveLosses`, `cooldownUntil`, `killSwitchTriggered`
4. **`trades/{orderId}`:**
   * `orderId`, `environment`, `method`, `symbol`, `side`, `marginUsed`, `leverage`, `positionSizeUSD`, `entryPrice`, `exitPrice`, `stopLossPrice`, `takeProfitPrice`, `feesUSD`, `netPnL`, `status` (`"OPEN"` | `"CLOSED"`), `exitReason`, `mistakeTag`, `executionLatencyMs`, `openedAt`, `closedAt`
5. **`ai_insights/{weekId}` & `system_logs/{logId}`:**
   * Weekly Gemini analysis reports and capped diagnostic logs (`level`, `message`, `apiWeightUsed`, `timestamp`).

---

## 7. Web Admin Dashboard UI/UX Spec (`admin-dashboard/`)

* **Theme & Brand:** **"Obsidian Terminal"** dark mode (`#0B0E14` background, `#161B22` cards, `#E2E8F0` text). Profit Green: `#10B981`, Loss Red: `#EF4444`, Warning Amber: `#F59E0B`. Fonts: `Inter` (UI) and `JetBrains Mono` (prices/code). Desktop sidebar, mobile bottom nav.
* **Global Header:** Persistent live status pills: 🟢 `ENGINE: ONLINE` / 🔴 `OFFLINE` (heartbeat `>15s` stale), 🟡 `TESTNET` / 🔴 `LIVE`, `Mode: AUTO/MANUAL/SCHEDULED`, `Latency: 142ms`, and a massive **Emergency Panic Close** button.
* **`/dashboard` (Command Center):** KPI row (Wallet, Today's PnL, Win Rate, Active Strategy & Confidence), large **Active Bot Brain** card (explaining why the engine picked a method), real-time open position tracker with live PnL, and a 7-day equity curve.
* **`/strategies` (Strategy Control):** Global `AUTO`/`MANUAL`/`SCHEDULED` segmented switch; 6 Strategy Cards showing descriptions, live per-strategy PnL/Win Rate, toggle switches, and editable indicator parameters; a 24-hour CAT Time Grid for scheduling.
* **`/ai-insights` (Self-Learning):** AI Confidence Meters (0–100), Mistake Breakdown donut chart (`Slippage`, `Chop`, `Bad Time`), and Gemini Coach recommendation cards with **Apply / Dismiss** buttons.
* **`/settings` (Risk & Vault):** Strict input forms for margin/leverage/SL/TP limits (enforcing fee-adjusted minimums), daily kill-switch config, and a **write-only** Binance API Key Vault form (Testnet/Live toggle, masked inputs, Test Connection, Rotate/Delete).
* **`/logs` (Audit Trail):** Filterable, color-coded trade ledger (Time CAT, Symbol, Method, PnL, Fees, Exit Reason, Mistake Tag) and a live-tailing engine console.
