// Load test: plays a whole event with N simulated players against a SEPARATE test
// Supabase project. Never run it against the real event project.
//
//   1. Create a second Supabase project, run supabase/schema.sql in it.
//   2. Put its keys in .env.loadtest (git-ignored):
//        LT_URL=https://<test-ref>.supabase.co
//        LT_ANON=sb_publishable_...
//        LT_SERVICE=sb_secret_...
//        LT_PLAYERS=35        (optional)
//        LT_POLL_SECONDS=60   (optional, how long the "hunt" polling phase lasts)
//        LT_SITE=https://find-your-gift.vercel.app   (optional, also hammers the page shell)
//   3. node tests/load/loadtest.mjs
//
// Players are signed in without sending emails (admin magic-link OTP), so nothing is
// delivered to anybody. Everything it creates is deleted at the end (set LT_KEEP=1 to keep).
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

try { process.loadEnvFile(".env.loadtest"); } catch { /* use real environment */ }
const { LT_URL, LT_ANON, LT_SERVICE, LT_SITE } = process.env;
const N = Number(process.env.LT_PLAYERS ?? 35);
const POLL_SECONDS = Number(process.env.LT_POLL_SECONDS ?? 60);
const KEEP = process.env.LT_KEEP === "1";

if (!LT_URL || !LT_ANON || !LT_SERVICE) {
  console.error("Missing LT_URL / LT_ANON / LT_SERVICE (see the header of this file).");
  process.exit(1);
}
if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(LT_URL)) {
  console.error("LT_URL must look like https://<ref>.supabase.co");
  process.exit(1);
}
// Safety: refuse to touch the project the real app uses.
try {
  const real = fs.readFileSync(".env.local", "utf8").match(/^NEXT_PUBLIC_SUPABASE_URL=(.+)$/m)?.[1]?.trim();
  if (real && real.replace(/\/$/, "") === LT_URL.replace(/\/$/, "")) {
    console.error("REFUSING: LT_URL is the same project as .env.local. Use a separate test project.");
    process.exit(1);
  }
} catch { /* no .env.local: fine */ }

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(LT_URL, LT_SERVICE, opts);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (ms) => Math.random() * ms;

// ------------------------------------------------------------------ metrics
const stats = new Map(); // name -> { ms: number[], errors: Map<string, number> }
async function timed(name, fn) {
  const s = stats.get(name) ?? { ms: [], errors: new Map() };
  stats.set(name, s);
  const t = performance.now();
  try {
    const r = await fn();
    if (r && r.error) throw r.error;
    s.ms.push(performance.now() - t);
    return r;
  } catch (e) {
    const msg = String(e?.message ?? e).slice(0, 80);
    s.errors.set(msg, (s.errors.get(msg) ?? 0) + 1);
    return { error: e };
  }
}
const pct = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor((p / 100) * a.length))] : NaN);
function report() {
  console.log("\n================ RESULTS ================");
  console.log("operation".padEnd(28), "ok".padStart(5), "fail".padStart(5), "p50 ms".padStart(8), "p95 ms".padStart(8), "max ms".padStart(8));
  let failed = 0;
  for (const [name, s] of stats) {
    const f = [...s.errors.values()].reduce((a, b) => a + b, 0);
    failed += f;
    console.log(name.padEnd(28), String(s.ms.length).padStart(5), String(f).padStart(5),
      pct(s.ms, 50).toFixed(0).padStart(8), pct(s.ms, 95).toFixed(0).padStart(8), (Math.max(0, ...s.ms)).toFixed(0).padStart(8));
    for (const [m, c] of s.errors) console.log("    !", c, "x", m);
  }
  console.log(failed ? `\n${failed} operations failed.` : "\nNo failures.");
}

// ------------------------------------------------------------------ setup
const stamp = Date.now().toString(36);
const emailOf = (i) => `lt-${stamp}-p${String(i).padStart(2, "0")}@example.com`;
const hostEmail = `lt-${stamp}-host@example.com`;
const created = []; // auth user ids, for cleanup
const photo = Buffer.alloc(300 * 1024, 7); // a 300 KB "jpeg": storage does not look inside

async function signIn(email) {
  // Admin-generated OTP: a real session without sending an email.
  for (let attempt = 0; attempt < 6; attempt++) {
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
    if (link.error) return { error: link.error };
    const otp = link.data.properties.email_otp;
    if (link.data.user?.id && !created.includes(link.data.user.id)) created.push(link.data.user.id);
    const sb = createClient(LT_URL, LT_ANON, opts);
    const t = performance.now();
    const v = await sb.auth.verifyOtp({ email, token: otp, type: "email" });
    if (!v.error) {
      const s = stats.get("login (verify code)") ?? { ms: [], errors: new Map() };
      stats.set("login (verify code)", s);
      s.ms.push(performance.now() - t);
      return { sb, uid: v.data.user.id };
    }
    if (/rate|too many|429/i.test(v.error.message) || v.error.status === 429) {
      const s = stats.get("login rate-limited (retried)") ?? { ms: [], errors: new Map() };
      stats.set("login rate-limited (retried)", s);
      s.ms.push(0);
      await sleep(5000 + jitter(5000));
      continue;
    }
    return { error: v.error };
  }
  return { error: new Error("still rate limited after retries") };
}

async function cleanup() {
  if (KEEP) return console.log("\nLT_KEEP=1: leaving test data in place.");
  console.log("\nCleaning up…");
  try {
    await admin.from("messages").delete().not("id", "is", null);
    await admin.from("assignments").delete().not("id", "is", null);
    await admin.from("participants").delete().like("email", `lt-${stamp}-%`);
    await admin.from("admins").delete().like("email", `lt-${stamp}-%`);
    await admin.from("event").update({ phase: "setup", hunt_started_at: null }).eq("id", 1);
    for (const bucket of ["spots", "checkins"]) {
      for (const uid of created) {
        const l = await admin.storage.from(bucket).list(uid);
        if (l.data?.length) await admin.storage.from(bucket).remove(l.data.map((o) => `${uid}/${o.name}`));
      }
    }
    for (const id of created) await admin.auth.admin.deleteUser(id);
    console.log("Test users, rows and photos deleted.");
  } catch (e) {
    console.log("Cleanup problem (check the test project by hand):", e.message);
  }
}

// ------------------------------------------------------------------ the show
async function main() {
  console.log(`Players: ${N}  | hunt polling: ${POLL_SECONDS}s | project: ${LT_URL}`);

  // Guest list + host (service role: this is the "import" step, not load).
  await admin.from("admins").insert({ email: hostEmail, player_email: emailOf(1) });
  const rows = Array.from({ length: N }, (_, i) => ({ name: `Load Player ${i + 1}`, email: emailOf(i + 1) }));
  const ins = await admin.from("participants").insert(rows);
  if (ins.error) throw new Error("Could not create guests: " + ins.error.message + "  (did you run schema.sql in the test project?)");

  console.log("\n[1] Everyone signs in at once…");
  const [hostRes, ...playerRes] = await Promise.all([signIn(hostEmail), ...rows.map((r) => signIn(r.email))]);
  if (hostRes.error) throw new Error("host sign-in failed: " + hostRes.error.message);
  const host = hostRes.sb;
  const players = playerRes.map((r, i) => ({ i: i + 1, ...r })).filter((p) => p.sb);
  console.log(`    signed in: ${players.length}/${N}`);
  const lost = playerRes.filter((r) => r.error);
  if (lost.length) stats.set("RESULT: login failed", { ms: [], errors: new Map([[lost[0].error.message, lost.length]]) });

  console.log("[2] Login screen + joining the guest list…");
  await Promise.all(players.map(async (p) => {
    await timed("event_title (signed-in)", () => p.sb.rpc("event_title"));
    await timed("join_game", () => p.sb.rpc("join_game"));
  }));

  console.log("[3] Host draws");
  await timed("host_draw", () => host.rpc("host_draw", { p_only_joined: false }));
  await timed("host_overview", () => host.rpc("host_overview"));

  console.log("[4] Everyone opens the app and writes a wish");
  await Promise.all(players.map(async (p) => {
    await sleep(jitter(2000));
    await timed("my_state", () => p.sb.rpc("my_state"));
    await timed("wall_data", () => p.sb.rpc("wall_data"));
    await timed("save_wish", () => p.sb.rpc("save_wish", { p_wish: `Wish from ${p.i}: socks, chocolate, a good book` }));
  }));

  console.log("[5] Everyone hides a gift (photo upload + sticky note)");
  await Promise.all(players.map(async (p) => {
    await sleep(jitter(3000));
    const path = `${p.uid}/${Date.now()}.jpg`;
    const up = await timed("upload spot photo (300KB)", () => p.sb.storage.from("spots").upload(path, photo, { contentType: "image/jpeg" }));
    await timed("save_hide", () => p.sb.rpc("save_hide", {
      p_note: "Under something red", p_hint2: "Near the stairs", p_hint3: "Look up", p_spot_path: up.error ? null : path,
    }));
  }));

  console.log("[6] Realtime: all phones listen, host starts the hunt");
  let heardPhase = 0;
  const chatSeen = new Map(); // body -> { sent, got[] }
  let startedAt = 0;
  const channels = players.map((p) => {
    const ch = p.sb.channel(`lt-${p.i}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "event" }, () => {
        if (startedAt) {
          heardPhase++;
          const s = stats.get("realtime: phase change") ?? { ms: [], errors: new Map() };
          stats.set("realtime: phase change", s);
          s.ms.push(performance.now() - startedAt);
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (m) => {
        const rec = chatSeen.get(m.new.body);
        if (rec) {
          const s = stats.get("realtime: chat delivery") ?? { ms: [], errors: new Map() };
          stats.set("realtime: chat delivery", s);
          s.ms.push(performance.now() - rec.sent);
        }
      });
    return new Promise((resolve) => ch.subscribe((status) => {
      if (status === "SUBSCRIBED") resolve({ ch, ok: true });
      else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") resolve({ ch, ok: false, status });
    }));
  });
  const subs = await Promise.all(channels);
  const subFail = subs.filter((s) => !s.ok).length;
  if (subFail) stats.set("realtime subscribe", { ms: [], errors: new Map([["channel error/timeout", subFail]]) });
  console.log(`    realtime connected: ${subs.length - subFail}/${subs.length}`);
  await sleep(1000);
  startedAt = performance.now();
  await timed("host_set_phase(hunting)", () => host.rpc("host_set_phase", { p_phase: "hunting" }));
  await sleep(8000);
  console.log(`    phone(s) that heard the phase change: ${heardPhase}/${subs.length - subFail}`);
  if (heardPhase < subs.length - subFail) {
    stats.set("RESULT: phase change missed", { ms: [], errors: new Map([["phones that never heard it (app falls back to 8s polling)", subs.length - subFail - heardPhase]]) });
  }

  console.log(`[7] The hunt: ${POLL_SECONDS}s of polling + chat`);
  const until = Date.now() + POLL_SECONDS * 1000;
  const sendChat = async (p, role, n) => {
    const body = `lt ${p.i} ${role} ${n} ${Math.random().toString(36).slice(2, 6)}`;
    chatSeen.set(body, { sent: performance.now() });
    await timed("send_message", () => p.sb.rpc("send_message", { p_as: role, p_body: body }));
  };
  const loops = players.map(async (p) => {
    await sleep(jitter(8000));
    let n = 0;
    while (Date.now() < until) {
      await Promise.all([
        timed("my_state", () => p.sb.rpc("my_state")),
        timed("wall_data", () => p.sb.rpc("wall_data")),
      ]);
      if (Math.random() < 0.35) await sendChat(p, Math.random() < 0.5 ? "santa" : "hunter", ++n);
      await sleep(8000);
    }
  });
  const hostLoop = (async () => {
    while (Date.now() < until) {
      await timed("host: overview + wall", () => Promise.all([host.rpc("host_overview"), host.rpc("wall_data"), host.rpc("host_checkin_code")]));
      await sleep(5000);
    }
  })();
  await Promise.all([...loops, hostLoop]);

  console.log("[8] Check-in storm: everyone finds the gift and checks in within seconds");
  const [tags, guests] = await Promise.all([
    admin.from("assignments").select("tag_code, recipient_id"),
    admin.from("participants").select("id, user_id"),
  ]);
  const uidOf = new Map((guests.data ?? []).map((g) => [g.id, g.user_id]));
  const tagByUid = new Map((tags.data ?? []).map((a) => [uidOf.get(a.recipient_id), a.tag_code]));
  const code = (await host.rpc("host_checkin_code")).data?.code;
  await Promise.all(players.map(async (p) => {
    await sleep(jitter(4000));
    await timed("confirm_found", () => p.sb.rpc("confirm_found", { p_code: tagByUid.get(p.uid) ?? "NOPE" }));
    const path = `${p.uid}/${Date.now()}.jpg`;
    const up = await timed("upload check-in photo (300KB)", () => p.sb.storage.from("checkins").upload(path, photo, { contentType: "image/jpeg" }));
    await timed("check_in", () => p.sb.rpc("check_in", { p_code: code, p_photo_path: up.error ? null : path }));
    await timed("send_thanks", () => p.sb.rpc("send_thanks", { p_body: "Thank you, Santa!" }));
  }));
  const w = await host.rpc("wall_data");
  console.log(`    checked in according to the wall: ${w.data?.checked_in}/${w.data?.total}`);
  if (w.data?.checked_in !== players.length) {
    stats.set("RESULT: wall count", { ms: [], errors: new Map([[`wall shows ${w.data?.checked_in}, expected ${players.length}`, 1]]) });
  }

  if (LT_SITE) {
    console.log(`[9] ${N} phones load the website shell at once (${LT_SITE})`);
    await Promise.all(Array.from({ length: N }, async () => {
      await sleep(jitter(1500));
      for (const path of ["/login", "/play"]) {
        await timed(`GET ${path}`, async () => {
          const r = await fetch(LT_SITE + path, { redirect: "follow" });
          await r.arrayBuffer();
          if (!r.ok) throw new Error("HTTP " + r.status);
        });
      }
    }));
  }

  for (const s of subs) await s.ch.unsubscribe?.();
}

try {
  await main();
} catch (e) {
  console.error("\nTest aborted:", e.message);
  process.exitCode = 1;
} finally {
  report();
  await cleanup();
  process.exit(process.exitCode ?? 0);
}
