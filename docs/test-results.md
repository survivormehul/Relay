# Local verification • 23 December 2026

Reproduce with npm test. Two Node suites passed. The SQLite HTTP adapter acknowledged 100 unique events in 360 ms on the first run and 419 ms in a subsequent run. Tests verify ID equality, fan-out, single and bulk replay, no redundant healthy sends, failed transaction rollback, missed queue notification, expired lease claims, exhausted retries, stale result fencing and independent queue recovery. The exhaustion test advances due times in SQLite.

With Wrangler dev on port 8792, run these sequentially against isolated local state. They create synthetic events and change simulated receiver modes.

- node tests/live.mjs — 100 concurrent HTTP acknowledgements in 1,046 ms then 991 ms. Each run observed 100 delivered Ledger jobs plus 100 unresolved Orders jobs, queued 100 recoveries, then verified 200 deliveries. The second slow Orders test timed out at 2,013 ms, Ledger returned 200 in 7 ms, then Orders returned 200 in 8 ms on automatic retry.
- node tests/ui.mjs — installed Chrome, fresh headless sessions at 1320×850 and 390×850. Login, single send, event inspection, Escape dismissal and four navigation views passed without horizontal overflow. Screenshots saved locally under ignored .private.
- node tests/recovery.mjs — mobile batch, incident preview, healthy mode restoration and outstanding list clearance passed. Automatic retry can race the confirmation. The API test separately checks the replay count.
- npm run build — Wrangler dry run detected both queues, D1, the service binding and static assets. No upload.

No hosted performance, real phone, screen reader, long-run uptime, external application or production crash test has been completed. Do not report these results as production evidence.
## Audit rerun at 3628cfa

A fresh local clone installed packages offline from the lockfile with npm ci --offline --no-audit --no-fund. All five Node tests passed. The HTTP acknowledgement burst took 531 ms in that clone. Both migrations applied to a fresh local D1 database. Main and private simulator dry runs passed. npm audit was not performed.

The loopback receiver test reopens a file-backed DB after both sends fail. It sends real HTTP POSTs through a test-only service adapter, observes a healthy 204 and failing 503, rejects a redirect, injects a storage failure after a successful receipt, and confirms the same event ID is sent again without the demo bearer. No external TLS success is claimed. See audit.md.

On Wrangler with both migrations, tests/live.mjs acknowledged 100 in 1,168 ms. The healthy receiver finished independently. Exactly 100 unresolved deliveries were requeued and all 200 finished. A slow attempt timed out at 2,009 ms, then returned 200 on retry. Ledger took 8 ms.

tests/endurance.mjs started at 2026-12-23T17:29:33.899Z. Orders failed five times. Polls observed total attempt counts 2, 3, 4, 5 and 6 at roughly 0, 6, 20, 65 and 187 seconds including the successful Ledger call. The 390px alert appeared. Concurrent replay calls returned one and zero queued respectively. Final history had seven attempts with one Ledger success and one Orders success. Original screenshot .private/exhausted.png predates a singular/plural copy fix.

tests/long-payload.mjs passed in Chrome at 360px with 15,500 characters in a field, markup displayed as text, exact ID and destination filters, dialog width and an empty search. tests/ui.mjs and tests/recovery.mjs passed on the revised build. Real-device and hosted checks remain outstanding.
