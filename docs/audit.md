# Relay assignment audit

The brief allows five days from receipt and suggests 10–12 hours of active effort. Confirm the actual date and report truthful hours. Our planning target is [personal target omitted]. Original brief (link redacted)

## Product requirements

| Requirement | Local evidence | Remaining gap |
| --- | --- | --- |
| Keep accepting during receiver downtime | The prototype writes the event and both jobs together before 202. Tests inject a failed job write and reopen file-backed storage after dropped queue sends. | the candidate's durable ingest implementation and hosted fault injection. |
| Recover automatically | The timeout run shows Ledger completing while Orders times out and later succeeds on retry. The sweep rediscovers due jobs. | Run hosted cron and an external receiver failure and recovery. |
| Tell Riya when intervention is needed | Exhausted retries trigger an in-page alert, title count and recovery group. Verified after 187 seconds in the emulator. | The alert requires an open console. |
| Inspect payload, destinations and attempts | Event inspector shows incoming JSON and attempts. Search recent jobs by ID/type or filter by status/destination. Use the full ID API for older events. Large payload rendering and 360px scrolling were tested. | No original request headers or full historical UI. External receivers show status with limited response detail. |
| Recover one or hundreds | Single replay and 100 simulated failures passed. Backend test drains 400 jobs through repeated sweeps. The UI explains the 400-item preview limit and rechecks eligibility. | The largest UI preview case was simulated, and the UI handles one destination at a time. |
| Send to multiple independent apps | Local 100-event test delivers 200 jobs and verifies exactly one successful Ledger attempt for each event. Separate queues, claims and sweeps isolate the destinations. | Two configured slots. Shared D1 and platform quotas remain common dependencies. |
| Test without setup | Authenticated Playground can send 1, 10 or 100 fictional events and switch receivers among healthy, failing and slow. | Review the actual hosted login and first-use experience. |
| Add one considered capability | Destination recovery groups give a count, an oldest affected event and a preview for recovery. PRODUCT.md and research compare existing products and explain the choice. | Groups can include several overlapping outages to the same destination. No user study completed. |

## Rubric evidence

| Scoring area | Evidence | To finish |
| --- | --- | --- |
| Product thinking · 25% | Focus on figuring out which app failed and recovering only its deliveries. The preview shows how many deliveries were queued and how many no longer qualified. Real attempt history shows whether the unaffected app needed action. | Personalize the product rationale and explain the chosen tradeoffs in the demo. |
| Design and craft · 25% | Restrained status colors, bounded lists, useful empty states, mobile cards and keyboard focus. The preview explains competing automatic retries and distinguishes an uncertain response. Browser checks at 390px and 1320px, including Escape and dialog replacement. | Unaided laptop and actual phone test. No screen reader or external usability review completed. |
| System design · 20% | Atomic intake in the prototype, expiring claim, fenced completion, isolated queues, independent sweep and replay eligibility checks. Failure and duplicate-delivery behavior exercised locally. | Personal core change, production quotas and hosted evidence. |
| AI skills · 20% | Genuine prompt excerpts, exact assistant-authored commit history, an actual sweep correction, and partial private session capture. | Full sanitized exports from the first prompt, candidate reflections, and Paxel report or documented opt-out. |
| Code quality · 10% | Five passing Node tests, repeatable fresh D1 Wrangler run and browser verification for the recovery path. | Review candidate diff, rerun checks and confirm clean deployment. |

## Scope and operational limits

The shared reviewer key grants intake and administration. The demo uses fictional data, bounded JSON and fixed simulator destinations. Only use operator-approved external HTTPS endpoints. Relay never forwards its bearer or follows receiver redirects. It can deliver an event more than once after an ambiguous result, and there is no ordering or source deduplication guarantee.

A visible tab polling every five seconds can make 17,280 requests per day. Six such tabs would exceed the free daily Worker limit on their own. Version checks reduce idle reads at the cost of state-change writes. At about three queue operations per successful job, a 100-event, two-destination run uses roughly 600 operations before retries or sweeps. This estimate excludes duplicate wakeups, indexes and other traffic. Measure actual usage before sending reviewer links. [Research and platform sources](research.md)

## Submission

README, product and architecture drafts, and real local commit history are present. Reviewer-accessible GitHub repo, live URL, 14-day availability, five-minute demo, actual hours, and the final reply remain pending. Keep the local and hosted results distinct. External HTTPS on the laptop remained unverified after the security software replaced a temporary test certificate, and certificate checks stayed enabled. [Local test evidence](test-results.md) · [Release checklist](release.md)