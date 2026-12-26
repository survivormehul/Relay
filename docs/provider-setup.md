# Signed test webhooks

Relay accepts a bounded set of Stripe test snapshot events and classic Shopify development-store order webhooks. A signed delivery creates one event and two simulator jobs through the same database transaction as the Playground. A repeat returns the existing Relay ID without creating more jobs.

## Isolation and privacy

Use a dedicated test checkout and database. Keep the public reviewer deployment on its existing configuration. Native endpoints are disabled by default. Set `RELAY_PROVIDER_TEST_MODE=1` and configure the relevant secret only in a test workspace. Each local provider-mode run uses a fresh `.private/provider-test-<UUID>.sqlite` database. Native ingress is disabled if either destination is configured with an external URL. Keep the reviewer key, app secrets and endpoint secrets in local environment variables or a future test deployment's secret store.

Both native endpoints verify the signature over bounded raw request bytes before parsing JSON. Relay saves only a normalized event envelope and the provider's event or delivery identity. The underlying payment or order payload, customer fields, headers and signing secrets stay out of event history and delivery jobs. The Sources view indicates configuration. A received event in history provides delivery evidence.

Set local variables in PowerShell 7 before starting the server. `Read-Host -MaskInput` hides the secret during entry. Enter only secrets for test endpoints or a development app.

```powershell
$env:RELAY_PROVIDER_TEST_MODE = '1'
# Optional for Stripe. Use the secret from the active CLI listener or test destination.
$env:STRIPE_WEBHOOK_SECRET = Read-Host 'Stripe test webhook signing secret' -MaskInput
# Optional for Shopify. Use the app client secret and the exact development-store domain.
$env:SHOPIFY_DEV_SHOP_DOMAIN = 'your-dev-store.myshopify.com'
$env:SHOPIFY_WEBHOOK_SECRET = Read-Host 'Shopify development app client secret' -MaskInput
npm.cmd run local
```

Close the shell or remove those variables when finished. Clear test history by starting from a fresh isolated workspace when needed. Keep the local server bound to loopback.

## Stripe

Use a Stripe account with sandbox access. Stripe requires an invitation for new India accounts. An available sandbox works without live charges. [Stripe India availability](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india?locale=en-GB)

1. Sign in to the Stripe CLI on your own machine with the intended test account. Run a snapshot listener.
2. Copy the listener's signing secret into the hidden prompt in the Relay shell and start Relay.
3. Trigger `payment_intent.succeeded` from the CLI or complete a payment using sandbox test data. Verify the `stripe_test` provenance and the two attempts in Relay. Record whether the delivery was CLI-forwarded or sent to a future HTTPS destination.

```powershell
stripe listen --all-snapshot --events payment_intent.succeeded --forward-to http://127.0.0.1:8788/api/webhooks/stripe
stripe trigger payment_intent.succeeded
```

The CLI listener and a Dashboard endpoint have different signing secrets. Relay accepts the `payment_intent.succeeded` and `payment_intent.payment_failed` Stripe Event snapshots with `livemode: false`. It uses the event ID for deduplication. [Stripe webhooks](https://docs.stripe.com/webhooks) · [Stripe Event object](https://docs.stripe.com/api/events/object)

## Shopify

1. Use an app installed on a Shopify **dev store** you control. Configure the minimum order scope required for `orders/create`. Shopify may require configuration for protected customer data in the Dev Dashboard. [HTTPS subscription setup](https://shopify.dev/docs/apps/build/webhooks/get-started?deliveryMethod=https) · [Dev stores](https://shopify.dev/docs/apps/build/stores/development-stores)
2. After separate approval for an isolated HTTPS test endpoint, add an HTTPS subscription for `orders/create` at `/api/webhooks/shopify`. Shopify can't deliver directly to loopback. Set the allowlisted store domain and the app's client secret in that test environment.
3. Place a **test order** using the dev store's test gateway or payment test mode, with fictional checkout data. Verify the `shopify_dev` source and attempts in Relay. Relay requires `test: true` in the signed order payload. A sample payload with `test: false` is rejected. [Placing a test order](https://help.shopify.com/en/manual/checkout-settings/test-orders)

Relay uses the classic webhook's `X-Shopify-Webhook-Id` for per-delivery deduplication. Shopify shares `X-Shopify-Event-Id` across deliveries from the same action. The shop allowlist and topic check supplement the HMAC over the raw body. Classic Shopify signatures authenticate the body. The topic, shop and delivery ID headers are separate checks. [Shopify webhook headers](https://shopify.dev/docs/api/webhooks/latest) · [Verify webhook deliveries](https://shopify.dev/docs/apps/build/webhooks/verify-deliveries)

## Verification

A signed fixture exercises Relay's validation and recovery path. A real provider account, configured test endpoint and recorded delivered event are needed to demonstrate provider delivery.