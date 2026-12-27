# Relay • Architecture

```text
POST /api/events → validate key and JSON → atomic D1 batch → 202
                                           ├─ event
                                           ├─ orders job → orders queue → receiver
                                           └─ ledger job → ledger queue → receiver
Minute sweep → due jobs and expired leases ────────────┘
Each attempt → D1 history + conditional job update → dashboard
```

The Worker accepts a type and JSON body up to 16 KiB. D1 stores events(id, created, body, provider, provider_event_id), targets(name, mode), jobs(unique event + target, state, due, lease, tries), and attempts(lease, job, started, elapsed, code, reply). A failed batch leaves no acknowledged partial event. Migration 0003 accepts an optional paired provider and provider event ID. A composite unique index prevents concurrent duplicate intake; a matching request returns the original Relay ID with HTTP 200 instead of creating jobs. The original event and destination jobs still commit as one batch before queue notification. Events without both identity fields are rejected unless both are absent (legacy requests without IDs can create a second event). A conflicting body using the same pair is treated as a duplicate. On `/api/events`, identity is caller-supplied. The native provider routes reserve their own source names and verify bounded raw request bytes before parsing. They persist only the event type and provider identity, then reuse the same atomic ingest path. Native intake is test-only and runs with simulator destinations.

## Recovery invariants

Jobs form a transactional outbox. Queue messages carry IDs. A lost wakeup is repaired by the minute sweep, up to 50 per target per run. A worker atomically claims a due job for 30 seconds. Duplicate notifications cannot claim an active lease. The attempt begins before HTTP dispatch. A result can only advance a job if the lease still matches.

A crash before recording the result can leave an incomplete attempt. A replacement worker may send again. Receivers should atomically record X-Relay-Event with their business change and return success for an already processed ID. Use a business key as well for duplicate source submissions. There is no ordering guarantee.

Each target has a separate queue, one job per batch and a concurrency cap of four. A two-second deadline bounds waiting for response headers. A timed-out request might still complete. Transport failures, 429 and 5xx retry after 5, 15, 45 and 120 seconds. Other non-2xx responses and exhausted jobs require intervention. Replay resets the retry counter for eligible jobs and preserves attempts. The first 100 per destination receive immediate wakeups. The sweep drains the remainder.

## Source-side recovery

The scheduled sweep reads D1 jobs already committed by Relay. Replaying a failed job repeats delivery of its stored event. Events that never reached Relay are outside the sweep and replay path.

## At 100× traffic

Measure queue age, D1 writes and scan cost first. The free daily budgets and polling scans will likely bind before raw payload storage. Replace full polling with cursors and cached aggregates, move bodies to object storage, partition hot workspaces and add backpressure, jitter and Retry-After handling. Dedicated queues per destination should evolve into fair, bounded partitions. No production capacity claim is based on local measurements.
## Dashboard reads

Migration 0002 adds a revision counter updated by event inserts, job state updates and mode changes. Visible tabs poll every five seconds and on return to the page. Unchanged revisions require a single row check. A changed revision loads the limited dashboard snapshot. This trades extra database writes for lower idle read volume. Failed jobs appear in a persistent live alert and the page title.
