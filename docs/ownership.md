# the candidate's durable ingest implementation

The existing Relay history records an AI-authored prototype. Keep those commits and their attribution. The brief encourages heavy AI use and asks you to build the core yourself. If you are uncertain about submitting work built on this scaffold, clarify with the organizer.

## Follow one event

Run `npm.cmd run local`, open http://127.0.0.1:8788 and enter the local demo key `local`. In Playground, make Orders fail and leave Ledger healthy. Send one fictional payment and copy its ID from the inspector. Trace the POST handler in [worker.js](../worker.js), the event and jobs in [0001.sql](../migrations/0001.sql), then `processJob` and `sweep`. Predict what would happen if Relay stopped after saving the two jobs but before sending either queue notification.

## Independently implement the intake path

Own the implementation of `POST /api/events` that validates a JSON event, records it, and creates a delivery for each destination. Use the prototype and [architecture notes](../ARCHITECTURE.md) as references. Choose and defend your transaction boundary, returned ID, failure response, and how recovery finds due jobs. Preserve the playground's API contract and demonstrate the same behavior through the normal endpoint. Review how an upstream resend differs from a duplicate downstream attempt.

| Case | Acceptance |
| --- | --- |
| Valid event | HTTP 202 comes after durable storage. Exactly one event and two destination jobs share the same event ID. |
| Invalid or unauthenticated input | A clear 4xx response and no persisted event or jobs. |
| Failed job write | An injected failure returns a non-success response and leaves neither a partial event nor an orphan job. |
| Lost queue notification | After acceptance, suppress both initial notifications. Reopen or inspect persisted state, run the recovery sweep and observe both deliveries. |
| Concurrent requests | Submit 100 sample events within 10 seconds. Reconcile every returned ID to an event and its two independent jobs. |
| Destination failure | Orders fails while Ledger succeeds. After Orders recovers, reprocess only its outstanding work and verify Ledger's history. |

Capture actual outputs. Commit your implementation and tests in meaningful increments under your verified identity. Check `git config --local user.name` and `git config --local user.email` first. The current repository default is AI attribution. Set per-command identity if needed using `git -c user.name="YOUR NAME" -c user.email="YOUR VERIFIED EMAIL" commit`. Preserve the prior authors and timestamps.

I will review your diff and run those tests against your commit. In the walkthrough, be ready to explain a dead queue, a failure after the receiving app processed the request, and how you would change the retry policy live. Source deduplication and Retry-After support are optional follow-ups if time allows.