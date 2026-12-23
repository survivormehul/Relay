# Release gates and authentication handoff

No remote command below has been executed. Keep local tests on loopback. Cloudflare resources, repository creation, public links, AI data sharing and submission are separate decisions. Stop before any unexpected cost, terms, duplicate resource name or account mismatch.

## Local preflight

From [local project directory] use Node 22.20, installed Chrome and npm. On a clean checkout run npm.cmd ci, npm.cmd test, npm.cmd run db and npm.cmd run build. Add an ignored .dev.vars with RELAY_KEY="local" for the emulator only. Use npm.cmd run dev -- --port 8792. In another terminal run node tests/live.mjs, node tests/ui.mjs, node tests/recovery.mjs and node tests/endurance.mjs sequentially. Give the last test four minutes. Each creates synthetic records and changes receiver modes. Do not run them against a shared demo.

## Cloudflare • only after the candidate approves hosting

the candidate signs in through the vendor browser prompt. Never paste credentials or callback URLs into chat. No existing login was detected at the last check. Confirm intended account and free tier. Check the dashboard for existing resources with these names before creating anything. Use a dedicated project. If any name is taken, stop and choose project-specific names consistently.

```powershell
Set-Location [local project directory]
$wr = '.\node_modules\.bin\wrangler.cmd'
& $wr login
& $wr whoami
& $wr d1 list
& $wr queues list
```

After approval to provision and deploy, run each step separately and check the result. Keep a local, ignored copy of the actual deployment config as wrangler.demo.json. Place it next to wrangler.json so paths resolve. Copy wrangler.json and replace only the all-zero database_id with the new database's ID. Keep the committed template unchanged.

```powershell
& $wr d1 create relay
& $wr queues create relay-orders
& $wr queues create relay-ledger
& $wr d1 migrations apply relay --remote -c wrangler.demo.json
& $wr deploy --dry-run -c sim.json
& $wr deploy --dry-run -c wrangler.demo.json
& $wr deploy -c sim.json
& $wr deploy -c wrangler.demo.json
& $wr secret put RELAY_KEY -c wrangler.demo.json
```

Enter a new high-entropy demo key at the secret prompt. Keep ORDERS_URL and LEDGER_URL absent. Do not upload .dev.vars. Confirm simulator has no public route. With no secret the API must return 401. After configuration verify anonymous denial and successful reviewer access. If using a shared account, verify limits and add appropriate throttling before wide exposure. Restrict the key to intended reviewers. The hosted app has one shared workspace.

Confirm both queues consume, cron is active after propagation, and D1 quotas and CPU have headroom. In a private window rerun the demo with fictional data. Use the playground 100 option and reconcile acknowledged IDs against storage and attempt counts. Check actual mobile hardware. Save timestamps and link evidence. If deployment fails, stop sharing, roll back to a known compatible version and preserve D1. For a first deployment with no known good version, disable the route until verified. Record the actual submission date and keep the service accessible through at least 14 full days afterward. No uptime monitor is configured.

## GitHub and final submission

Verify the signed-in GitHub account and destination owner in the UI. The name survivormehul is unverified. Agree on visibility and reviewer access first. Review git log --all --stat, git ls-files and git status --ignored. Inspect every historical revision for personal data and secrets, including AI excerpts. The existing source archive excludes history. Use the real repository for submission. A push also shares any tracked sessions, so obtain explicit authorization for that content before pushing.

Prepare full sanitized session exports and candidate notes. If Paxel is declined, explain it in ai/PROMPTS.md. Otherwise review its policy and obtain separate consent before any session processing. No upload script is required for local development. Include a project-only report if used. Record a <=5 minute demo after personal implementation. Check all URLs in a private browser. Reply to the original message only with approval, including live URL, demo access, repo, video and truthful approximate hours.