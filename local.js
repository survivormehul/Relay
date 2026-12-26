import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import worker, { processJob, sweep } from "./worker.js";
import SIM from "./sim.js";
export function setup(path = ":memory:", key = "local") {
  const db = new DatabaseSync(path);
  if (!db.prepare("SELECT name FROM sqlite_master WHERE name='jobs'").get())
    db.exec(readFileSync("migrations/0001.sql", "utf8"));
  db.exec(readFileSync("migrations/0002.sql", "utf8"));
  if (
    !db
      .prepare("PRAGMA table_info(events)")
      .all()
      .some((col) => col.name === "provider")
  )
    db.exec(readFileSync("migrations/0003_event_identity.sql", "utf8"));
  const DB = {
    prepare(s) {
      const stmt = db.prepare(s);
      let args = [];
      return {
        bind(...values) {
          args = values;
          return this;
        },
        run: () => stmt.run(...args),
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
      };
    },
    batch(queries) {
      db.exec("BEGIN");
      try {
        const out = queries.map((q) => q.run());
        db.exec("COMMIT");
        return out;
      } catch (err) {
        db.exec("ROLLBACK");
        throw err;
      }
    },
  };
  const env = { DB, SIM, RELAY_KEY: key };
  for (const target of ["orders", "ledger"]) {
    const queue = [];
    let active = 0;
    const drain = () => {
      while (queue.length && active < 4) {
        active++;
        processJob(env, queue.shift())
          .catch(console.error)
          .finally(() => {
            active--;
            drain();
          });
      }
    };
    env[target] = {
      async send({ id }, { delaySeconds = 0 } = {}) {
        setTimeout(() => {
          queue.push(id);
          drain();
        }, delaySeconds * 1000).unref();
      },
      async sendBatch(items) {
        for (const item of items) await this.send(item.body);
      },
    };
  }
  const server = createServer(async (req, res) => {
    try {
      if (["/", "/app.js", "/style.css"].includes(req.url)) {
        res.setHeader(
          "content-type",
          req.url === "/"
            ? "text/html; charset=utf-8"
            : req.url === "/app.js"
              ? "text/javascript"
              : "text/css",
        );
        res.end(
          readFileSync("public" + (req.url === "/" ? "/index.html" : req.url)),
        );
        return;
      }
      const pathname = new URL(req.url, "http://localhost").pathname;
      const limit = ["/api/webhooks/stripe", "/api/webhooks/shopify"].includes(
        pathname,
      )
        ? 256 * 1024
        : 16384;
      if (Number(req.headers["content-length"]) > limit) {
        req.resume();
        res.writeHead(413).end();
        return;
      }
      const chunks = [];
      let size = 0,
        oversized = false;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > limit) {
          oversized = true;
          chunks.length = 0;
        } else if (!oversized) chunks.push(chunk);
      }
      if (oversized) {
        res.writeHead(413).end();
        return;
      }
      const r = await worker.fetch(
        new Request("http://localhost" + req.url, {
          method: req.method,
          headers: req.headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        env,
        { waitUntil: (p) => p.catch(console.error) },
      );
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(await r.text());
    } catch (err) {
      console.error(err);
      res.writeHead(500);
      res.end();
    }
  });
  return { server, db, env };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  mkdirSync(".private", { recursive: true });
  const { server, env } = setup(
    process.env.RELAY_PROVIDER_TEST_MODE === "1"
      ? `.private/provider-test-${crypto.randomUUID()}.sqlite`
      : ".private/local.sqlite",
    process.env.RELAY_KEY || "local",
  );
  for (const key of [
    "RELAY_PROVIDER_TEST_MODE",
    "STRIPE_WEBHOOK_SECRET",
    "SHOPIFY_WEBHOOK_SECRET",
    "SHOPIFY_DEV_SHOP_DOMAIN",
  ])
    if (process.env[key] !== undefined) env[key] = process.env[key];
  env.RELAY_PROVIDER_DESTINATIONS_CONFIGURED = Boolean(
    process.env.ORDERS_URL || process.env.LEDGER_URL,
  );
  server.listen(8788, "127.0.0.1", () =>
    console.log("Relay http://127.0.0.1:8788"),
  );
  setInterval(() => sweep(env).catch(console.error), 15000);
}
