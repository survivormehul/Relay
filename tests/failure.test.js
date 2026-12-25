import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "../local.js";
import { processJob, sweep } from "../worker.js";
test("Exhaustion, lease fencing and independent queue recovery", async () => {
  const { env, db } = setup();
  db.exec(
    "INSERT INTO events(id,created,body) VALUES ('one',0,'{}');INSERT INTO jobs(id,event,target,due) VALUES('a','one','orders',0),('b','one','ledger',0); UPDATE targets SET mode='fail'",
  );
  const delays = [];
  env.orders = {
    send: async (_, opts) => delays.push(opts.delaySeconds),
    sendBatch: async () => {
      throw Error("outage");
    },
  };
  for (let i = 0; i < 5; i++) {
    db.exec("UPDATE jobs SET due=0 WHERE id='a'");
    await processJob(env, "a");
  }
  assert.deepEqual(delays, [5, 15, 45, 120]);
  assert.equal(
    db.prepare("SELECT state FROM jobs WHERE id='a'").get().state,
    "failed",
  );
  let notified = false;
  env.ledger = {
    sendBatch: async () => {
      notified = true;
    },
  };
  db.exec("UPDATE jobs SET state='pending',due=0");
  await assert.rejects(sweep(env));
  assert.ok(notified);
  env.SIM = {
    fetch: async () => {
      db.exec("UPDATE jobs SET lease='replacement' WHERE id='b'");
      return new Response("OK");
    },
  };
  await processJob(env, "b");
  assert.equal(
    db.prepare("SELECT lease FROM jobs WHERE id='b'").get().lease,
    "replacement",
  );
  db.close();
});
