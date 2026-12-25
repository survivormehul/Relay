import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "../local.js";
import worker from "../worker.js";
test("Request boundaries, no-store, change detection, private key and bounded replay", async () => {
  const { env, db } = setup();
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
  const initial = await call("state");
  assert.equal(initial.headers.get("cache-control"), "private, no-store");
  const { version } = await initial.json();
  const poll = () => call("state?version=" + version).then((r) => r.json());
  assert.equal((await poll()).unchanged, true);
  for (const [path, payload, status] of [
    ["events", "!invalid", 400],
    ["events", "[]", 400],
    ["events", new Uint8Array([255]), 400],
    ["events", "x".repeat(16385), 413],
    ["events", JSON.stringify({ type: " ".repeat(5) }), 400],
    ["replay", JSON.stringify({ ids: Array(401).fill("x") }), 400],
    ["mode", JSON.stringify({ target: "unknown", mode: "fail" }), 400],
  ]) {
    assert.equal((await call(path, payload)).status, status);
  }
  assert.equal((await call("events", '{"type":"paid"}', "wrong")).status, 401);
  assert.equal(db.prepare("SELECT count(*) n FROM events").get().n, 0);
  assert.equal(
    (await call("mode", '{"target":"ledger","mode":"slow"}')).status,
    200,
  );
  assert.ok((await poll()).version > version);
  delete env.RELAY_KEY;
  assert.equal((await call("state")).status, 401);
  db.close();
});
test("400 unresolved jobs replay in pages without touching previously delivered jobs", async () => {
  const { env, db } = setup();
  const ids = [];
  for (let n = 0; n < 400; n++) {
    const id = crypto.randomUUID();
    ids.push(id);
    db.prepare("INSERT INTO events(id,created,body) VALUES(?,0,'{}')").run(id);
    db.prepare(
      "INSERT INTO jobs(id,event,target,state,due) VALUES(?,?,'orders','failed',0)",
    ).run(id, id);
  }
  const sent = [];
  env.orders = {
    async sendBatch(list) {
      sent.push(list.length);
      for (const { body } of list)
        db.prepare("UPDATE jobs SET state='delivered' WHERE id=?").run(body.id);
    },
  };
  const ctx = { waitUntil() {} };
  const result = await worker.fetch(
    new Request("http://localhost/api/replay", {
      method: "POST",
      headers: {
        authorization: "Bearer local",
        "content-type": "application/json",
      },
      body: JSON.stringify({ ids }),
    }),
    env,
    ctx,
  );
  assert.equal((await result.json()).queued, 400);
  for (let i = 0; i < 6; i++) await worker.scheduled({}, env);
  assert.deepEqual(sent, [100, 50, 50, 50, 50, 50, 50]);
  assert.equal(
    db.prepare("SELECT count(*) n FROM jobs WHERE state='delivered'").get().n,
    400,
  );
  db.close();
});
