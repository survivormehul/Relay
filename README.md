# Relay

An AI-assisted take-home prototype for inspecting and recovering incoming webhooks. Codex authored the current implementation and drafts. Candidate review and personal notes are pending. No public deployment yet.

## Run on Windows

Node 22.20 and npm were used. From this folder run:

```powershell
npm.cmd ci
npm.cmd run local
```

Open http://127.0.0.1:8788 and enter **local**. The Node adapter uses a private SQLite file, in-process queues and a 15-second repair timer. Set RELAY_KEY to override the local key. Never expose this development server publicly.

For the closer Cloudflare emulator use a separate terminal and a local-only .dev.vars file containing RELAY_KEY="local". The project already has an ignored local copy on the original machine.

```powershell
npm.cmd run db
npm.cmd run dev -- --port 8792
```

Open http://127.0.0.1:8792 with the same key. The emulated DB and Node DB are separate. Cron is manually triggered in Wrangler dev. See [verification](docs/test-results.md).

## Try the recovery flow

Open Playground, set Orders to Fail and Ledger to Healthy. Send 10 events. Open a row and inspect the two responses. Restore Orders to Healthy and review recovery before the automatic retries finish. Confirm the affected IDs. Verify the healthy destination still has a single successful attempt. Use Slow for an ambiguous timeout.

API clients send a JSON object with a string type to POST /api/events with Content-Type application/json and Authorization Bearer followed by the demo key. HTTP 202 returns the generated ID. Inspect GET /api/events/{id} with the same authorization.

## Deployment checklist • requires separate approval

1. Authenticate Wrangler and verify the intended account. Confirm free limits. Create a D1 database named relay and replace the all-zero database_id in wrangler.json. Create queues relay-orders and relay-ledger.
2. Apply migrations to that database with wrangler d1 migrations apply relay --remote. Deploy the private simulator first with wrangler deploy -c sim.json. Confirm that it has no public route.
3. Run npm run build for a dry run. Deploy the main Worker with wrangler deploy. The API fails closed until wrangler secret put RELAY_KEY supplies a long random reviewer key. Share it privately. Never deploy the development key.
4. Leave ORDERS_URL and LEDGER_URL unset in the hosted demo. Optional operator-provided trusted HTTPS endpoints replace simulation for those destinations and ignore UI mode changes. Never point a shared playground at real services. External responses store status text only. No external receiver test was performed.
5. Verify deployment in a private browser, test replay, inspect queue bindings, check minute sweeps after propagation and verify quotas. Keep the app available at least 14 days after actual submission. Check daily, retain the previous compatible deployment for rollback and leave stored events intact.

## Limits

One shared reviewer workspace and bearer key. No built-in rate limiting, signed provider support, accounts, external alerts or customer reconciliation. Use synthetic data only. Add edge throttling before broad access. No guaranteed ordering or source deduplication. Polling every five seconds while visible, recent 1,000 jobs and oldest 1,000 outstanding failures. Preview recovers up to 400 IDs per action. No historical incident boundaries, time filter or arbitrary multi-selection. Fixed delays ignore Retry-After. Free quotas and CPU must be verified live. See [design](PRODUCT.md), [architecture](ARCHITECTURE.md), [research](docs/research.md) and [AI notes](ai/PROMPTS.md).