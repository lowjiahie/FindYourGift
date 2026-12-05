import { test } from "node:test";
import assert from "node:assert/strict";
import { createMessageSync } from "../src/lib/chat-sync.ts";

test("live messages survive an older history response, without duplicates", async () => {
  let complete;
  let shown = [];
  const sync = createMessageSync(() => new Promise((resolve) => { complete = resolve; }), (rows) => { shown = rows; }, assert.fail);
  const loading = sync.refresh();
  sync.add([{ id: 2, body: "live" }]);
  complete([{ id: 1, body: "history" }, { id: 2, body: "live" }]);
  await loading;
  assert.deepEqual(shown.map((m) => m.id), [1, 2]);
});

test("reconnect fills missing history even when a newer live event arrived", async () => {
  let rows = [{ id: 1 }];
  let shown = [];
  const cursors = [];
  const sync = createMessageSync(async (after) => {
    cursors.push(after);
    return rows.filter((m) => m.id > after).slice(0, 2);
  }, (messages) => { shown = messages; }, assert.fail, 2);
  await sync.refresh();
  sync.add([{ id: 5 }]);
  rows = [1, 2, 3, 4, 5].map((id) => ({ id }));
  await sync.refresh();
  assert.deepEqual(shown.map((m) => m.id), [1, 2, 3, 4, 5]);
  assert.deepEqual(cursors, [0, 1, 3, 5]);
});

test("a reconnect during initial loading schedules another fetch", async () => {
  let complete;
  let calls = 0;
  let shown = [];
  const sync = createMessageSync(async () => {
    if (++calls === 1) return new Promise((resolve) => { complete = resolve; });
    return [{ id: 2 }];
  }, (messages) => { shown = messages; }, assert.fail);
  const initial = sync.refresh();
  await sync.refresh();
  complete([{ id: 1 }]);
  await initial;
  assert.equal(calls, 2);
  assert.deepEqual(shown.map((m) => m.id), [1, 2]);
});

test("failed history requests can retry; unmounted requests cannot publish", async () => {
  let fail = true;
  const errors = [];
  let shown = [];
  const sync = createMessageSync(async () => {
    if (fail) throw new Error("offline");
    return [{ id: 1 }];
  }, (messages) => { shown = messages; }, (error) => errors.push(error?.message ?? null));
  await sync.refresh();
  fail = false;
  await sync.refresh();
  assert.deepEqual(errors, ["offline", null]);
  assert.deepEqual(shown, [{ id: 1 }]);
  sync.stop();
  sync.add([{ id: 2 }]);
  await sync.refresh();
  assert.deepEqual(shown, [{ id: 1 }]);
});

test("an in-flight history response cannot publish after unmount", async () => {
  let complete;
  let updates = 0;
  const sync = createMessageSync(() => new Promise((resolve) => { complete = resolve; }), () => { updates++; }, assert.fail);
  const loading = sync.refresh();
  sync.stop();
  complete([{ id: 1 }]);
  await loading;
  assert.equal(updates, 0);
});
