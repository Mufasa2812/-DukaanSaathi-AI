# DukaanSaathi AI

Voice-first sales and inventory assistant for Indian kirana stores. The Round 2 prototype focuses on one end-to-end flow: speak or type a sale, review the extracted details, confirm it, then update stock and the sales ledger.

## Run locally
Requires Node.js 22+. No API key, database account, or .env file is required.

```bash
npm start
```
Open http://localhost:3000.

## Run with Docker Compose
Requires Docker Engine and the Compose plugin.

```bash
docker compose up --build
```
Open http://localhost:3000. Port 3000 is exposed. A named Docker volume preserves demo data. Stop with `docker compose down`; use `docker compose down -v` only to delete the saved demo data.

## Environment
The app starts without a .env file. Optional variables:
- `PORT`: HTTP port (default 3000)
- `DATA_FILE`: JSON data path (default ./data/store.json)

See .env.example. Never commit secrets.

## Demonstration flow
1. Choose Hindi, Marathi, or English (India).
2. Tap the microphone or type a sale command.
3. Review the recognised transcript and parsed product, quantity, rate and total.
4. Confirm explicitly; the sale is not saved before confirmation.
5. The server validates stock, records the transaction and deducts inventory.
6. The assistant displays and, when supported, speaks the remaining stock.

Seed data includes rice, sugar, wheat flour, cooking oil, toor dal and milk. API routes: GET /api/health, GET /api/state, POST /api/sales, POST /api/restock, POST /api/expenses and POST /api/reset.

## Voice and dependencies
Speech input uses the browser Web Speech API where supported; availability and accuracy depend on browser, device, permission, network, accent and noise. Speech synthesis is an optional read-back. If recognition is unavailable, typed entry supports the same sale flow. Core functionality needs no paid AI key or external AI model.

This is a focused prototype, not a general-purpose LLM. Extraction is deterministic for supported product aliases and quantity/rate patterns. It asks for clarification when key information is missing and does not claim support for every dialect or noisy environment.

## Daily business report
The overview includes a same-day sales summary with transaction count, revenue, cost of goods sold, estimated gross profit and product-wise sales. Shop expenses can be recorded by category (rent, electricity, transport, staff, packaging or other). Only expenses entered for the current day are deducted from estimated gross profit. Older seeded demo expense values are retained separately and are not treated as real expenses. New sales preserve the unit cost at the time of sale for more reliable gross-profit estimates.

## Tests
```bash
npm test
```
Uses Node's built-in test runner to check app startup, sale persistence, stock deduction, validation, and English/Hindi/Marathi sale-command parsing.

## Scope and limitations
- One demo shop with seeded data; no authentication or multi-tenant isolation.
- JSON-file persistence is portable for evaluation, not intended for concurrent production workloads or multi-instance hosting.
- Browser voice support varies; use localhost or HTTPS and allow microphone access.
- No paid API key is needed to start or demonstrate the core workflow.

Built for Bharat, one conversation at a time.
