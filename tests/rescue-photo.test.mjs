import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

function fixture({ denied = false, hasPhoto = true, stale = false } = {}) {
  const calls = [];
  const bytes = new Uint8Array([255, 216, 255, 217]);
  const { GET } = loadSource("../../src/app/api/rescue-photo/route.ts", {
    "@supabase/supabase-js": {
      createClient: (_url, key) => {
        calls.push(["client", key]);
        if (key === "anon") return {
          rpc: async (name, args) => {
            calls.push([name, args.p_number]);
            return denied ? { error: { message: "Host only or spoiler shield" } }
              : { data: { has_spot_photo: hasPhoto, photo_ref: "gift-ref" } };
          },
        };
        return {
          from: (table) => {
            const query = {
              select: () => query,
              eq: (column, value) => { calls.push([table, column, value]); return query; },
              single: async () => table === "participants"
                ? { data: { id: "hunter-ref" } }
                : stale ? { error: {} } : { data: { spot_photo_path: "private-uploader/legacy-photo.jpg" } },
            };
            return query;
          },
          storage: { from: () => ({ download: async (path) => {
            calls.push(["download", path]);
            return { data: new Blob([bytes]) };
          } }) },
        };
      },
    },
  }, { Request, Response, URL, process: { env: {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service",
  } } });
  return { GET, calls, bytes };
}

const request = (number = 2, signedIn = true) => new Request(`https://game.test/api/rescue-photo?number=${number}`, {
  headers: signedIn ? { Authorization: "Bearer host-token" } : {},
});

test("photo endpoint rejects invalid and signed-out requests before opening clients", async () => {
  const { GET, calls } = fixture();
  assert.equal((await GET(request(0))).status, 400);
  assert.equal((await GET(request(2, false))).status, 401);
  assert.deepEqual(calls, []);
});

test("a player or own-gift denial cannot reach the service client", async () => {
  const { GET, calls } = fixture({ denied: true });
  assert.equal((await GET(request())).status, 403);
  assert.equal(calls.filter((c) => c[0] === "client").length, 1);
  assert.ok(!calls.some((c) => c[0] === "download"));
});

test("photo streams hide legacy uploader paths and disable caching", async () => {
  const { GET, calls, bytes } = fixture();
  const response = await GET(request());
  assert.equal(response.status, 200);
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.ok(!JSON.stringify([...response.headers]).includes("private-uploader"));
  assert.ok(calls.some((c) => c[0] === "assignments" && c[1] === "id" && c[2] === "gift-ref"));
  assert.ok(calls.some((c) => c[0] === "assignments" && c[1] === "recipient_id" && c[2] === "hunter-ref"));
});

test("missing or reassigned photos cannot fall through to a different gift", async () => {
  for (const config of [{ hasPhoto: false }, { stale: true }]) {
    const { GET, calls } = fixture(config);
    assert.equal((await GET(request())).status, 404);
    assert.ok(!calls.some((c) => c[0] === "download"));
  }
});
