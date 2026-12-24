import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const base = new URL(process.env.RELAY_TEST_BASE || "http://127.0.0.1:8792/");
if (
  base.protocol !== "http:" ||
  base.hostname !== "127.0.0.1" ||
  base.username ||
  base.password ||
  base.pathname !== "/" ||
  base.search ||
  base.hash
)
  throw Error("RELAY_TEST_BASE must be an IPv4 loopback HTTP origin");
const url = new URL("api/", base).href;
async function call(path, data) {
  const r = await fetch(url + path, {
    method: data ? "POST" : "GET",
    redirect: "error",
    headers: {
      Authorization: "Bearer local",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const body = await r.text();
  if (!r.ok) throw Error(r.status + " " + body.slice(0, 300));
  return JSON.parse(body);
}
async function until(fn) {
  for (let i = 0; i < 60; i++) {
    const { jobs } = await call("state");
    if (fn(jobs)) return jobs;
    await wait(1000);
  }
  throw Error("Timed out");
}
const mode = (mode) => call("mode", { target: "orders", mode });
await mode("fail");
try {
  const start = Date.now();
  const ids = new Set(
    await Promise.all(
      Array.from(
        { length: 100 },
        async (_, i) => (await call("events", { type: "stripe.test", i })).id,
      ),
    ),
  );
  const elapsed = Date.now() - start;
  console.log("Acknowledged", ids.size, "in", elapsed, "ms");
  assert.equal(ids.size, 100);
  assert.ok(elapsed < 10000);
  const mine = (jobs) => jobs.filter((j) => ids.has(j.event));
  const list = mine(
    await until(
      (jobs) =>
        mine(jobs).filter(
          (j) =>
            (j.target === "ledger" && j.state === "delivered") ||
            (j.target === "orders" && ["retry", "failed"].includes(j.state)),
        ).length === 200,
    ),
  );
  console.log("Split verified", list.length);
  await mode("ok");
  const replay = await call("replay", { ids: list.map((j) => j.id) });
  assert.ok(replay.queued > 0 && replay.queued <= 100);
  console.log("Recovery queued", replay.queued);
  await until(
    (jobs) => mine(jobs).filter((j) => j.state === "delivered").length === 200,
  );
  const histories = await Promise.all(
    [...ids].map((id) => call("events/" + id)),
  );
  for (const { attempts } of histories) {
    const ledger = attempts.filter((a) => a.target === "ledger");
    assert.equal(ledger.length, 1);
    assert.equal(ledger[0].code, 200);
  }
  console.log(
    "All 200 delivered; each healthy Ledger received exactly one attempt",
  );
  await mode("slow");
  const { id } = await call("events", { type: "timeout.test" });
  await until((jobs) =>
    jobs.some((j) => j.event === id && j.state === "retry"),
  );
  await mode("ok");
  await until(
    (jobs) =>
      jobs.filter((j) => j.event === id && j.state === "delivered").length ===
      2,
  );
  console.log(
    "Automatic recovery",
    (await call("events/" + id)).attempts.map((a) => [
      a.target,
      a.code,
      a.elapsed,
    ]),
  );
} finally {
  await mode("ok");
}
