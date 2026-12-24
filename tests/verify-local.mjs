// Runs the real local Wrangler Worker and simulator against disposable D1 state.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const tmp = mkdtempSync(join(tmpdir(), "relay-verify-"));
const cli = join(root, "node_modules", "wrangler", "bin", "wrangler.js");
// Avoid reading the project's .dev.vars or local credentials, including destination URLs.
const env = {
  PATH: process.env.PATH,
  SystemRoot: process.env.SystemRoot,
  WINDIR: process.env.WINDIR,
  TEMP: tmp,
  TMP: tmp,
  HOME: tmp,
  USERPROFILE: tmp,
  APPDATA: tmp,
  LOCALAPPDATA: tmp,
  CI: "true",
  WRANGLER_SEND_METRICS: "false",
  NO_UPDATE_NOTIFIER: "1",
};
let server;
let log = "";
try {
  for (const item of [
    "worker.js",
    "sim.js",
    "wrangler.json",
    "sim.json",
    "public",
    "migrations",
  ])
    cpSync(join(root, item), join(tmp, item), { recursive: true });
  writeFileSync(join(tmp, ".dev.vars"), 'RELAY_KEY="local"\n');
  const state = join(tmp, "state");
  const migrate = spawnSync(
    process.execPath,
    [
      cli,
      "d1",
      "migrations",
      "apply",
      "relay",
      "--local",
      "--persist-to",
      state,
      "--force",
    ],
    {
      cwd: tmp,
      env,
      encoding: "utf8",
      timeout: 60000,
    },
  );
  if (migrate.status !== 0)
    throw Error(
      `Migrations failed:\n${migrate.stdout}\n${migrate.stderr}\n${migrate.error || ""}`,
    );
  console.log("Applied migrations to fresh temporary D1 state");

  const reservation = createServer();
  await new Promise((ok, fail) =>
    reservation.once("error", fail).listen(0, "127.0.0.1", ok),
  );
  const port = reservation.address().port;
  await new Promise((ok) => reservation.close(ok));
  const base = `http://127.0.0.1:${port}/`;
  server = spawn(
    process.execPath,
    [
      cli,
      "dev",
      "--local",
      "--ip",
      "127.0.0.1",
      "--port",
      String(port),
      "--persist-to",
      state,
      "--test-scheduled",
      "-c",
      "wrangler.json",
      "-c",
      "sim.json",
    ],
    {
      cwd: tmp,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => {
      log = (log + chunk).slice(-12000);
    });
  server.on("error", (error) => {
    log += String(error);
  });
  let ready = false;
  for (let i = 0; i < 120; i++) {
    if (server.exitCode !== null) break;
    try {
      const response = await fetch(base, { signal: AbortSignal.timeout(500) });
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    await wait(250);
  }
  if (!ready) throw Error(`Wrangler did not start on ${base}\n${log}`);
  console.log(
    `Worker ready on ${base} (local simulator; no external receivers)`,
  );
  const test = spawnSync(process.execPath, [join(root, "tests", "live.mjs")], {
    cwd: root,
    env: { ...env, RELAY_TEST_BASE: base },
    stdio: "inherit",
    timeout: 180000,
  });
  if (test.status !== 0)
    throw Error(
      `Live verification failed: ${test.error || `exit ${test.status}`}`,
    );
  console.log("Isolated Worker verification passed");
} finally {
  if (server && server.exitCode === null && server.pid) {
    if (process.platform === "win32")
      spawnSync("taskkill", ["/pid", String(server.pid), "/t", "/f"], {
        stdio: "ignore",
      });
    else server.kill("SIGTERM");
    await Promise.race([
      new Promise((done) => server.once("close", done)),
      wait(3000),
    ]);
  }
  rmSync(tmp, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });
}
