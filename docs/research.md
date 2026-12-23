# Evidence and decisions

- [Hookdeck](https://hookdeck.com/event-gateway) documents retries, tracing and replay. Bulk replay alone is not a differentiator.
- [Svix Ingest](https://www.svix.com/ingest/) handles incoming events. [Retry docs](https://docs.svix.com/retries) distinguish failed from missing messages. Scope recovery to unresolved jobs.
- [Webhook.site](https://docs.webhook.site/) supports inspection and forwarding. Make testing possible without an external server.
- [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/) commits all statements together. Keep job state there because [free Queues](https://developers.cloudflare.com/queues/platform/pricing/) retain messages for 24 hours and include 10,000 operations per day.
- [Workers](https://developers.cloudflare.com/workers/platform/limits/) free limits include 100,000 requests per day, 10 ms CPU per HTTP request and 50 subrequests. [D1](https://developers.cloudflare.com/d1/platform/pricing/) includes 5 million reads and 100,000 row writes daily. Indexed writes also cost capacity. [Cron](https://developers.cloudflare.com/workers/configuration/cron-triggers/) changes can take 15 minutes to propagate. Verify CPU, quotas and scheduling on the real account.
- [Paxel](https://paxel.ycombinator.com/data-handling) processes excerpts externally. No upload was made.

## Implementation decisions by Codex for review

Use plain JavaScript modules, CSS, browser APIs and direct Workers handlers. This removes the proposed React, Hono and TypeScript toolchain at the cost of compile-time checks. Node SQLite provides a second local path for fault injection. During the first package installation npm could not verify the TLS chain. Using Node's system CA support resolved it with verification still enabled. A code review caught that a failed first queue could skip the next sweep. Both now run independently with a regression test.