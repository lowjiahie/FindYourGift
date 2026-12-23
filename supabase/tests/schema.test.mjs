// Runs supabase/schema.sql in an in-memory Postgres (PGlite) with stubbed Supabase
// auth/storage, then plays a whole game as host + players. Run: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "node:fs";

process.on("unhandledRejection",(e)=>{console.log("UNHANDLED:",e.message, e.where??"");process.exit(1)});
const db = new PGlite({ extensions: { pgcrypto } });
const schema = fs.readFileSync(process.argv[2] ?? new URL("../schema.sql", import.meta.url), "utf8");

await db.exec(`
create role authenticated; create role anon;
create schema auth; create schema storage; create schema extensions;
create table auth.users(id uuid primary key, email text, last_sign_in_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true),''),'{}')::jsonb $$;
create table storage.buckets(id text primary key, name text, public boolean);
create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text);
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
create publication supabase_realtime;
grant usage on schema public, auth, storage, extensions to authenticated, anon;
alter default privileges in schema public grant all on tables to authenticated, anon;
alter default privileges in schema public grant execute on functions to authenticated, anon;
`);
await db.exec(schema);
await db.exec(schema); // re-runnable?
console.log("schema OK (ran twice)");

const users = {};
for (const e of ["host@x.com", "p1@x.com", "p2@x.com", "p3@x.com", "p4@x.com", "p5@x.com", "late@x.com", "stranger@x.com"]) {
  const id = crypto.randomUUID();
  users[e] = id;
  await db.query("insert into auth.users values ($1,$2)", [id, e]);
}
await db.exec(`insert into admins values ('host@x.com','p1@x.com')`);

async function as(email, sql, params = []) {
  await db.exec("reset role");
  const claims = JSON.stringify({ sub: users[email], email });
  await db.query("select set_config('request.jwt.claims',$1,false), set_config('request.jwt.claim.sub',$2,false)", [claims, users[email]]);
  await db.exec("set role authenticated");
  try { return (await db.query(sql, params)).rows; }
  finally { await db.exec("reset role"); }
}
async function expectErr(label, p) {
  try { await p; console.log("FAIL (no error):", label); process.exitCode = 1; }
  catch (e) { console.log("ok error:", label, "→", e.message); }
}
function check(label, cond) { console.log(cond ? "ok:" : "FAIL:", label); if (!cond) process.exitCode = 1; }

// host adds guests
await as("host@x.com", `insert into participants(name,email) values ('P One','p1@x.com'),('P Two','p2@x.com'),('P Three','p3@x.com'),('P Four','p4@x.com'),('P Five','p5@x.com')`);
await db.query("update participants set invited_at = now() where email = 'p1@x.com'");
await db.query("update participants set invite_error = 'could not send' where email = 'p2@x.com'");
const inv = (await as("host@x.com", "select host_overview() o"))[0].o;
check("host sees invite status per guest", inv.find((r) => r.email === "p1@x.com").invited_at && inv.find((r) => r.email === "p2@x.com").invite_error === "could not send" && inv.find((r) => r.email === "p3@x.com").invited_at === null);
// someone who already signed in before being (re)added is linked straight away
const backId = crypto.randomUUID();
await db.query("insert into auth.users values ($1,'back@x.com', now())", [backId]);
const neverId = crypto.randomUUID();
await db.query("insert into auth.users values ($1,'never@x.com', null)", [neverId]);
await as("host@x.com", `insert into participants(name,email) values ('Back','back@x.com'),('Never','never@x.com')`);
const linked = (await db.query("select email, user_id from participants where email in ('back@x.com','never@x.com')")).rows;
check("re-added guest who signed in before shows as joined", linked.find((r) => r.email === "back@x.com").user_id === backId);
check("an account that never signed in is not treated as joined", linked.find((r) => r.email === "never@x.com").user_id === null);
await db.query("delete from participants where email in ('back@x.com','never@x.com')");
await expectErr("malformed email refused", as("host@x.com", "insert into participants(name,email) values ('X','jiahie，jh.low@x.com')"));
// removing a guest really removes them, so the draw can't include them
await as("host@x.com", `insert into participants(name,email) values ('Gone','gone@x.com')`);
check("player cannot remove guests", (await as("p2@x.com", "delete from participants where email='gone@x.com' returning id")).length === 0);
check("host removes a guest", (await as("host@x.com", "delete from participants where email='gone@x.com' returning id")).length === 1);
check("removed guest is gone", (await db.query("select 1 from participants where email='gone@x.com'")).rows.length === 0);
await expectErr("player cannot insert guests", as("p2@x.com", `insert into participants(name,email) values ('X','x@x.com')`));
check("player sees no guest list", (await as("p2@x.com", "select * from participants")).length === 0);
const st0 = (await as("p2@x.com", "select my_state() s"))[0].s;
check("p2 invited before draw, no santa", st0.invited && st0.santa === null);
const strangerSt = (await as("stranger@x.com", "select my_state() s"))[0].s;
check("stranger not invited", strangerSt.invited === false && strangerSt.is_admin === false);
const hostSt = (await as("host@x.com", "select my_state() s"))[0].s;
check("host account is admin, not a player", hostSt.is_admin === true && hostSt.invited === false);
await expectErr("uninvited account cannot read photo wall", as("stranger@x.com", "select wall_data()"));
check("invited account can read wall before joining", !!(await as("p3@x.com", "select wall_data() w"))[0].w);
check("host can read wall without joining", !!(await as("host@x.com", "select wall_data() w"))[0].w);

await db.exec("set role anon");
check("signed-out visitor can read the title", (await db.query("select event_title() t")).rows[0].t === "FindYourGift");
await expectErr("signed-out visitor cannot call anything else", db.query("select my_state()"));
await db.exec("reset role");

await expectErr("wish closed before draw", as("p2@x.com", "select save_wish('socks')"));

await expectErr("player cannot draw", as("p2@x.com", "select host_draw(false)"));
const n = (await as("host@x.com", "select host_draw(false) n"))[0].n;
check("draw count 5", n === 5);

// cycle check (superuser)
const asg = (await db.query("select santa_id, recipient_id from assignments")).rows;
const next = Object.fromEntries(asg.map((a) => [a.santa_id, a.recipient_id]));
let cur = asg[0].santa_id, steps = 0;
do { cur = next[cur]; steps++; } while (cur !== asg[0].santa_id && steps < 10);
check("single loop through all 5", steps === 5 && asg.every((a) => a.santa_id !== a.recipient_id));

for (const p of ["p1", "p2", "p3", "p4", "p5"]) await as(`${p}@x.com`, "select join_game()");
const s2 = (await as("p2@x.com", "select my_state() s"))[0].s;
check("p2 has number and santa target", s2.me.number >= 1 && s2.santa.recipient_number >= 1 && s2.santa.recipient_number !== s2.me.number);
check("hunter note hidden while hiding", s2.hunter.note === null);
check("my_state has no santa identity", !JSON.stringify(s2).includes("santa_id") && !JSON.stringify(s2.hunter).match(/P (One|Two|Three|Four|Five)/));
await expectErr("player cannot call checkin_code_for", as("p2@x.com", "select checkin_code_for(1)"));
await expectErr("player cannot read secret", as("p2@x.com", "select * from event_secret"));
await expectErr("player cannot touch assignments table", as("p2@x.com", "select * from assignments"));

// bulk tag printing
const tags = (await as("host@x.com", "select host_tags() t"))[0].t;
check("host gets one card per player, numbers and codes only", tags.length === 5 && tags.every((t) => Object.keys(t).sort().join() === "number,private_code,tag_code"));
check("private codes are 5 unambiguous characters", tags.every((t) => /^[A-HJKMNP-Z2-9]{5}$/.test(t.private_code)));
check("hunter does not see their private code before finding", s2.hunter.private_code === null);
check("santa sees the private code to stick on the gift", /^[A-Z2-9]{5}$/.test(s2.santa.private_code));
check("draw animation not seen yet", s2.me.draw_seen === false);
await as("p2@x.com", "select mark_draw_seen()");
check("draw animation remembered", (await as("p2@x.com", "select my_state() s"))[0].s.me.draw_seen === true);
await expectErr("player cannot list all tags", as("p2@x.com", "select host_tags()"));

// wishlist: only my Santa is shown what I wrote
await as("p2@x.com", "select save_wish('  warm socks  ')");
check("own wish saved and trimmed", (await as("p2@x.com", "select my_state() s"))[0].s.me.wish === "warm socks");
for (const p of ["p1", "p3", "p4", "p5"]) {
  const s = (await as(`${p}@x.com`, "select my_state() s"))[0].s;
  check(`wish visible to ${p} only if they are p2's Santa`, (s.santa.recipient_wish === "warm socks") === (s.santa.recipient_number === s2.me.number));
}
await expectErr("stranger cannot save a wish", as("stranger@x.com", "select save_wish('x')"));

// wish tree: every wish, never who wrote it
await as("p3@x.com", "select save_wish('a plant')");
const tree1 = (await as("p1@x.com", "select wish_tree() t"))[0].t;
check("tree shows every written wish", tree1.map((w) => w.wish).sort().join() === "a plant,warm socks");
check("tree items carry no name, number or participant id", tree1.every((w) => Object.keys(w).sort().join() === "id,mine,wish")
  && !JSON.stringify(tree1).match(/P (One|Two|Three|Four|Five)|@x\.com/));
const pids = (await db.query("select id::text from participants")).rows.map((r) => r.id);
check("tree ids are not participant ids", tree1.every((w) => !pids.includes(w.id)));
const tree2 = (await as("p2@x.com", "select wish_tree() t"))[0].t;
check("only the writer sees their wish marked as theirs", tree1.every((w) => !w.mine) && tree2.filter((w) => w.mine).map((w) => w.wish).join() === "warm socks");
check("tree ids differ per viewer", tree1.every((w) => !tree2.some((v) => v.id === w.id)));
check("tree order is stable between reads", JSON.stringify((await as("p1@x.com", "select wish_tree() t"))[0].t) === JSON.stringify(tree1));
await as("p3@x.com", "select save_wish('')");
check("a cleared wish leaves the tree", (await as("p1@x.com", "select wish_tree() t"))[0].t.length === 1);
await expectErr("stranger cannot read the wish tree", as("stranger@x.com", "select wish_tree()"));

// late joiner during hiding
await as("host@x.com", `insert into participants(name,email) values ('Late','late@x.com')`);
const lateId = (await db.query("select id from participants where email='late@x.com'")).rows[0].id;
const lateNum = (await as("host@x.com", "select host_insert_late($1) n", [lateId]))[0].n;
check("late joiner gets number 6", lateNum === 6);
await as("late@x.com", "select join_game()");
const asg2 = (await db.query("select santa_id, recipient_id from assignments")).rows;
const nx2 = Object.fromEntries(asg2.map((a) => [a.santa_id, a.recipient_id]));
cur = asg2[0].santa_id; steps = 0;
do { cur = nx2[cur]; steps++; } while (cur !== asg2[0].santa_id && steps < 10);
check("loop of 6 after late insert", steps === 6);

// Santa checklist ticks
await as("p2@x.com", "select set_task('bought', true)");
await as("p2@x.com", "select set_task('bought', true)");
await as("p2@x.com", "select set_task('at_tree', true)");
check("wall counts gifts under the tree", (await as("p1@x.com", "select wall_data() w"))[0].w.at_tree === 1);
await as("p2@x.com", "select set_task('at_tree', false)");
check("untick takes it off the count", (await as("p1@x.com", "select wall_data() w"))[0].w.at_tree === 0);
check("ticks are stored once and can be undone", JSON.stringify((await as("p2@x.com", "select my_state() s"))[0].s.santa.tasks) === '["bought"]');
check("host sees each Santa's ticks and wish", (await as("host@x.com", "select host_overview() o"))[0].o.some((r) => r.email === "p2@x.com" && r.tasks.includes("bought") && r.has_wish === true));
await expectErr("unknown step refused", as("p2@x.com", "select set_task('hacked', true)"));
await expectErr("stranger has no checklist", as("stranger@x.com", "select set_task('bought', true)"));
// clues: a draft can be partial, submitting needs everything
await as("p2@x.com", "select save_clues('half a note', null, null, null, false)");
const ov0 = (await as("host@x.com", "select host_overview() o"))[0].o;
check("host sees p2 has a draft", ov0.find((r) => r.email === "p2@x.com").clues === "draft" && ov0.find((r) => r.email === "p3@x.com").clues === "none");
check("draft does not count as hidden", (await as("p2@x.com", "select my_state() s"))[0].s.santa.hidden_at === null);
await expectErr("submit without hints", as("p2@x.com", "select save_clues('note', null, null, null, true)"));
await expectErr("submit without photo", as("p2@x.com", "select save_clues('note', 'h2', 'h3', null, true)"));
// everyone hides
for (const p of ["p1", "p2", "p3", "p4", "p5", "late"]) {
  const email = `${p}@x.com`;
  const path = `${users[email]}/spot.jpg`;
  await as(email, "insert into storage.objects(bucket_id,name) values ('spots',$1)", [path]);
  await as(email, "select save_clues($1,$2,$3,$4,true)", [`note from ${p}`, `h2 ${p}`, `h3 ${p}`, path]);
}
check("host sees everyone submitted", (await as("host@x.com", "select host_overview() o"))[0].o.every((r) => r.clues === "submitted"));
await expectErr("submitted clues stay complete", as("p2@x.com", "select save_clues('note', '', 'h3', null, false)"));
check("host cannot list or download other players' spot photos", (await as("host@x.com", "select * from storage.objects where bucket_id='spots'")).length === 0);
check("player can read own spot photo only", (await as("p2@x.com", "select * from storage.objects where bucket_id='spots'")).length === 1);
await expectErr("cannot attach another Santa's spot photo", as("p2@x.com", "select save_clues('note','h2','h3',$1,true)", [`${users['p3@x.com']}/spot.jpg`]));
await expectErr("cannot attach nonexistent spot photo", as("p2@x.com", "select save_clues('note','h2','h3',$1,true)", [`${users['p2@x.com']}/missing.jpg`]));
await expectErr("santa cannot unlock before the hunt", as("p2@x.com", "select santa_unlock_next()"));
await expectErr("chat closed before hunt", as("p2@x.com", "select send_message('hunter','hi')"));
await expectErr("nudge closed before hunt", as("p2@x.com", "select nudge_santa()"));
await expectErr("player cannot start hunt", as("p2@x.com", "select host_set_phase('hunting')"));
await as("host@x.com", "select host_set_phase('hunting')");
await expectErr("wish locked once the hunt starts", as("p2@x.com", "select save_wish('new idea')"));
const s2h = (await as("p2@x.com", "select my_state() s"))[0].s;
check("note visible in hunt", typeof s2h.hunter.note === "string" && s2h.hunter.note.startsWith("note from"));
check("hint2 locked at start", s2h.hunter.hint2 === null && s2h.hunter.level === 1);

// chat
await as("p2@x.com", "select send_message('hunter','is it upstairs?')");
await as("p2@x.com", "select send_message('santa','warmer')");
await as("p2@x.com", "select nudge_santa()");
await expectErr("nudge rate limit", as("p2@x.com", "select nudge_santa()"));
const p2msgs = await as("p2@x.com", "select * from messages");
check("p2 sees own 2 threads' new messages (3)", p2msgs.filter((m) => !m.body.startsWith("Change of plan:")).length === 3);
check("messages carry no sender id", !Object.keys(p2msgs[0]).some((k) => k.includes("sender") || k.includes("participant")));
const p4state = (await as("p4@x.com", "select my_state() s"))[0].s;
const p4msgs = await as("p4@x.com", "select * from messages");
check("p4 sees only threads they belong to", p4msgs.every((m) => [p4state.hunter.thread_id, p4state.santa.thread_id].includes(m.thread_id)));
check("host cannot read chats", (await as("host@x.com", "select * from messages")).length === 0);

// host rescue + spoiler shield
const p1num = (await db.query("select number from participants where email='p1@x.com'")).rows[0].number;
check("host may open their own gift's clues (the app warns first)", !!(await as("host@x.com", "select host_rescue($1) r", [p1num]))[0].r.note);
const r2 = (await as("host@x.com", "select host_rescue($1) r", [s2h.me.number]))[0].r;
check("rescue returns note for p2's gift", r2.note.startsWith("note from"));
check("rescue photo reference contains no uploader identity", r2.has_spot_photo && !!r2.photo_ref && !('spot_photo_path' in r2) && !Object.values(users).some((id) => JSON.stringify(r2).includes(id)));
await as("host@x.com", "select host_unlock_next($1)", [s2h.me.number]);
check("unlock next works", (await as("p2@x.com", "select my_state() s"))[0].s.hunter.level === 2);
await expectErr("photo hint locked at level 2", as("p2@x.com", "select my_hint_photo()"));
// p2's Santa opens hint 3 and then the photo
const p2santa = (await db.query("select s.email from assignments a join participants s on s.id=a.santa_id join participants r on r.id=a.recipient_id where r.email='p2@x.com'")).rows[0].email;
check("santa unlocks hint 3", (await as(p2santa, "select santa_unlock_next() l"))[0].l === 3);
check("santa reveals the photo", (await as(p2santa, "select santa_unlock_next() l"))[0].l === 4);
await expectErr("nothing left to unlock", as(p2santa, "select santa_unlock_next()"));
const s2photo = (await as("p2@x.com", "select my_state() s"))[0].s;
check("hunter sees photo hint flag", s2photo.hunter.level === 4 && s2photo.hunter.has_photo_hint === true);
check("hunter gets photo reference for own gift", (await as("p2@x.com", "select my_hint_photo() r"))[0].r === s2photo.hunter.thread_id);
await expectErr("other hunters' photos stay locked", as("p3@x.com", "select my_hint_photo()"));
await expectErr("host cannot go past the photo", as("host@x.com", "select host_unlock_next($1)", [s2h.me.number]));
// Rescue: one press opens everything up to the photo
const p3num = (await db.query("select number from participants where email='p3@x.com'")).rows[0].number;
check("p3 starts below the photo", (await as("p3@x.com", "select my_state() s"))[0].s.hunter.level < 4);
await as("host@x.com", "select host_rescue_reveal($1)", [p3num]);
const p3r = (await as("p3@x.com", "select my_state() s"))[0].s.hunter;
check("host rescue shows the photo at once", p3r.level === 4 && p3r.has_photo_hint === true);
await expectErr("rescue twice is refused", as("host@x.com", "select host_rescue_reveal($1)", [p3num]));
await as("host@x.com", "select host_rescue_reveal($1)", [p1num]);
check("host may rescue their own gift too", (await as("p1@x.com", "select my_state() s"))[0].s.hunter.has_photo_hint === true);
const p4santa = (await db.query("select s.email from assignments a join participants s on s.id=a.santa_id join participants r on r.id=a.recipient_id where r.email='p4@x.com'")).rows[0].email;
await as(p4santa, "select santa_rescue()");
check("santa rescue shows the photo at once", (await as("p4@x.com", "select my_state() s"))[0].s.hunter.has_photo_hint === true);
await as("host@x.com", "select host_send_hint($1,'try the kitchen')", [s2h.me.number]);

// found
const codes = (await db.query("select a.tag_code, p.email from assignments a join participants p on p.id=a.recipient_id")).rows;
const p2code = codes.find((c) => c.email === "p2@x.com").tag_code;
const otherCode = codes.find((c) => c.email === "p3@x.com").tag_code;
check("wrong tag → not_yours", (await as("p2@x.com", "select confirm_found($1) r", [otherCode]))[0].r === "not_yours");
check("junk tag → unknown", (await as("p2@x.com", "select confirm_found('NOPE-000') r"))[0].r === "unknown");
check("own tag lowercase → ok", (await as("p2@x.com", "select confirm_found($1) r", [p2code.toLowerCase()]))[0].r === "ok");
const p2priv = (await db.query("select a.private_code from assignments a join participants p on p.id=a.recipient_id where p.email='p2@x.com'")).rows[0].private_code;
check("finding the card reveals the private code", (await as("p2@x.com", "select my_state() s"))[0].s.hunter.private_code === p2priv);

// check-in
const myPriv = (await as("p2@x.com", "select my_state() s"))[0].s.hunter.private_code;
const p3Priv = (await db.query("select a.private_code from assignments a join participants p on p.id=a.recipient_id where p.email='p3@x.com'")).rows[0].private_code;
await expectErr("someone else's private code is refused", as("p2@x.com", "select check_in($1, null)", [p3Priv]));
await expectErr("empty code is refused", as("p2@x.com", "select check_in('', null)"));
await expectErr("p3 cannot check in before finding their card", as("p3@x.com", "select check_in($1, null)", [p3Priv]));
const code = { code: myPriv };
const ownCheckinPhoto = `${users['p2@x.com']}/photo.jpg`;
const foreignCheckinPhoto = `${users['p3@x.com']}/photo.jpg`;
await as("p2@x.com", "insert into storage.objects(bucket_id,name) values ('checkins',$1)", [ownCheckinPhoto]);
await as("p3@x.com", "insert into storage.objects(bucket_id,name) values ('checkins',$1)", [foreignCheckinPhoto]);
await expectErr("cannot use another player's checkin photo", as("p2@x.com", "select check_in($1,$2)", [code.code, foreignCheckinPhoto]));
await expectErr("cannot use nonexistent checkin photo", as("p2@x.com", "select check_in($1,$2)", [code.code, `${users['p2@x.com']}/missing.jpg`]));
await as("p2@x.com", "select check_in($1,$2)", [` ${code.code.toLowerCase()} `, ownCheckinPhoto]);
await as("p2@x.com", "select check_in($1,null)", [code.code]);
check("checkin retry without photo preserves uploaded photo", (await db.query("select checkin_photo_path from assignments where id=$1", [s2h.hunter.thread_id])).rows[0].checkin_photo_path === ownCheckinPhoto);
await as("p2@x.com", "select send_thanks('loved it')");
// gift photo wall: unboxing photos after checking in
const giftPath = `${users['p2@x.com']}/unbox.jpg`;
await as("p2@x.com", "insert into storage.objects(bucket_id,name) values ('gifts',$1)", [giftPath]);
await as("p2@x.com", "select add_gift_photo($1)", [giftPath]);
const p3gift = `${users['p3@x.com']}/unbox.jpg`;
await as("p3@x.com", "insert into storage.objects(bucket_id,name) values ('gifts',$1)", [p3gift]);
await expectErr("can't add gift photos before checking in", as("p3@x.com", "select add_gift_photo($1)", [p3gift]));
await expectErr("can't add someone else's photo", as("p2@x.com", "select add_gift_photo($1)", [p3gift]));
const gw = (await as("p3@x.com", "select wall_data() w"))[0].w;
check("gift photo wall shows the unboxing photo", gw.gift_photos.length === 1 && gw.gift_photos[0].photo === giftPath);
const all = (await as("host@x.com", "select host_all_photos() p"))[0].p;
check("host can list every photo", all.checkins.length === 1 && all.gifts.length === 1 && all.gifts[0].path === giftPath);
await expectErr("players cannot list every photo", as("p2@x.com", "select host_all_photos()"));
const wall = (await as("p3@x.com", "select wall_data() w"))[0].w;
check("wall shows 1 checked in", wall.checked_in === 1 && wall.recent.length === 1 && wall.recent[0].thanks === "loved it");
check("wall has no santa names", !JSON.stringify(wall).includes("santa_id"));
check("wall shows names but never numbers", !JSON.stringify([wall.recent, wall.gift_photos, wall.fastest]).includes('"number"'));
const p2wall = (await as("p2@x.com", "select wall_data() w"))[0].w;
check("wall marks only your own photos as mine", wall.recent[0].mine === false && p2wall.recent[0].mine === true && p2wall.gift_photos[0].mine === true);
// the wall lists every photo, however many there are, so your own never drops off the end
await db.exec("begin");
await db.exec(`insert into participants(name,email) select 'Extra '||i, 'extra'||i||'@x.com' from generate_series(1,20) i`);
await db.exec(`insert into assignments(santa_id,recipient_id,tag_code,private_code,checked_in_at,checkin_photo_path)
  select a.id, b.id, 'EXTRA-'||b.email, 'E'||b.email, now() + interval '1 hour', 'extra/'||b.email
    from (select id, row_number() over (order by email) n from participants where email like 'extra%') a
    join (select id, email, row_number() over (order by email) n from participants where email like 'extra%') b on b.n = a.n % 20 + 1`);
await db.exec("insert into gift_photos(participant_id,path,created_at) select p.id, 'extra/'||p.email||i, now() + interval '1 hour' from participants p, generate_series(1,5) i where p.email like 'extra%'");
const full = (await as("p2@x.com", "select wall_data() w"))[0].w;
check("wall lists every check-in and unboxing photo", full.recent.length === 21 && full.gift_photos.length === 101);
check("your own older photos stay on the wall", full.recent.at(-1).mine && full.recent.at(-1).photo === ownCheckinPhoto && full.gift_photos.at(-1).photo === giftPath);
await db.exec("rollback");
await expectErr("uninvited account cannot read populated wall", as("stranger@x.com", "select wall_data()"));
const santaOfP2 = (await db.query("select p.email from assignments a join participants p on p.id=a.santa_id join participants r on r.id=a.recipient_id where r.email='p2@x.com'")).rows[0].email;
const sSt = (await as(santaOfP2, "select my_state() s"))[0].s;
check("santa sees found + thanks", !!sSt.santa.checked_in_at && sSt.santa.thanks === "loved it");

// overview
const ov = (await as("host@x.com", "select host_overview() o"))[0].o;
check("overview 6 rows, is_me flags p1", ov.length === 6 && ov.find((r) => r.email === "p1@x.com").is_me === true);

// remove a no-show (p4) mid-game
const p4id = (await db.query("select id from participants where email='p4@x.com'")).rows[0].id;
const oldGift = (await db.query("select * from assignments where recipient_id=$1", [p4id])).rows[0];
const replacement = (await db.query("select p.email from assignments a join participants p on p.id=a.recipient_id where a.santa_id=$1", [p4id])).rows[0].email;
await db.query("update assignments set found_at=now(), checked_in_at=now(), checkin_photo_path='old/photo.jpg', thanks='old thanks', bonus_level=2 where id=$1", [oldGift.id]);
await as("p4@x.com", "select send_message('hunter','private old conversation')");
await as("host@x.com", "select host_remove_player($1)", [p4id]);
const reassigned = (await db.query("select * from assignments where id=$1", [oldGift.id])).rows[0];
check("reassignment clears old hunter progress and photo", reassigned.found_at === null && reassigned.checked_in_at === null && reassigned.checkin_photo_path === null && reassigned.thanks === null && reassigned.bonus_level === 0);
check("reassignment keeps physical gift and hiding note", reassigned.tag_code === oldGift.tag_code && reassigned.note === oldGift.note && Number(reassigned.hidden_at) === Number(oldGift.hidden_at));
const replacementMessages = await as(replacement, "select * from messages where thread_id=$1", [oldGift.id]);
check("replacement cannot read previous hunter conversation", replacementMessages.length === 1 && replacementMessages[0].role === "system");
const asg3 = (await db.query("select santa_id, recipient_id from assignments")).rows;
const nx3 = Object.fromEntries(asg3.map((a) => [a.santa_id, a.recipient_id]));
cur = asg3[0].santa_id; steps = 0;
do { cur = nx3[cur]; steps++; } while (cur !== asg3[0].santa_id && steps < 10);
check("loop of 5 after removal", steps === 5 && asg3.length === 5);

await as("host@x.com", "select host_set_phase('ended')");
await expectErr("chat closed after event ends", as("p2@x.com", "select send_message('hunter','after the end')"));
await expectErr("nudge closed after event ends", as("p2@x.com", "select nudge_santa()"));
await expectErr("checkin closed after event ends", as("p2@x.com", "select check_in($1,null)", [code.code]));
const startedBefore = (await db.query("select hunt_started_at from event")).rows[0].hunt_started_at;
await expectErr("player cannot reopen the hunt", as("p2@x.com", "select host_set_phase('hunting')"));
await as("host@x.com", "select host_set_phase('hunting')");
await as("p2@x.com", "select send_message('hunter','we are back')");
check("reopen keeps the original start time", Number((await db.query("select hunt_started_at from event")).rows[0].hunt_started_at) === Number(startedBefore));

await as("host@x.com", "select host_reset_game()");
check("reset clears", (await db.query("select count(*)::int c from assignments")).rows[0].c === 0 && (await db.query("select phase from event")).rows[0].phase === "setup");

check("reset clears wishes", (await db.query("select count(*)::int c from participants where wish is not null")).rows[0].c === 0);

// A late arrival must not gain access to the replaced hunter's conversation.
await as("host@x.com", "select host_draw(false)");
await db.exec("insert into messages(thread_id,role,body) select id,'hunter','previous hunter private message' from assignments");
await db.exec("update assignments set bonus_level=2 where id is not null");
await as("host@x.com", "insert into participants(name,email) values ('New arrival','stranger@x.com')");
const arrivalId = (await db.query("select id from participants where email='stranger@x.com'")).rows[0].id;
await as("host@x.com", "select host_insert_late($1)", [arrivalId]);
const arrivalState = (await as("stranger@x.com", "select my_state() s"))[0].s;
const arrivalMessages = await as("stranger@x.com", "select * from messages");
check("late arrival sees no previous hunter messages", arrivalMessages.length === 1 && arrivalMessages[0].role === "system");
check("late arrival starts with locked hints", arrivalState.hunter.level === 1);
await as("host@x.com", "select host_reset_game()");
console.log(process.exitCode ? "SOME CHECKS FAILED" : "ALL CHECKS PASSED");
