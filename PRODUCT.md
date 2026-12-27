# Relay product decisions

Riya needs to know which paid orders her app may have missed and restore them without disturbing working services. A 20-minute outage creates uncertainty across systems. A success response from an app is evidence of delivery only. Fulfillment and unique customer counts require business identifiers outside the current scope.

## The recovery decision

Start at Overview. Each affected destination gets one open recovery group with an oldest event time, outstanding count and exhausted count. Inspect an event to see what arrived and what each receiver returned. Review the affected IDs before queuing recovery. Relay checks eligibility again when the operator confirms. This is the extra feature. It replaces manual selection across hundreds of rows and protects a healthy receiver from unnecessary replay.

A group combines outstanding failures at the destination. Separate outages can overlap. A timeout leaves the downstream outcome uncertain. A warning in the preview reminds the operator to check deduplication.

## Alternatives and scope

[Hookdeck](https://hookdeck.com/event-gateway) offers tracing and bulk replay. [Svix](https://docs.svix.com/retries) supports recovery by date and [Webhook.site](https://docs.webhook.site/) makes requests easy to inspect. Our hypothesis is that a tiny team benefits from a narrower default view organized around recovery, especially when the operator does not know when the outage began. This has not been validated with users.

No billing, organization administration, routing editor or decorative analytics. Two fixed destinations let reviewers reproduce isolation. Simulators and operator-configured endpoints keep arbitrary URLs out of the public UI.

## Craft and next iteration

Warm neutral surfaces, compact time and ID labels and restrained color keep failures prominent. Rows become cards on narrow screens. The recovery preview shows up to 400 IDs, describes the effect of automatic retries and makes an uncertain result visible. The returned count distinguishes queued deliveries from work that finished during review. A delayed response leaves any newly opened dialog intact, and an uncertain result stays visible so an operator can check history before retrying.

Next, test whether an engineer can identify the affected destination and recover it unaided. Measure time to recovery, unresolved count and redundant sends to healthy apps. Verify authentic Stripe sandbox delivery and test recovery with operators before using the signed adapters beyond the isolated sandbox. External alerts and reconciliation for events that never reached Relay remain future work.