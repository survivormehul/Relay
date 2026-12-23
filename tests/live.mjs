import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const url = "http://127.0.0.1:8792/api/";
async function call(path, data) {
  const r = await fetch(url + path, {
    method: data ? "POST" : "GET",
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
  console.log(await call("replay", { ids: list.map((j) => j.id) }));
  await until(
    (jobs) => mine(jobs).filter((j) => j.state === "delivered").length === 200,
  );
  console.log("All 200 delivered");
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
