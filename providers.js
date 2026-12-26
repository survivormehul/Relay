const MAX_BYTES = 256 * 1024;
const utf8 = new TextEncoder();

export function providerStatus(e) {
  const active =
    e.RELAY_PROVIDER_TEST_MODE === "1" &&
    !e.ORDERS_URL &&
    !e.LEDGER_URL &&
    !e.RELAY_PROVIDER_DESTINATIONS_CONFIGURED;
  const domain = e.SHOPIFY_DEV_SHOP_DOMAIN || "";
  return {
    stripe: { enabled: Boolean(active && e.STRIPE_WEBHOOK_SECRET) },
    shopify: {
      enabled: Boolean(
        active &&
        e.SHOPIFY_WEBHOOK_SECRET &&
        /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.myshopify\.com$/.test(domain),
      ),
    },
  };
}

async function verifyHmac(secret, message, signature) {
  const key = await crypto.subtle.importKey(
    "raw",
    utf8.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify("HMAC", key, signature, message);
}

function hexBytes(value) {
  if (!/^[a-fA-F0-9]{64}$/.test(value)) return null;
  return Uint8Array.from(value.match(/../g), (part) => parseInt(part, 16));
}

function base64Bytes(value) {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(value)) return null;
  try {
    const decoded = atob(value);
    return decoded.length === 32
      ? Uint8Array.from(decoded, (c) => c.charCodeAt(0))
      : null;
  } catch {
    return null;
  }
}

export async function verifyProvider(req, e, provider) {
  if (!providerStatus(e)[provider].enabled) return { status: 401 };
  if (+req.headers.get("content-length") > MAX_BYTES) return { status: 413 };
  if (!req.body) return { status: 401 };
  const reader = req.body.getReader();
  const buffer = new Uint8Array(MAX_BYTES);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.byteLength > MAX_BYTES) {
      await reader.cancel();
      return { status: 413 };
    }
    buffer.set(value, length);
    length += value.byteLength;
  }
  const raw = buffer.subarray(0, length);
  if (provider === "stripe") {
    const header = req.headers.get("stripe-signature") || "";
    if (header.length > 2048) return { status: 401 };
    const fields = header.split(",").map((x) => x.trim());
    const times = fields.filter((x) => x.startsWith("t="));
    const versions = fields.filter((x) => x.startsWith("v1="));
    if (
      times.length !== 1 ||
      versions.length < 1 ||
      versions.length > 8 ||
      !/^t=\d{1,12}$/.test(times[0])
    )
      return { status: 401 };
    const timestamp = times[0].slice(2);
    if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300)
      return { status: 401 };
    const prefix = utf8.encode(timestamp + ".");
    const signed = new Uint8Array(prefix.length + raw.length);
    signed.set(prefix);
    signed.set(raw, prefix.length);
    let valid = false;
    for (const field of versions) {
      const sig = hexBytes(field.slice(3));
      if (sig && (await verifyHmac(e.STRIPE_WEBHOOK_SECRET, signed, sig)))
        valid = true;
    }
    if (!valid) return { status: 401 };
  } else {
    const signature = base64Bytes(
      req.headers.get("x-shopify-hmac-sha256") || "",
    );
    if (
      !signature ||
      !(await verifyHmac(e.SHOPIFY_WEBHOOK_SECRET, raw, signature))
    )
      return { status: 401 };
    if (
      req.headers.get("x-shopify-shop-domain") !== e.SHOPIFY_DEV_SHOP_DOMAIN ||
      req.headers.get("x-shopify-topic") !== "orders/create"
    )
      return { status: 401 };
  }
  let data;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  } catch {
    return { status: 401 };
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    return { status: 401 };
  if (provider === "stripe") {
    if (
      data.object !== "event" ||
      data.livemode !== false ||
      typeof data.id !== "string" ||
      !/^evt_[A-Za-z0-9]{1,128}$/.test(data.id || "") ||
      !["payment_intent.succeeded", "payment_intent.payment_failed"].includes(
        data.type,
      ) ||
      data.data?.object?.object !== "payment_intent" ||
      typeof data.data?.object?.id !== "string" ||
      !/^pi_[A-Za-z0-9]{1,128}$/.test(data.data?.object?.id || "")
    )
      return { status: 401 };
    return {
      data: {
        type: data.type,
        provider: "stripe_test",
        provider_event_id: data.id,
      },
    };
  }
  const id = req.headers.get("x-shopify-webhook-id") || "";
  if (
    data.test !== true ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)
  )
    return { status: 401 };
  return {
    data: {
      type: "orders/create",
      provider: "shopify_dev",
      provider_event_id: id.toLowerCase(),
    },
  };
}
