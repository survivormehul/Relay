# Relay acceptance and scope

The [recorded results](test-results.md) distinguish local checks from hosted checks. The demo uses synthetic input and two independent destinations.

| Requirement | Evidence | Scope limit |
| --- | --- | --- |
| Accept events during a receiver outage | Hosted burst accepted 100 unique events and showed two jobs per event. Local tests inject a failed write and dropped queue notifications. | Acceptance begins at Relay. Delivery confirmation does not establish order fulfillment. |
| Recover automatically | Hosted timeout recovered on retry. A hosted sweep processed two jobs inserted directly into D1 without initial notifications. | Hosted sweep evidence starts at persisted jobs. Fault injection at the hosted intake boundary was not exercised. |
| Diagnose and recover failures | The inspector shows payloads and attempt history. Hosted replay completed all outstanding Orders work while Ledger kept one successful attempt per event. | The UI exposes a recent window and groups outstanding work by receiver. It has no external alert channel. |
| Test with no receiver setup | Playground provides fictional inputs and healthy, failing and slow receivers. A controlled external HTTPS test returned 204 and the demo returned to simulator-only mode. | Use fictional data only. |
| Usability on desktop and mobile | Browser tests covered recovery, Escape dismissal, long payloads and 390 px hosted login without horizontal overflow. | Physical-device and screen-reader checks remain open. |

The shared reviewer key grants intake and administration on a synthetic workspace. Relay bounds JSON payloads, checks replay eligibility, avoids forwarding the bearer to receivers, and blocks receiver redirects. Receiver timeouts can cause a duplicate delivery, so clients should deduplicate with the event ID. The generic intake supports optional provider-scoped deduplication. The signed test adapters were verified separately and are outside the public reviewer deployment. Per-user permissions, external alerts and source-side reconciliation remain outside the current scope. [Provider verification](provider-test-results.md)

A visible tab polling every five seconds can make 17,280 requests per day. Version checks reduce idle D1 reads at the cost of state-change writes. A successful 100-event run sends 200 jobs and uses roughly 600 queue operations before retries or additional sweeps. The estimate excludes duplicate wakeups and other traffic. [Product rationale](../PRODUCT.md) · [Architecture](../ARCHITECTURE.md) · [Platform sources](research.md)