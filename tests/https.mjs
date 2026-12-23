import { createServer } from "node:https";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { setup } from "../local.js";
import worker, { sweep, processJob } from "../worker.js";
import { setTimeout as wait } from "node:timers/promises";
if (!process.argv[2]) {
  mkdirSync(".private", { recursive: true });
  const dir = mkdtempSync(process.cwd() + "/.private/https-");
  const openssl =
    process.platform === "win32"
      ? "C:/Program Files/Git/usr/bin/openssl.exe"
      : "openssl";
  const result = spawnSync(
    openssl,
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=Relay Test CA",
      "-addext",
      "subjectAltName=IP:127.0.0.1,DNS:localhost",
      "-keyout",
      dir + "/ca-key.pem",
      "-out",
      dir + "/ca.pem",
    ],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw Error(result.stderr || result.error);
  const run = (args) => {
    const out = spawnSync(openssl, args, { encoding: "utf8" });
    if (out.status !== 0) throw Error(out.stderr);
  };
  run([
    "req",
    "-new",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-subj",
    "/CN=localhost",
    "-addext",
    "subjectAltName=DNS:localhost,IP:127.0.0.1",
    "-out",
    dir + "/leaf.csr",
    "-keyout",
    dir + "/key.pem",
  ]);
  run([
    "x509",
    "-req",
    "-in",
    dir + "/leaf.csr",
    "-CA",
    dir + "/ca.pem",
    "-CAkey",
    dir + "/ca-key.pem",
    "-days",
    "1",
    "-copy_extensions",
    "copy",
    "-out",
    dir + "/cert.pem",
  ]);
  const child = spawnSync(process.execPath, [process.argv[1], dir], {
    env: { ...process.env, NODE_EXTRA_CA_CERTS: dir + "/ca.pem" },
    stdio: "inherit",
  });
  process.exit(child.status ?? 1);
}
const dir = process.argv[2],
  file = dir + "/events.sqlite";
const requests = [];
let status = 503;
const receiver = createServer(
  {
    key: readFileSync(dir + "/key.pem"),
    cert: Buffer.concat([
      readFileSync(dir + "/cert.pem"),
      readFileSync(dir + "/ca.pem"),
    ]),
  },
  async (req, res) => {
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
  },
);
await new Promise((r) => receiver.listen(0, "127.0.0.1", r));
try {
  const base = "https://localhost:" + receiver.address().port;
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
  env.ORDERS_URL = base + "/orders";
  env.LEDGER_URL = base + "/ledger";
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
    "TLS loopback POSTs verified: 204 / 503, no redirect following, lost completion repeated stable event ID, no bearer forwarded",
  );
  db.close();
} finally {
  receiver.closeAllConnections();
  receiver.close();
}
