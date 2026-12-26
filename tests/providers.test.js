import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { setup } from "../local.js";
import worker, { processJob } from "../worker.js";

const STRIPE = "fixture-stripe-secret",
  SHOP = "fixture-shopify-secret";
const domain = "fixture-test.myshopify.com";
const stripeBody = JSON.stringify({
  id: "evt_Fixture123",
  object: "event",
  livemode: false,
  type: "payment_intent.succeeded",
  data: {
    object: {
      id: "pi_Fixture123",
      object: "payment_intent",
      customer: "must-not-persist",
    },
  },
});
const shopBody = JSON.stringify({
  test: true,
  customer: { email: "not-stored@example.invalid" },
  id: 123,
});
const stripeSig = (body, t = Math.floor(Date.now() / 1000)) =>
  `t=${t},v1=${createHmac("sha256", STRIPE).update(`${t}.${body}`).digest("hex")}`;
const shopSig = (body) =>
  createHmac("sha256", SHOP).update(body).digest("base64");
function context() {
  const { db, env } = setup();
  Object.assign(env, {
    RELAY_PROVIDER_TEST_MODE: "1",
    STRIPE_WEBHOOK_SECRET: STRIPE,
    SHOPIFY_WEBHOOK_SECRET: SHOP,
    SHOPIFY_DEV_SHOP_DOMAIN: domain,
  });
  const notified = [];
  for (const target of ["orders", "ledger"])
    env[target] = {
      send: async ({ id }) => notified.push(id),
      sendBatch: async (items) => notified.push(...items.map((x) => x.body.id)),
    };
  return { db, env, notified };
}
async function request(env, path, body, headers = {}, method = "POST") {
  const pending = [];
  const req = new Request("http://localhost" + path, {
    method,
    headers,
    ...(body === undefined ? {} : { body }),
  });
  const result = await worker.fetch(req, env, {
    waitUntil: (p) => pending.push(p),
  });
  await Promise.all(pending);
  return result;
}
const stripeHeaders = (body) => ({ "stripe-signature": stripeSig(body) });
const shopHeaders = (body) => ({
  "x-shopify-hmac-sha256": shopSig(body),
  "x-shopify-shop-domain": domain,
  "x-shopify-topic": "orders/create",
  "x-shopify-webhook-id": "12345678-1234-4234-8234-123456789abc",
});

test("Stripe verifies raw signature, deduplicates and recovers isolated deliveries", async () => {
  const { db, env, notified } = context();
  try {
    const first = await request(
      env,
      "/api/webhooks/stripe",
      stripeBody,
      stripeHeaders(stripeBody),
    );
    assert.equal(first.status, 202);
    const { id } = await first.json();
    const duplicate = await request(
      env,
      "/api/webhooks/stripe",
      stripeBody,
      stripeHeaders(stripeBody),
    );
    assert.deepEqual(await duplicate.json(), { id, duplicate: true });
    assert.equal(duplicate.status, 200);
    assert.equal(db.prepare("SELECT count(*) n FROM events").get().n, 1);
    assert.equal(db.prepare("SELECT count(*) n FROM jobs").get().n, 2);
    assert.equal(notified.length, 2);
    const event = db.prepare("SELECT * FROM events").get();
    assert.equal(event.provider, "stripe_test");
    assert.deepEqual(JSON.parse(event.body), {
      type: "payment_intent.succeeded",
      provider: "stripe_test",
      provider_event_id: "evt_Fixture123",
    });
    const state = await request(
      env,
      "/api/state",
      undefined,
      { authorization: "Bearer local" },
      "GET",
    );
    assert.ok(
      (await state.json()).jobs.every((j) => j.provider === "stripe_test"),
    );
    const orders = db
      .prepare("SELECT id FROM jobs WHERE target='orders'")
      .get().id;
    const ledger = db
      .prepare("SELECT id FROM jobs WHERE target='ledger'")
      .get().id;
    db.prepare("UPDATE targets SET mode='fail' WHERE name='orders'").run();
    await processJob(env, orders);
    await processJob(env, ledger);
    assert.equal(
      db.prepare("SELECT state FROM jobs WHERE id=?").get(orders).state,
      "retry",
    );
    assert.equal(
      db.prepare("SELECT state FROM jobs WHERE id=?").get(ledger).state,
      "delivered",
    );
    db.prepare("UPDATE targets SET mode='ok' WHERE name='orders'").run();
    db.prepare("UPDATE jobs SET due=0 WHERE id=?").run(orders);
    await processJob(env, orders);
    assert.equal(
      db.prepare("SELECT state FROM jobs WHERE id=?").get(orders).state,
      "delivered",
    );
  } finally {
    db.close();
  }
});

test("Stripe rejects missing, invalid, tampered, stale, live and wrong-shaped requests", async () => {
  const { db, env } = context();
  try {
    const path = "/api/webhooks/stripe";
    for (const [body, headers] of [
      [stripeBody, {}],
      [stripeBody, { "stripe-signature": "t=1,v1=bad" }],
      [stripeBody + " ", stripeHeaders(stripeBody)],
      [
        stripeBody,
        {
          "stripe-signature": stripeSig(
            stripeBody,
            Math.floor(Date.now() / 1000) - 301,
          ),
        },
      ],
    ])
      assert.equal((await request(env, path, body, headers)).status, 401);
    for (const change of [
      { livemode: true },
      { object: "not_event" },
      { type: "other" },
      { id: "not-an-event" },
      { id: ["evt_Fixture123"] },
      { data: { object: { object: "payment_intent", id: ["pi_Fixture123"] } } },
    ]) {
      const body = JSON.stringify({ ...JSON.parse(stripeBody), ...change });
      assert.equal(
        (await request(env, path, body, stripeHeaders(body))).status,
        401,
      );
    }
    const headers = {
      "stripe-signature": stripeSig(stripeBody) + ",v1=" + "0".repeat(64),
    };
    assert.equal((await request(env, path, stripeBody, headers)).status, 202);
    assert.equal(
      (await request(env, path, "x".repeat(262145), {})).status,
      413,
    );
  } finally {
    db.close();
  }
});

test("Shopify accepts only signed development orders and deduplicates the delivery ID", async () => {
  const { db, env, notified } = context();
  try {
    const path = "/api/webhooks/shopify",
      h = shopHeaders(shopBody);
    for (const headers of [
      {},
      { ...h, "x-shopify-hmac-sha256": "invalid" },
      { ...h, "x-shopify-shop-domain": "other.myshopify.com" },
      { ...h, "x-shopify-topic": "orders/updated" },
      { ...h, "x-shopify-webhook-id": "bad" },
    ])
      assert.equal((await request(env, path, shopBody, headers)).status, 401);
    assert.equal((await request(env, path, shopBody + " ", h)).status, 401);
    const live = JSON.stringify({ test: false });
    assert.equal(
      (await request(env, path, live, shopHeaders(live))).status,
      401,
    );
    const first = await request(env, path, shopBody, h);
    assert.equal(first.status, 202);
    const { id } = await first.json();
    const dup = await request(env, path, shopBody, {
      ...h,
      "x-shopify-event-id": "different-correlation",
    });
    assert.equal(dup.status, 200);
    assert.equal((await dup.json()).id, id);
    assert.equal(notified.length, 2);
    assert.equal(db.prepare("SELECT count(*) n FROM jobs").get().n, 2);
    assert.deepEqual(
      JSON.parse(db.prepare("SELECT body FROM events").get().body),
      {
        type: "orders/create",
        provider: "shopify_dev",
        provider_event_id: "12345678-1234-4234-8234-123456789abc",
      },
    );
  } finally {
    db.close();
  }
});

test("Provider status is authenticated, fail-closed, and namespaces are reserved", async () => {
  const { db, env } = context();
  try {
    assert.equal(
      (await request(env, "/api/sources", undefined, {}, "GET")).status,
      401,
    );
    const status = () =>
      request(
        env,
        "/api/sources",
        undefined,
        { authorization: "Bearer local" },
        "GET",
      );
    assert.deepEqual(await (await status()).json(), {
      stripe: { enabled: true },
      shopify: { enabled: true },
    });
    env.ORDERS_URL = "https://example.invalid/";
    assert.deepEqual(await (await status()).json(), {
      stripe: { enabled: false },
      shopify: { enabled: false },
    });
    assert.equal(
      (
        await request(
          env,
          "/api/webhooks/stripe",
          stripeBody,
          stripeHeaders(stripeBody),
        )
      ).status,
      401,
    );
    delete env.ORDERS_URL;
    env.RELAY_PROVIDER_TEST_MODE = "0";
    assert.equal(
      (
        await request(
          env,
          "/api/webhooks/shopify",
          shopBody,
          shopHeaders(shopBody),
        )
      ).status,
      401,
    );
    delete env.RELAY_PROVIDER_TEST_MODE;
    for (const provider of ["stripe_test", "SHOPIFY_DEV"]) {
      const body = JSON.stringify({
        type: "fixture",
        provider,
        provider_event_id: "same",
      });
      assert.equal(
        (
          await request(env, "/api/events", body, {
            authorization: "Bearer local",
            "content-type": "application/json",
          })
        ).status,
        400,
      );
    }
    const generic = JSON.stringify({
      type: "fixture",
      provider: "stripe",
      provider_event_id: "same",
    });
    assert.equal(
      (
        await request(env, "/api/events", generic, {
          authorization: "Bearer local",
          "content-type": "application/json",
        })
      ).status,
      202,
    );
  } finally {
    db.close();
  }
});

test("Node HTTP adapter bounds chunked native bodies and accepts a signed fixture", async () => {
  const { db, env, server } = setup();
  Object.assign(env, {
    RELAY_PROVIDER_TEST_MODE: "1",
    STRIPE_WEBHOOK_SECRET: STRIPE,
  });
  env.orders = { send: async () => {} };
  env.ledger = { send: async () => {} };
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const chunks = new ReadableStream({
      start(c) {
        for (let i = 0; i < 5; i++) c.enqueue(new Uint8Array(65536));
        c.close();
      },
    });
    const large = await fetch(base + "/api/webhooks/stripe", {
      method: "POST",
      body: chunks,
      duplex: "half",
    });
    assert.equal(large.status, 413);
    const valid = await fetch(base + "/api/webhooks/stripe", {
      method: "POST",
      body: stripeBody,
      headers: stripeHeaders(stripeBody),
    });
    assert.equal(valid.status, 202);
    assert.equal(db.prepare("SELECT count(*) n FROM events").get().n, 1);
  } finally {
    server.closeAllConnections();
    await new Promise((ok) => server.close(ok));
    db.close();
  }
});
