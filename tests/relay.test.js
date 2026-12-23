import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { setup } from "../local.js";
import { sweep, processJob } from "../worker.js";
test("HTTP intake, failure isolation, recovery and crash windows", async (t) => {
  const { db, env, server } = setup();
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  const call = (path, data) =>
    fetch(url + path, {
      method: data ? "POST" : "GET",
      headers: {
        Authorization: "Bearer local",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });
  const rows = (s) => db.prepare(s).all();
  const until = async (fn) => {
    for (let i = 0; i < 300; i++) {
      if (fn()) return;
      await wait(25);
    }
    assert.fail("timed out");
  };
  assert.equal((await fetch(url + "state")).status, 401);
  assert.equal((await call("events", {})).status, 400);
  await call("mode", { target: "orders", mode: "fail" });
  const start = Date.now();
  const ids = await Promise.all(
    Array.from({ length: 100 }, async (_, i) => {
      const r = await call("events", { type: "payment.succeeded", i });
      assert.equal(r.status, 202);
      return (await r.json()).id;
    }),
  );
  const elapsed = Date.now() - start;
  console.log("100 HTTP acknowledgements in ms", elapsed);
  assert.ok(elapsed < 10000);
  assert.equal(new Set(ids).size, 100);
  assert.deepEqual(
    rows("SELECT id FROM events")
      .map((r) => r.id)
      .sort(),
    ids.sort(),
  );
  await until(
    () =>
      rows("SELECT * FROM jobs WHERE state IN ('retry','delivered')").length ===
      200,
  );
  const state = await (await call("state")).json();
  assert.equal(state.open.length, 100);
  assert.equal(
    state.jobs.filter((j) => j.target === "ledger" && j.state === "delivered")
      .length,
    100,
  );
  await call("mode", { target: "orders", mode: "ok" });
  const replay = async (ids) =>
    (await (await call("replay", { ids })).json()).queued;
  assert.equal(await replay([state.open[0].id]), 1);
  assert.equal(await replay(state.jobs.map((j) => j.id)), 99);
  await until(
    () => rows("SELECT * FROM jobs WHERE state='delivered'").length === 200,
  );
  assert.equal(rows("SELECT * FROM attempts").length, 300);
  assert.equal(await replay([state.open[0].id]), 0);
  db.exec(
    "CREATE TRIGGER interrupt BEFORE INSERT ON jobs BEGIN SELECT RAISE(ABORT,'test'); END;",
  );
  assert.equal((await call("events", { type: "test" })).status, 503);
  assert.equal(rows("SELECT * FROM events").length, 100);
  db.exec("DROP TRIGGER interrupt");
  const real = env.orders;
  env.orders = {
    async send() {
      throw Error("offline");
    },
  };
  await call("events", { type: "interrupted" });
  env.orders = real;
  await sweep(env);
  await until(
    () => rows("SELECT * FROM jobs WHERE state='delivered'").length === 202,
  );
  const id = rows("SELECT id FROM jobs LIMIT 1")[0].id;
  db.prepare(
    "UPDATE jobs SET state='sending',due=0,lease='old' WHERE id=?",
  ).run(id);
  const count = rows("SELECT * FROM attempts").length;
  await Promise.all([processJob(env, id), processJob(env, id)]);
  assert.equal(rows("SELECT * FROM attempts").length, count + 1);
});
