# Signed test webhooks

Relay accepts a bounded set of Stripe test snapshot events and classic Shopify development-store order webhooks. Each accepted event and its two simulator jobs commit in one transaction before Relay acknowledges it. A repeat returns the original Relay ID.

## Isolation and privacy

Use an isolated test workspace with its own database, queues, simulator and dashboard key. Provider routes require `RELAY_PROVIDER_TEST_MODE=1` and their own credentials. Shopify also requires the exact development-store domain. Configuring either external destination disables native intake. The public reviewer deployment uses synthetic data and is separate from provider verification.

The native endpoints verify signatures over at most 256 KiB of raw request bytes before parsing JSON. Relay stores and delivers a minimal envelope with the event type, provider and provider event or delivery ID. Relay discards raw bodies, customer fields and signatures. A local provider-mode run starts a fresh SQLite database. Supply runtime secrets through a local environment or the isolated host's secret store.

## Stripe sandbox

Relay accepts Stripe test-mode Event snapshots for `payment_intent.succeeded` and `payment_intent.payment_failed`. Use the endpoint signing secret for the Stripe CLI listener or a dedicated test destination. Set `STRIPE_WEBHOOK_SECRET` privately, enable provider test mode, then start Relay with `npm run local` or `npm.cmd run local` on Windows.

```text
stripe listen --all-snapshot --events payment_intent.succeeded --forward-to http://127.0.0.1:8788/api/webhooks/stripe
stripe trigger payment_intent.succeeded
```

The CLI listener and Dashboard webhook destination each use their own signing secret. Stripe verification to date uses locally signed fixtures. Authentic Stripe sandbox delivery is pending. [Stripe webhooks](https://docs.stripe.com/webhooks) · [Stripe Event object](https://docs.stripe.com/api/events/object)

## Shopify development store

1. Set `SHOPIFY_DEV_SHOP_DOMAIN` to the exact canonical `.myshopify.com` domain. Put the store's signing secret in the isolated Worker's `SHOPIFY_WEBHOOK_SECRET` binding.
2. In the development store's admin, open **Settings → Notifications → Webhooks**. Create a JSON **Order creation** subscription on a supported stable API version with the isolated HTTPS callback `/api/webhooks/shopify`. The built-in admin subscription worked without installing a separate app.
3. Place one fictional checkout with Shopify's no-charge Test Payment Gateway. Relay accepts it only if the signed order includes `test: true`. Check the source, both receiver attempts and the minimal event detail in Relay. [Shopify admin webhooks](https://help.shopify.com/en/manual/fulfillment/setup/notifications/webhooks) · [Development stores](https://shopify.dev/docs/apps/build/stores/development-stores)

Relay deduplicates by Shopify's `X-Shopify-Webhook-Id`, which identifies a delivery. Shopify's classic HMAC covers the raw body. Relay checks shop, topic and delivery-ID headers separately. The Sources page reports configuration. Event history records accepted deliveries. [Webhook headers](https://shopify.dev/docs/api/webhooks/latest) · [Delivery verification](https://shopify.dev/docs/apps/build/webhooks/verify-deliveries)

## Recovery boundary

Relay retries or replays jobs for events it already accepted. Relay cannot retrieve events that never reached it. See the [verification record](provider-test-results.md).
