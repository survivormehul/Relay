# AI collaboration and submission disclosure

<!-- reviewed-public-disclosure-v2 -->

The prototype, test harnesses and initial 15 public commits were AI-authored. The candidate personally implemented provider-scoped event deduplication with step-by-step AI guidance and review, [public commit 684c70aa](https://github.com/survivormehul/Relay/commit/684c70aa7d26e19912f8672fa9d1d53b353e2e2d). That contribution is not independent authorship of the entire system. The candidate reviewed this factual disclosure and authorized publication of the sanitized Relay-only evidence.

## Real effort and decisions
- Candidate-reported hands-on time: approximately 6–7 hours as of December 25, before the final demo and submission. This is a self-reported estimate, excluding unattended AI work.
- The candidate asked for a structured plan before implementation, prioritized the rubric and discussed integrating Relay with Recon.ai; the AI recommended keeping projects separate, and the submission proceeded independently.
- The candidate sought independent feedback and relayed concerns about stale deployment info and lack of candidate contribution/AI evidence. The AI corrected reviewer-facing docs. The candidate then personally edited the ingest path, migration, local setup and tests with guided instructions.
- The candidate proposed transaction-ID deduplication. AI challenged it with the payment/refund counterexample and recommended the provider + webhook event identity. The candidate did not independently choose that solution before receiving guidance. Candidate then implemented with guidance: composite unique index, paired optional fields, atomic batch, duplicate lookup, unchanged notification semantics, local migration, regression test.
- Candidate ran the complete local test suite: 6/6 passed, zero failed, 100 HTTP acknowledgements in 350 ms. AI review separately tested duplicate, cross-provider IDs, legacy, invalid identity, rollback and missed queue notification.
- The user approved publication and deployment. Hosted validation: concurrent requests returned 202 and 200 in 246 ms, same event ID; one stored event and two deliveries. Legacy requests yielded distinct IDs, six jobs succeeded once per destination, and the existing synthetic events were retained. Demo: https://relay-review-988fcf.pages.dev/

## Paxel
The candidate selected the opt-out option on December 25. The assistant recommended it because the optional external transcript analysis would introduce another data recipient, and the brief allows opt-out without penalty. No Paxel report was generated.


## Prompts, corrections and outcomes

- Initial prompt: "decide whatever needs to be built ,handle all the documentation and research and analysis and give me a structured plan first of all .If you have any doubt ask me". The AI proposed a focused durable delivery and recovery product. The candidate subsequently directed the work toward the actual rubric and requested GPT-6.1 Terra on Extra High for implementation support. See [planning](sessions/main-planning-and-scope.md).
- Candidate and external review: the candidate brought independent feedback challenging the stale README, attribution, and weak AI evidence. This was not simply a request to rewrite the history; the AI corrected the README, preserved original attribution, and guided the candidate through a concrete ingestion change. See [review](sessions/main-release-and-review.md) and [release supplement](sessions/dedicated-release-supplement.md).
- Correction to the first implementation instruction: the assistant initially directed creation of migration 0002 despite the existing 0002 migration. The candidate renamed the file to 0003 after review, preserving the migration order. The exchange and other guided corrections are in [guided implementation](sessions/main-guided-implementation.md).
- Technical design challenge: the candidate suggested transaction-ID deduplication. The AI challenged this using payment/refund events and guided the candidate to provider-scoped event identity and a database uniqueness constraint. This is a real review cycle, not a claim that the candidate independently devised the final solution.
- AI self-correction during prototype audit: sequential recovery could skip a destination when the other queue failed. The AI corrected it, then verified independent recovery. The AI also improved ambiguous recovery-preview outcomes with browser regressions. Evidence: [failure tests](../tests/failure.test.js), [recovery UI tests](../tests/recovery-ux.mjs), and [development record](sessions/dedicated-development.md).

There is no documented example of the candidate explicitly rejecting a technical AI recommendation; the actual candidate challenge and the external review are reported above without inventing another example or first-person reflection.

## Tools and rules

Codex authored the scaffold, tests and draft documentation; GPT-6.1 Terra on Extra High was selected for supporting implementation and review tasks. The initial and delegated model inventory is incomplete. The workflow used Git, Node tests/SQLite, Wrangler local emulation, Cloudflare Workers/D1/Queues/Pages and Chrome browser checks. Changes were verified against actual tests, synthetic hosted checks and the public commit history. The candidate was asked to personally implement and understand the guided change; AI-generated work retained its attribution.

## Session record scope

See the [session index](sessions/README.md) for the published timestamped excerpts and limitations. They are sanitized visible conversations, not full native raw logs; unavailable raw exports are not invented. See [verification](../docs/test-results.md) for measured local and hosted results.
