# the candidate's implementation workshop

This is an AI-authored prototype. No personal work is implied by these tasks. The brief encourages AI and requires individual ownership of the core. A checklist cannot establish that. Decide whether to keep the design, then personally implement substantive behavior, inspect the changes and explain your choices. If unsure what assistance the employer permits, clarify before submitting.

## Follow one event in 10 minutes

1. Start the local app from README. Choose a fictional payment and fail Orders. Send one. Copy its full event ID from the inspector.
2. Find the POST branch in worker.js. Identify the three inserts and the await before 202. Predict what remains if the process stops after commit but before notify. Read sweep and explain its maximum batch.
3. Trace processJob. Identify the atomic claim, lease expiry and fenced result. A receiver can commit before our response is saved. Use tests/receiver.test.js to show why a replay can duplicate a business operation. Explain which ID to deduplicate and why an upstream resend is different.
4. Restore Orders. Inspect each target's attempts. Find the UPDATE in /api/replay and point to the predicate protecting delivered or in-flight jobs. Explain why the preview alone is insufficient.
5. Run npm test. Read the failure injection in tests/failure.test.js and explain why both queues must be swept even when the first rejects.

## Personal task A • reliable source retries (60–90 min)

Implement an optional Idempotency-Key for POST /api/events. Decide how to scope keys for this single demo workspace, what counts as an equal payload, and how long a key lives. Protect uniqueness in the database. Coordinate the key, event and both jobs so a losing concurrent request cannot create work. Existing requests without keys must keep their current behavior.

Write tests before implementation. Two simultaneous matching submissions must produce one ID and two jobs. A conflicting body must receive 409 without new work. A failed transaction must leave the key reusable. Simulate loss of the original 202 and reissue it. Document the policy and distinguish source deduplication from delivery deduplication. Include the new migration in the local adapter as well as Wrangler.

## Personal task B • receiver-aware scheduling (40–60 min)

Own the 429 policy in processJob. Decide how numeric and date Retry-After values interact with the current backoff, clock skew, jitter, malformed values and provider limits. Keep the due timestamp and queue delay consistent. Test time deterministically. Confirm Ledger remains independent. Surface next attempt time in the operator view and update the diagram.

## Evidence

These are proposed changes, currently unimplemented. Keep your own actual diffs, test output, prompt history and decision notes. Commit each milestone as yourself only after doing it. Repository-local author is Codex (AI assistance). Check git config --local user.name and user.email. Use your verified identity for personal commits with git -c user.name="YOUR NAME" -c user.email="YOUR VERIFIED EMAIL" commit ... . Preserve previous authors. Do not rewrite the AI history. Review every public artifact before sharing.