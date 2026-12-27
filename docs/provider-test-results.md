# Provider verification

The native provider adapters and Sources UI were AI-authored. The provider checks ran apart from the public reviewer's historical tests.

| Check | Observed result |
| --- | --- |
| Shopify development store, isolated hosted sandbox | Shopify confirmed one fictional checkout with its no-charge Test Payment Gateway. Relay accepted one signed `orders/create` webhook under `shopify_dev`. Orders and Ledger each returned HTTP 200 once. The stored envelope contained only the event type, provider and provider delivery ID. Authenticated Chrome at 390 px showed the source and event detail with no customer fields, page errors or horizontal overflow. |
| Active hosted Shopify endpoint | An unsigned test-shaped request returned HTTP 401. Both simulator destinations were healthy at the end. |
| Isolated hosted synthetic recovery | New ingest returned 202. The duplicate returned 200 and the original Relay ID. Orders failed with 503 while Ledger succeeded once. Replay queued one Orders job, which then returned 200. Ledger received one attempt in total. |
| Local signed fixtures | Five tests passed across Stripe and Shopify. They covered missing or invalid signatures, tampering, stale Stripe timestamps, rejected live events, wrong Shopify shop or topic, duplicate IDs, bounded reads and isolated recovery. The focused signed Shopify test passed again after the genuine checkout. |
| Local regression suite on the provider branch | 11 of 11 passed. Relay acknowledged 100 loopback HTTP requests in 398 ms and verified persistence, loss of initial queue notifications, independent retry and replay. |
| Local browser checks | The Sources UI test passed at 390 px and 1320 px with mocked APIs. A separate 390 px browser smoke test against the local server rendered both signed fixtures. Their repeats kept the same Relay IDs and all four simulator jobs delivered. |

The genuine Shopify checkout succeeded on both first attempts. Duplicate handling and selective recovery were verified with fixtures and synthetic input. Authentic Stripe sandbox delivery remains unverified. Relay recovers accepted events only and has no provider-side reconciliation or backfill. Private receipts stay outside the repository. The public reviewer demo remains on the synthetic release. [Reviewer demo results](test-results.md)
