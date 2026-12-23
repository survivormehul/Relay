# Local verification • 23 December 2026

Reproduce with npm test. Two Node suites passed. The SQLite HTTP adapter acknowledged 100 unique events in 360 ms on the first run and 419 ms in a subsequent run. Tests verify ID equality, fan-out, single and bulk replay, no redundant healthy sends, failed transaction rollback, missed queue notification, expired lease claims, exhausted retries, stale result fencing and independent queue recovery. The exhaustion test advances due times in SQLite.

With Wrangler dev on port 8792, run these sequentially against isolated local state. They create synthetic events and change simulated receiver modes.

- node tests/live.mjs — 100 concurrent HTTP acknowledgements in 1,046 ms then 991 ms. Each run observed 100 delivered Ledger jobs plus 100 unresolved Orders jobs, queued 100 recoveries, then verified 200 deliveries. The second slow Orders test timed out at 2,013 ms, Ledger returned 200 in 7 ms, then Orders returned 200 in 8 ms on automatic retry.
- node tests/ui.mjs — installed Chrome, fresh headless sessions at 1320×850 and 390×850. Login, single send, event inspection, Escape dismissal and four navigation views passed without horizontal overflow. Screenshots saved locally under ignored .private.
- node tests/recovery.mjs — mobile batch, incident preview, healthy mode restoration and outstanding list clearance passed. Automatic retry can race the confirmation. The API test separately checks the replay count.
- npm run build — Wrangler dry run detected both queues, D1, the service binding and static assets. No upload.

No hosted performance, real phone, screen reader, long-run uptime, external application or production crash test has been completed. Do not report these results as production evidence.