import { providerStatus, verifyProvider } from "./providers.js";
const targets = ["orders", "ledger"];
const sql = (e, s, ...args) =>
  args.length ? e.DB.prepare(s).bind(...args) : e.DB.prepare(s);
const all = async (e, s, ...args) => (await sql(e, s, ...args).all()).results;
const json = Response.json.bind(Response);
const bad = (error, status = 400) => json({ error }, { status });
const wake = (e, j, delaySeconds = 0) =>
  e[j.target].send({ id: j.id }, { delaySeconds });
const notify = (e, ctx, jobs) =>
  ctx.waitUntil(Promise.allSettled(jobs.map(async (j) => wake(e, j))));
export async function processJob(e, id) {
  const now = Date.now(),
    lease = crypto.randomUUID();
  const job = await sql(
    e,
    "UPDATE jobs SET lease=?,state='sending',due=?,tries=tries+1 WHERE id=? AND state IN ('pending','retry','sending') AND due<=? RETURNING *",
    lease,
    now + 30000,
    id,
    now,
  ).first();
  if (!job) return;
  const { mode, body } = await sql(
    e,
    "SELECT mode,body FROM targets,events WHERE name=? AND id=?",
    job.target,
    job.event,
  ).first();
  await sql(
    e,
    "INSERT INTO attempts(lease,job,started) VALUES (?,?,?)",
    lease,
    id,
    now,
  ).run();
  let code = 0,
    reply = "Transport failure",
    timer;
  try {
    const endpoint = e[job.target.toUpperCase() + "_URL"];
    if (endpoint && new URL(endpoint).protocol !== "https:")
      throw Error("HTTPS required");
    const request = new Request(endpoint || "https://receiver/" + mode, {
      redirect: "manual",
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/json",
        "X-Relay-Event": job.event,
        "X-Relay-Target": job.target,
      },
    });
    const res = await Promise.race([
      endpoint ? fetch(request) : e.SIM.fetch(request),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error("timeout")), 2000);
      }),
    ]);
    code = res.status;
    if (endpoint) {
      reply = res.statusText || "External receiver";
      await res.body?.cancel();
    } else reply = (await res.text()).slice(0, 500);
  } catch (err) {
    if (err.message === "timeout")
      reply = "Timeout after 2 seconds. Outcome unknown.";
  } finally {
    clearTimeout(timer);
  }
  const delay = [5, 15, 45, 120][job.tries - 1];
  const state =
    code >= 200 && code < 300
      ? "delivered"
      : delay && (!code || code === 429 || code >= 500)
        ? "retry"
        : "failed";
  const end = Date.now();
  await e.DB.batch([
    sql(
      e,
      "UPDATE attempts SET elapsed=?,code=?,reply=? WHERE lease=?",
      end - now,
      code,
      reply,
      lease,
    ),
    sql(
      e,
      "UPDATE jobs SET state=?,lease=NULL,due=? WHERE id=? AND lease=?",
      state,
      end + (delay || 0) * 1000,
      id,
      lease,
    ),
  ]);
  if (state === "retry") await wake(e, job, delay);
}
export async function sweep(e) {
  const results = await Promise.allSettled(
    targets.map(async (target) => {
      const jobs = await all(
        e,
        "SELECT id FROM jobs WHERE target=? AND state IN ('pending','retry','sending') AND due<=? ORDER BY due LIMIT 50",
        target,
        Date.now(),
      );
      if (jobs.length)
        await e[target].sendBatch(jobs.map((body) => ({ body })));
    }),
  );
  if (results.some((r) => r.status === "rejected"))
    throw Error("Some queues unavailable");
}
async function ingest(e, ctx, data, body) {
  const hasIdentity =
    data.provider !== undefined && data.provider_event_id !== undefined;
  const id = crypto.randomUUID(),
    now = Date.now(),
    jobs = targets.map((target) => ({ target, id: crypto.randomUUID() }));
  try {
    await e.DB.batch([
      sql(
        e,
        "INSERT INTO events(id,created,body,provider,provider_event_id) VALUES (?,?,?,?,?)",
        id,
        now,
        body,
        data.provider ?? null,
        data.provider_event_id ?? null,
      ),
      ...jobs.map((j) =>
        sql(
          e,
          "INSERT INTO jobs(id,event,target,due) VALUES(?,?,?,?)",
          j.id,
          id,
          j.target,
          now,
        ),
      ),
    ]);
  } catch (err) {
    if (hasIdentity) {
      const existing = await sql(
        e,
        "SELECT id FROM events WHERE provider=? AND provider_event_id=?",
        data.provider,
        data.provider_event_id,
      ).first();
      if (existing)
        return json({ id: existing.id, duplicate: true }, { status: 200 });
    }
    throw err;
  }
  notify(e, ctx, jobs);
  return json({ id }, { status: 202 });
}
async function api(req, e, ctx) {
  const path = new URL(req.url).pathname;
  if (
    req.method === "POST" &&
    ["/api/webhooks/stripe", "/api/webhooks/shopify"].includes(path)
  ) {
    const result = await verifyProvider(
      req,
      e,
      path.endsWith("stripe") ? "stripe" : "shopify",
    );
    if (!result.data)
      return bad(
        result.status === 413 ? "Payload too large" : "Invalid webhook",
        result.status,
      );
    return ingest(e, ctx, result.data, JSON.stringify(result.data));
  }
  if (
    !e.RELAY_KEY ||
    req.headers.get("authorization") !== "Bearer " + e.RELAY_KEY
  )
    return bad("Enter your demo key", 401);
  if (req.method === "GET") {
    if (path === "/api/sources") return json(providerStatus(e));
    if (path === "/api/state") {
      const { n } = await sql(
        e,
        "SELECT n FROM version_stamp WHERE id=1",
      ).first();
      if (new URL(req.url).searchParams.get("version") === String(n))
        return json({ unchanged: true });
      return json({
        version: n,
        targets: await all(e, "SELECT * FROM targets ORDER BY name DESC"),
        jobs: await all(
          e,
          "SELECT j.*,created,ev.provider AS provider,json_extract(body,'$.type') AS type FROM jobs j JOIN events ev ON ev.id=j.event ORDER BY created DESC,ev.id,j.target LIMIT 1000",
        ),
        open: await all(
          e,
          "SELECT j.*,created,ev.provider AS provider FROM jobs j JOIN events ev ON ev.id=j.event WHERE state IN ('failed','retry') ORDER BY created LIMIT 1000",
        ),
      });
    }
    if (/^\/api\/events\/[a-f0-9-]{36}$/.test(path)) {
      const id = path.split("/").pop();
      return json({
        event: await sql(e, "SELECT * FROM events WHERE id=?", id).first(),
        attempts: await all(
          e,
          "SELECT a.*,target FROM attempts a JOIN jobs j ON j.id=a.job WHERE event=? ORDER BY started DESC",
          id,
        ),
      });
    }
    return bad("Unknown resource", 404);
  }
  if (
    req.method !== "POST" ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return bad("POST JSON required");
  if (+req.headers.get("content-length") > 16384)
    return bad("16 KiB limit", 413);
  if (!req.body) return bad("Missing payload");
  const reader = req.body.getReader();
  const buf = new Uint8Array(16384);
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (length + value.length > buf.length) {
      await reader.cancel();
      return bad("16 KiB limit", 413);
    }
    buf.set(value, length);
    length += value.length;
  }
  const bytes = buf.subarray(0, length);
  if (bytes.byteLength > 16384) return bad("16 KiB limit", 413);
  let body;
  try {
    body = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return bad("Invalid UTF-8");
  }
  let data;
  try {
    data = JSON.parse(body);
  } catch {
    return bad("Invalid JSON");
  }
  if (!data || typeof data !== "object" || Array.isArray(data))
    return bad("Expected object");
  if (path === "/api/events") {
    if (
      typeof data.type !== "string" ||
      !data.type.trim() ||
      data.type.length > 80
    )
      return bad("Supply a type of 1–80 characters");
    if (data.provider !== undefined || data.provider_event_id !== undefined) {
      if (
        typeof data.provider !== "string" ||
        !data.provider.trim() ||
        data.provider.length > 80
      )
        return bad("Supply a provider of 1–80 characters");
      if (
        typeof data.provider_event_id !== "string" ||
        !data.provider_event_id.trim() ||
        data.provider_event_id.length > 200
      )
        return bad("Supply a provider_event_id of 1–200 characters");
    }
    if (
      ["stripe_test", "shopify_dev"].includes(
        data.provider?.trim().toLowerCase(),
      )
    )
      return bad("Reserved provider");
    return ingest(e, ctx, data, body);
  }
  if (
    path === "/api/mode" &&
    targets.includes(data.target) &&
    ["ok", "fail", "slow"].includes(data.mode)
  ) {
    await sql(
      e,
      "UPDATE targets SET mode=? WHERE name=?",
      data.mode,
      data.target,
    ).run();
    return json({ ok: true });
  }
  if (
    path === "/api/replay" &&
    Array.isArray(data.ids) &&
    data.ids.length <= 400 &&
    data.ids.every((x) => typeof x === "string")
  ) {
    const jobs = await all(
      e,
      "UPDATE jobs SET tries=0,due=?,state='pending' WHERE state IN ('retry','failed') AND id IN (SELECT value FROM json_each(?)) RETURNING id,target",
      Date.now(),
      JSON.stringify(data.ids),
    );
    ctx.waitUntil(
      Promise.allSettled(
        targets.map((t) => {
          const list = jobs.filter((j) => j.target === t).slice(0, 100);
          return list.length
            ? e[t].sendBatch(list.map(({ id }) => ({ body: { id } })))
            : Promise.resolve();
        }),
      ),
    );
    return json({ queued: jobs.length });
  }
  return bad("Invalid action");
}
export default {
  async fetch(req, e, ctx) {
    try {
      const response = await api(req, e, ctx);
      response.headers.set("Cache-Control", "private, no-store");
      return response;
    } catch {
      return bad("Storage unavailable. Check history before resending.", 503);
    }
  },
  async queue(batch, e) {
    for (const msg of batch.messages) await processJob(e, msg.body.id);
  },
  async scheduled(_, e) {
    await sweep(e);
  },
};
