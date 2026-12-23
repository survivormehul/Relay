# Relay • Product review draft

Riya needs to know which paid orders her app may have missed and restore them without disturbing working services. A 20-minute outage creates uncertainty across systems. A success response from an app is evidence of delivery only. The product cannot infer fulfillment or count unique customers without business identifiers.

## The recovery decision

Start at Overview. Each affected destination gets one open recovery group with an oldest event time, outstanding count and exhausted count. Inspect an event to see what arrived and what each receiver returned. Review the affected IDs before queuing recovery. Relay checks eligibility again when the operator confirms. This is the extra feature. It replaces manual selection across hundreds of rows and protects a healthy receiver from unnecessary replay.

A group combines outstanding failures at the destination. Separate outages can overlap. A timeout leaves the downstream outcome uncertain. A warning in the preview reminds the operator to check deduplication.

## Alternatives and scope

[Hookdeck](https://hookdeck.com/event-gateway) offers tracing and bulk replay. [Svix](https://docs.svix.com/retries) supports recovery by date and [Webhook.site](https://docs.webhook.site/) makes requests easy to inspect. Our hypothesis is that a tiny team benefits from a narrower default view organized around recovery, especially when the operator does not know when the outage began. This has not been validated with users.

No billing, organization administration, routing editor or decorative analytics. Two fixed destinations let reviewers reproduce isolation. Simulators and operator-configured endpoints keep arbitrary URLs out of the public UI.

## Craft and next iteration

Warm neutral surfaces, compact time and ID labels and restrained color keep failures prominent. Rows become cards on narrow screens. The first AI design used a generic health summary. The implementation added a concrete replay preview and a warning for ambiguous outcomes. the candidate should record his own design revisions after review.

Next, test whether an engineer can identify the affected destination and recover it unaided. Measure time to recovery, unresolved count and redundant sends to healthy apps. Add signed source adapters and external alerts before production use.