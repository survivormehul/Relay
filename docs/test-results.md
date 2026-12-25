# Local verification • 23 December 2026

Reproduce with npm test. Two Node suites passed. The SQLite HTTP adapter acknowledged 100 unique events in 360 ms on the first run and 419 ms in a subsequent run. Tests verify ID equality, fan-out, single and bulk replay, no redundant healthy sends, failed transaction rollback, missed queue notification, expired lease claims, exhausted retries, stale result fencing and independent queue recovery. The exhaustion test advances due times in SQLite.

With Wrangler dev on port 8792, run these sequentially against isolated local state. They create synthetic events and change simulated receiver modes.

- node tests/live.mjs — 100 concurrent HTTP acknowledgements in 1,046 ms then 991 ms. Each run observed 100 delivered Ledger jobs plus 100 unresolved Orders jobs, queued 100 recoveries, then verified 200 deliveries. The second slow Orders test timed out at 2,013 ms, Ledger returned 200 in 7 ms, then Orders returned 200 in 8 ms on automatic retry.
- node tests/ui.mjs — installed Chrome, fresh headless sessions at 1320×850 and 390×850. Login, single send, event inspection, Escape dismissal and four navigation views passed without horizontal overflow. Screenshots saved locally under ignored .private.
- node tests/recovery.mjs — mobile batch, incident preview, healthy mode restoration and outstanding list clearance passed. Automatic retry can race the confirmation. The API test separately checks the replay count.
- npm run build — Wrangler dry run detected both queues, D1, the service binding and static assets. No upload.

These runs took place locally. Separate hosted evidence is recorded below.
## Audit rerun at 3628cfa

A fresh local clone installed packages offline from the lockfile with npm ci --offline --no-audit --no-fund. All five Node tests passed. The HTTP acknowledgement burst took 531 ms in that clone. Both migrations applied to a fresh local D1 database. Main and private simulator dry runs passed. npm audit was not performed.

The loopback receiver test reopens a file-backed DB after both sends fail. It sends real HTTP POSTs through a test-only service adapter, observes a healthy 204 and failing 503, rejects a redirect, injects a storage failure after a successful receipt, and confirms the same event ID is sent again without the demo bearer. No external TLS success is claimed. See audit.md.

On Wrangler with both migrations, tests/live.mjs acknowledged 100 in 1,168 ms. The healthy receiver finished independently. Exactly 100 unresolved deliveries were requeued and all 200 finished. A slow attempt timed out at 2,009 ms, then returned 200 on retry. Ledger took 8 ms.

tests/endurance.mjs started at 2026-12-23T17:29:33.899Z. Orders failed five times. Polls observed total attempt counts 2, 3, 4, 5 and 6 at roughly 0, 6, 20, 65 and 187 seconds including the successful Ledger call. The 390px alert appeared. Concurrent replay calls returned one and zero queued respectively. Final history had seven attempts with one Ledger success and one Orders success. Original screenshot .private/exhausted.png predates a singular/plural copy fix.

tests/long-payload.mjs passed in Chrome at 360px with 15,500 characters in a field, markup displayed as text, exact ID and destination filters, dialog width and an empty search. tests/ui.mjs and tests/recovery.mjs passed on the revised build. Real-device and hosted checks remain outstanding.


## December 24 supporting-work review

- Started the regular `local.js` entry on 127.0.0.1:8788 with a separate temporary project copy and database. Using Chrome at 390px, created a sample from Playground, opened recovery, restored Orders and cleared the incident. The stored history had Orders 503 and 200, and one Ledger 200. No browser errors. Screenshot in `.private/relay-recovery-review.png`.
- `npm.cmd test` passed five tests. The SQLite adapter accepted 100 events in 411 ms.
- `node tests/verify-local.mjs` used fresh D1 state and a local simulator. The review run acknowledged 100 events in 1,028 ms, found 200 independent jobs, queued 100 recoveries and verified all 200 deliveries with one successful Ledger attempt per event. An Orders timeout at 2,010 ms recovered on retry. An earlier isolated run accepted 100 in 989 ms.
- `node tests/recovery-ux.mjs` passed actual login, failure and recovery at 390px and 1320px. Browser fixtures covered the 405-row preview, stale eligibility, uncertain errors, keyboard dismissal and a delayed response after a replacement dialog opened. These fixtures validate UI behavior. The backend tests separately verify actual bulk recovery.
- Fresh build-only copies of both Workers passed Wrangler deploy --dry-run. The main bundle resolved both queues, D1, the simulator and current static assets.
- This section records local prototype runs.

## Hosted prototype verification

The [Cloudflare Pages demo](https://relay-review-988fcf.pages.dev/) serves a synthetic reviewer workspace. The checks below were recorded on December 24, 2026, on the hosted prototype.

| Check | Hosted result |
| --- | --- |
| Access | Public HTML loaded, anonymous state requests returned 401, and reviewer sign-in succeeded. |
| Burst | 100 unique events received 202 in 652 ms and all 200 delivery jobs were observed. |
| Isolation and replay | Orders returned 503 while Ledger succeeded once per event. Replay queued 99 outstanding Orders jobs. All 200 deliveries finished and the healthy Ledger jobs were never resent. |
| Automatic retry | Slow Orders timed out and recovered automatically after the mode was restored. Ledger succeeded once. |
| Scheduled sweep | The live sweep delivered both jobs in 70.9 seconds after a synthetic event and its jobs were seeded directly in D1 without initial notifications. This checks recovery from persisted jobs. |
| Controlled HTTPS | A separate synthetic receiver returned 204 to Orders and Ledger returned 200. The simulator-only configuration was restored, a fresh event reached both receivers, and the temporary probe was removed. |
| Mobile browser | A clean 390 px Chrome context passed reviewer sign-in, dashboard, Playground and the horizontal overflow check. Physical-device testing remains open. |

The hosted results describe the prototype. A changed ingestion path requires a fresh run.

## Candidate contribution: provider-scoped identity (December 25)

The candidate's guided implementation adds an optional provider/event pair, composite unique index and duplicate intake handling. The candidate ran `npm.cmd test`: six local tests passed, zero failed; 100 HTTP acknowledgements took 350 ms. AI review independently checked same-pair concurrency, cross-provider identity, legacy requests, invalid identity, rollback and missed wakeup recovery. See [idempotency test](../tests/idempotency.test.js).

Hosted post-change check: migration 0003 applied in place. Two concurrent requests with the same pair returned 202 and 200 in 246 ms and the same original event ID; D1 held one event and two jobs. Two identity-free requests had distinct IDs. All six delivery jobs across three accepted events succeeded exactly once per destination. Existing synthetic event history remained readable (105 to 108 events); both simulators stayed healthy. These are focused post-change checks, not a complete new hosted burst test. The earlier hosted prototype benchmark above remains separately identified.
