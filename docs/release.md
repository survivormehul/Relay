# Relay release and submission

Assignment (link redacted) · [Audit](audit.md) · [Local evidence](test-results.md) · [Core implementation](ownership.md)

## the candidate's checklist

- Confirm the actual receipt date. The brief gives five days from receipt. [personal target omitted] is the planning target.
- Personally implement and test durable ingest. Commit the work under your verified identity. Review the contribution and disclosures before it goes out. If you are unsure whether the AI scaffold is permitted, ask the organizer.
- Sign in to Cloudflare in your browser. Confirm the intended account and free tier, then authorize provisioning and deployment.
- Confirm the GitHub owner, repository visibility and reviewer access. The likely owner is `survivormehul` and still needs verification. Approve the push with its full history and the reviewed files.
- Supply authentic answers in `ai/PROMPTS.md`, the exact project session exports and your actual effort. Decide whether to opt out of Paxel. If you opt in, review its policy and approve transmission.
- Try the hosted flow on a phone. Record the demo in five minutes or less and approve the final reply. Keep Relay available for 14 days after the actual submission date.

## Prepare locally

Run the README quick start and the tests from a clean checkout. Inspect Git history and ignored files, including any reviewed AI disclosures. Preserve meaningful commits with original authors. An initial push can carry the complete history. Grant access to the actual reviewer identities if the repo is private.

## Cloudflare commands

Run from the Relay project folder. Sign in through the browser prompt. Verify the account and look up any existing resources first. If names collide, choose project-specific names consistently across Wrangler configs. The commands creating or modifying remote resources require the candidate's release authorization.

```powershell
$wr = '.\node_modules\.bin\wrangler.cmd'
& $wr login
& $wr whoami
& $wr d1 list
& $wr queues list
```

Use a dedicated database and pair of queues. For fresh resources with the names below, copy `wrangler.json` to the ignored `wrangler.demo.json` and replace the database placeholder with the ID returned by D1. Deploy the simulator as an internal Worker.

```powershell
& $wr d1 create relay
& $wr queues create relay-orders
& $wr queues create relay-ledger
if (-not (Test-Path -LiteralPath wrangler.demo.json)) { Copy-Item wrangler.json wrangler.demo.json }
# Insert the real D1 database_id into wrangler.demo.json.
& $wr d1 migrations apply relay --remote -c wrangler.demo.json
& $wr deploy --dry-run -c sim.json
& $wr deploy --dry-run -c wrangler.demo.json
& $wr deploy -c sim.json
& $wr deploy -c wrangler.demo.json
& $wr secret put RELAY_KEY -c wrangler.demo.json
```

Use a new high-entropy demo key. Share it privately with reviewers, separately from repo files. Confirm the simulator has no public route, the demo API returns 401 without the key, and the key works in a fresh browser. Leave `ORDERS_URL` and `LEDGER_URL` unset for the public demo. Track request, D1 and queue usage. If verification fails, restore a compatible last-known-good version or disable the first deployment's route until corrected. Preserve D1.

## Hosted verification before sending links

Record date, commit, deployment version, timings and only fictional event identifiers. Keep logs and screenshots without secrets. Use dedicated staging resources for fault injection and external receivers.

1. **Main entry point.** In a private browser, use the actual GitHub and live links. Verify access as a reviewer, not just the owner. Check touch navigation, long payloads, keyboard focus and recovery on a laptop and on a real phone.
2. **Burst and isolation.** Send 100 uniquely identified fictional events inside 10 seconds. Reconcile all accepted IDs with stored events and both delivery jobs. Leave Ledger healthy and make Orders fail. Inspect both attempts on a sampled event. Restore Orders, verify auto recovery and the manual recovery path on separate samples, and confirm Ledger's successful attempt was never repeated.
3. **Lost initial queue notification.** On staging only, use the candidate's verified fault-injection method to disable both fast notifications while leaving the scheduled sweep enabled. Send one event, confirm the 202 and two committed due jobs, and confirm there was no immediate queue send. After the minute trigger, reconcile both attempts. If only a database seed is available, seed an event and two due jobs without sending queue messages and record the outcome as a hosted sweep check only. Full hosted ingest fault injection remains open until exercised.
4. **External HTTPS.** Point a staging destination at an authorized HTTPS receiver you control, leave the other healthy, and send only synthetic data. Verify from the receiver log the POST body, stable X-Relay-Event header, absence of the Relay bearer, and status for at least one failure and one success. Reconcile attempt times and statuses in Relay. Keep certificate validation enabled. Return staging to its intended configuration afterward.
5. **Operations.** Verify cron after propagation and check quota headroom. Determine who will check availability through day 14. Record the actual uptime end date in the handoff.

## Submission packet

Use the [demo script](demo-script.md). Check the live URL, demo access, GitHub repo with complete history, video, README, PRODUCT.md, ARCHITECTURE.md, and sanitized `/ai` folder. Include the Paxel report only if used, or state the opt-out in `PROMPTS.md`. Reply to the original invitation with the links and truthful hours after approval.

### Reply draft

```text
Hi,

Here is my submission for Take-home: the missing events.

Live demo: [verified URL]
Demo access: [reviewer access instructions]
GitHub: [repository with reviewer access]
Walkthrough: [video link]
Approximate time spent: [actual hours]

The repository includes setup, product and architecture notes, and my AI workflow disclosure.

Thanks,
the candidate
```
