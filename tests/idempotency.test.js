import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "../local.js";
import worker from "../worker.js";
test("Duplicate events with the same provider identity return the original event once", async () => {
  const { env, db } = setup();
  for (const target of ["orders", "ledger"]) {
    env[target] = {
      async send() {},
      async sendBatch() {},
    };
  }
  const call = (path, body, key = "local") =>
    worker.fetch(
      new Request("http://localhost/api/" + path, {
        method: body ? "POST" : "GET",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer " + key,
        },
        body,
      }),
      env,
      { waitUntil() {} },
    );
  const payload = JSON.stringify({
    type: "order.created",
    provider: "stripe",
    provider_event_id: "evt_123",
  });
  const [r1, r2] = await Promise.all([
    call("events", payload),
    call("events", payload),
  ]);
  const [b1, b2] = await Promise.all([r1.json(), r2.json()]);
  assert.deepEqual(
    [r1.status, r2.status].sort((a, b) => a - b),
    [200, 202],
  );
  assert.equal(b1.id, b2.id);
  assert.equal((r1.status === 200 ? b1 : b2).duplicate, true);
  assert.equal(db.prepare("SELECT count(*) n FROM events").get().n, 1);
  assert.equal(db.prepare("SELECT count(*) n FROM jobs").get().n, 2);
  db.close();
});
