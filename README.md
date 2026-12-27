# Relay

Relay is a webhook delivery console for seeing what happened during a receiver outage and recovering outstanding deliveries by destination.

[Open the hosted demo](https://relay-review-988fcf.pages.dev/) · [Product decisions](PRODUCT.md) · [Architecture](ARCHITECTURE.md) · [Verification](docs/test-results.md) · [AI collaboration](ai/PROMPTS.md)

The public Cloudflare Pages demo uses a shared synthetic workspace. Its backend runs on private Workers backed by D1 and two queues. Reviewer access uses a key provided separately. Use fictional data only.

## Try the recovery flow

1. Open **Playground**. Set **Orders** to **Fail** and leave **Ledger** healthy.
2. Send one or ten sample payments. Inspect an event after its first attempts complete. Orders should show a 503 while Ledger succeeds.
3. Open the Orders recovery group, restore Orders to healthy and review the outstanding jobs. Confirm replay while jobs are still eligible, or inspect the automatic retry if it completes first.
4. Verify that Orders succeeds and the same event still has one successful Ledger attempt. Use **Slow** to try a timeout.

The hosted test accepted 100 synthetic events in 652 ms and reconciled all 200 delivery jobs. The browser check passed at 390 px. See the [recorded results and limitations](docs/test-results.md).

## Local setup

Use Node.js 22.20 or later with built-in SQLite support. From the project root on Windows, run the commands below. On macOS or Linux, use `npm ci` and `npm run local`.

```powershell
npm.cmd ci
npm.cmd run local
```

Open http://127.0.0.1:8788 and enter the local key `local`. The adapter uses a local SQLite file, in-process queues and a 15-second repair timer. Set the `RELAY_KEY` environment variable to override the local key. Keep the development server on loopback.

To use the Cloudflare emulator, create an ignored `.dev.vars` file containing `RELAY_KEY="local"` and run:

```powershell
npm.cmd run db
npm.cmd run dev -- --port 8792
```

Open http://127.0.0.1:8792. The emulator uses a separate database. Trigger cron manually when running Wrangler dev.

## Signed provider test intake

This release candidate adds opt-in Stripe test and Shopify development-store intake. One genuine Shopify test order reached a separate sandbox. Stripe verification uses signed local fixtures. The public reviewer demo stays on the synthetic recovery release. See [setup](docs/provider-setup.md) and [verification](docs/provider-test-results.md).

## Verify locally

```powershell
npm.cmd test
node tests/verify-local.mjs
node tests/recovery-ux.mjs
```

The verification runner boots a fresh loopback Worker and simulator. The recovery browser test requires Chrome. For API use, POST a JSON object with a string `type` to `/api/events`, using an Authorization bearer header with the applicable workspace key. A new intake returns HTTP 202 and an ID. Optionally include both string fields `provider` and `provider_event_id`; retrying the same pair returns HTTP 200 with the original ID and `duplicate: true`. Inspect the event at `GET /api/events/{id}`.

## Contribution and AI-use disclosure

The initial prototype and the signed provider extension were AI-authored. The candidate implemented provider-scoped ingestion deduplication with AI guidance and review; the [candidate commit](https://github.com/survivormehul/Relay/commit/684c70aa7d26e19912f8672fa9d1d53b353e2e2d) preserves that attribution. Six local tests passed, and the hosted duplicate check returned 202/200 with one event and two delivery jobs. See [AI disclosure](ai/PROMPTS.md), [session evidence](ai/sessions/README.md) and [verification](docs/test-results.md).

## Boundaries

Relay uses at-least-once delivery. Receivers can use the stable event ID to guard against duplicate processing. The demo has two fixed destination slots and a shared key. Signed provider intake stays disabled on the hosted reviewer deployment. Relay can recover jobs for events it has accepted. It has no provider-side reconciliation or backfill for events that never reached it. The demo omits external alerts. History displays up to 1,000 recent jobs and 1,000 outstanding jobs. Replay previews cover up to 400 deliveries per action. Fixed retry delays ignore Retry-After. The [architecture notes](ARCHITECTURE.md) explain failure handling and scaling tradeoffs.