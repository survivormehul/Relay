# Local provider verification

The extension sits on `feature/signed-provider-webhooks` in an isolated worktree. The backend is `36ba6d4` and the Sources UI is `2c09a9f`. Both commits are attributed to Codex (AI assistance).

| Check | Observed result |
| --- | --- |
| `npm.cmd test` on the final backend | 11 of 11 passed. Relay acknowledged 100 loopback HTTP requests in 398 ms, reopened durable events after queue notifications failed, and exercised real loopback receiver calls, isolated retries and replay. |
| Signed fixtures in `tests/providers.test.js` | Five tests passed. They cover native intake, missing and bad signatures, tampered bodies, a stale Stripe timestamp, live-data rejection, Shopify shop and topic checks, reserved provenance, duplicate IDs, bounded HTTP reads and isolated recovery. |
| `node tests/sources-ui.mjs` | Chrome passed at 390 px and 1320 px with mocked APIs. It checked source status, errors and retry, provenance, existing navigation and layout. |
| Integrated Chrome smoke test | The normal `local.js` entry point ran on loopback with a fresh SQLite store and fixture secrets. Both signed fixture posts returned 202. Both repeats returned 200 with the original Relay IDs. All four simulator jobs delivered. At 390 px, Chrome showed both configured sources and event provenance with no page errors or horizontal overflow. Event details omitted fixture customer fields. |

The provider fixture signatures were generated locally. No Stripe or Shopify account sent an event during these tests. Public hosting and GitHub were left untouched. A future Shopify verification needs a separately approved HTTPS endpoint, a dev-store subscription, and a test checkout. Stripe can be verified with an available sandbox and its CLI listener. See [provider setup](provider-setup.md).
