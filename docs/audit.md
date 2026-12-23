# Assignment audit • local prototype, 23 Dec 2026

Original brief (link redacted). Five days from receipt, actual receipt unconfirmed. Target 26 Dec 22:40 IST. Aim for 10–12 active hours. Record actual effort separately. No hosted acceptance claimed.

| Brief item | Evidence and remaining gap |
| --- | --- |
| Accept through downstream outage | D1 event and two jobs in a single batch before 202. A test rolls back a failed insert. A separate file-backed test closes and reopens SQLite after missed notifications. Availability of Relay itself and source retries are outside this promise. |
| Recover automatically | Local emulator times out Orders while Ledger succeeds, then delivers on retry. A minute sweep repairs missed queue messages. Production scheduling remains unverified. |
| Notify of exhausted retries | In-page alert, tab count and persistent destination group. Requires an open console. No email or background notification. |
| Inspect any event | Recent 1,000 delivery rows, ID/type search, status and receiver filters, payload and per-attempt results. API lookup by full ID for older events. Body preview for simulator. External HTTP status only. No original request headers or complete archive browsing. |
| Single and bulk recovery | API checks unresolved state at confirmation. Single and 99 remaining in SQLite, 100 in emulator, 400 in a queue stub using six additional scheduler calls. No arbitrary UI multi-select. |
| Fan-out isolation | Separate queues, independent job claims and independent sweeps. Two fixed destination slots. Shared D1 and platform limits remain common failure points. |
| Test without a server | Playground offers three fictional event types and 1, 10 or 100 samples. Two receivers each support healthy, failure and slow modes. |
| Original feature and research | Recovery preview grouped by destination. PRODUCT.md and docs/research.md explain selection, tradeoffs and competitors. Overlapping outages at one destination share a group. |
| 100 events in 10 seconds | tests/live.mjs verified 100 acknowledgements in 1.168 s after migration, 200 jobs split by target, 100 recovery claims, then all delivered. No hosted result. |
| Fail and restore, healthy alongside failing | Local service binding, real loopback HTTP over the test transport, file restart and stale lease tests. Optional external HTTPS still needs trusted verification. |
| Laptop and phone without instructions | Chrome viewport automation and Escape navigation. A real first-use observation on a phone and an unaided human trial are outstanding. |
| Design and craft 25% | Purposeful status colors, mobile cards, empty state, real counts and previews. Check long payloads, loading, keyboard and accessibility manually. No independent UX judgment claimed. |
| Product 25%, systems 20%, code 10% | One-page drafts and test suite. Candidate must review, personalize and own implementation. See ownership.md. |
| AI 20% | Only partial excerpts and AI notes exist. Complete project sessions from the first prompt, secrets and PII removed, plus actual personal prompt analysis required. No invented examples. Paxel is optional with documented reason. |
| Submission | README, product and architecture drafts present. Local Git history, no remote. Live URL, private-window verification, 14-day availability, 5-minute maximum video, honest hours and reply to original invitation are pending. |
| Rules and follow-up | AI-authored prototype using general infrastructure, synthetic data only. No repackaged gateway. Candidate retains ownership per brief. Individual work must be addressed honestly. Prepare for a 45-minute live walkthrough and change. |

## Security, reliability and cost boundaries

Server receives only bounded JSON and checks authorization. No UI destination URL, no forwarded bearer, no automatic redirect following. Use only explicitly trusted operator endpoints. A lost 202 followed by a repeated source POST can create a new event. Late receiver completion can duplicate effects. No guaranteed ordering. Production needs independent source authentication, authorization separation, quotas, abuse controls, retention policy, durable alert channels and accounting for unknown outcomes. The shared key grants both intake and administration.

At five-second polling a continuously visible tab makes 17,280 state requests per day. Six such tabs alone exceed the free 100,000 daily Worker requests. Version checks avoid repeatedly reading 1,000 unchanged rows but add D1 writes on state changes. With one message per job and three standard queue operations per successful delivery, 100 events to two healthy targets cost roughly 600 operations before retries and sweeps. A full five-attempt failure on one side plus one healthy attempt costs roughly 1,800 operations per 100 events. These are estimates, excluding duplicate wakeups, index amplification, platform-specific accounting and other traffic. The free tier is suitable only for a bounded demo pending actual measurements. See research.md for primary sources.

## Evidence boundaries

Automated tests run on the laptop. No credentials were exported or third-party workloads invoked. The separate local TLS test generated private one-day fixtures under ignored .private. Avast Web/Mail Shield substituted its untrusted issuer. Verification failed and remained enabled. The passing loopback test replaces the SIM binding with a real HTTP client against 127.0.0.1. It does not prove that production HTTPS succeeds.