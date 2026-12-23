import { createServer } from "node:http";
import { mkdirSync, mkdtempSync } from "node:fs";
import assert from "node:assert/strict";
import { setup } from "../local.js";
import worker, { sweep, processJob } from "../worker.js";
import { setTimeout as wait } from "node:timers/promises";
mkdirSync(".private", { recursive: true });
const file = mkdtempSync(".private/receiver-") + "/test.sqlite";
const requests = [];
let status = 503;
const receiver = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  requests.push({
    path: req.url,
    body,
    id: req.headers["x-relay-event"],
    target: req.headers["x-relay-target"],
    method: req.method,
    auth: req.headers.authorization,
  });
  res.writeHead(
    req.url === "/ledger" ? 204 : status,
    status === 302 ? { location: "/forbidden" } : {},
  );
  res.end();
});
await new Promise((r) => receiver.listen(0, "127.0.0.1", r));
try {
  const base = "http://127.0.0.1:" + receiver.address().port;
  const body = JSON.stringify({ type: "payment.test", fictional: true });
  const first = setup(file);
  for (const t of ["orders", "ledger"])
    first.env[t] = {
      async send() {
        throw Error("no queue");
      },
    };
  const response = await worker.fetch(
    new Request("http://localhost/api/events", {
      method: "POST",
      headers: {
        authorization: "Bearer local",
        "content-type": "application/json",
      },
      body,
    }),
    first.env,
    { waitUntil() {} },
  );
  assert.equal(response.status, 202);
  const { id } = await response.json();
  first.db.close();
  const { db, env } = setup(file);
  assert.equal(
    db.prepare("SELECT body FROM events WHERE id=?").get(id).body,
    body,
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM jobs WHERE event=?").get(id).n,
    2,
  );
  console.log(
    "Reopened durable file after 202 with both queue sends unavailable",
  );
  env.SIM = {
    fetch: (r) =>
      fetch(new Request(base + "/" + r.headers.get("X-Relay-Target"), r)),
  };
  await sweep(env);
  for (
    let i = 0;
    i < 100 &&
    db.prepare("SELECT count(*) n FROM attempts WHERE code IS NOT NULL").get()
      .n < 2;
    i++
  )
    await wait(25);
  assert.equal(
    db.prepare("SELECT state FROM jobs WHERE target='ledger'").get().state,
    "delivered",
  );
  const job = db.prepare("SELECT * FROM jobs WHERE target='orders'").get();
  assert.equal(job.state, "retry");
  const due = () => db.prepare("UPDATE jobs SET due=0 WHERE id=?").run(job.id);
  status = 302;
  due();
  await processJob(env, job.id);
  assert.equal(
    db.prepare("SELECT state FROM jobs WHERE target='orders'").get().state,
    "failed",
  );
  assert.ok(!requests.some((r) => r.path === "/forbidden"));
  status = 200;
  db.prepare(
    "UPDATE jobs SET state='sending',lease='expired',due=0 WHERE id=?",
  ).run(job.id);
  const batch = env.DB.batch;
  env.DB.batch = () => {
    throw Error("crash after receipt");
  };
  await assert.rejects(processJob(env, job.id), /crash after receipt/);
  env.DB.batch = batch;
  due();
  await processJob(env, job.id);
  assert.equal(requests.filter((r) => r.target === "orders").length, 4);
  assert.equal(requests.filter((r) => r.target === "ledger").length, 1);
  assert.ok(
    requests.every(
      (r) =>
        r.id === id &&
        r.body === body &&
        r.method === "POST" &&
        !r.auth &&
        r.path === "/" + r.target,
    ),
  );
  assert.equal(
    db.prepare("SELECT count(*) n FROM jobs WHERE state='delivered'").get().n,
    2,
  );
  console.log(
    "HTTP loopback POSTs verified: 204 / 503, no redirect following, lost completion repeated stable event ID, no bearer forwarded",
  );
  db.close();
} finally {
  receiver.closeAllConnections();
  receiver.close();
}
