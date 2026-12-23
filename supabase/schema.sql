-- =====================================================================
-- FindYourGift · Supabase schema
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- It is safe to re-run: it drops and recreates the functions and policies.
--
-- Privacy model
--   * Players never read `assignments` directly. Everything goes through
--     SECURITY DEFINER functions that only return the caller's own data and
--     never return who is whose Santa.
--   * Chat rows carry an opaque thread id and a role (santa/hunter/host/system),
--     never a sender id.
--   * The host dashboard is built from host_* functions that show status by
--     number, never the Santa → hunter pairing.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- tables

create table if not exists public.event (
  id               int primary key default 1 check (id = 1),
  name             text not null default 'FindYourGift',
  area             text,                -- e.g. "3rd floor + lobby only"
  budget           text,                -- e.g. "Around RM50"
  phase            text not null default 'setup'
                   check (phase in ('setup', 'hiding', 'hunting', 'ended')),
  hunt_started_at  timestamptz,
  hint2_after_min  int not null default 15,
  hint3_after_min  int not null default 30,
  updated_at       timestamptz not null default now()
);
insert into public.event (id) values (1) on conflict do nothing;
-- Free text shown in the rules, e.g. "22/12/2026": when hiding-spot photos must be uploaded.
alter table public.event add column if not exists hide_by text;

-- Secret used to sign the rotating check-in QR. Nobody can select it.
create table if not exists public.event_secret (
  id      int primary key default 1 check (id = 1),
  secret  text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
insert into public.event_secret (id) values (1) on conflict do nothing;

-- Host accounts. `player_email` is the host's own player account, used by the
-- spoiler shield so the host dashboard never reveals the host's own gift.
create table if not exists public.admins (
  email         text primary key,
  player_email  text
);

create table if not exists public.participants (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text not null unique check (email = lower(email)),
  user_id    uuid unique references auth.users (id) on delete set null,
  number     int unique,
  joined_at  timestamptz,
  created_at timestamptz not null default now()
);
-- What this player would like to receive. Their Santa sees it next to their number;
-- everyone else reads it on the wish tree, with no name or number.
alter table public.participants add column if not exists wish text;
-- Set once the player has watched their draw animation, so it plays only once.
alter table public.participants add column if not exists draw_seen_at timestamptz;
-- Invitation email: when it last went out, and why the last attempt failed (null = fine).
alter table public.participants add column if not exists invited_at timestamptz;
alter table public.participants add column if not exists invite_error text;

-- One row per gift: santa → recipient. `id` is the opaque chat thread id.
create table if not exists public.assignments (
  id                 uuid primary key default gen_random_uuid(),
  santa_id           uuid not null unique references public.participants (id) on delete cascade,
  recipient_id       uuid not null unique references public.participants (id) on delete cascade,
  tag_code           text not null unique,
  note               text,
  hint2              text,
  hint3              text,
  spot_photo_path    text,
  hidden_at          timestamptz,
  bonus_level        int not null default 0,
  found_at           timestamptz,
  checked_in_at      timestamptz,
  checkin_photo_path text,
  thanks             text,
  created_at         timestamptz not null default now(),
  check (santa_id <> recipient_id)
);

create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  thread_id  uuid not null references public.assignments (id) on delete cascade,
  role       text not null check (role in ('santa', 'hunter', 'host', 'system')),
  body       text not null,
  created_at timestamptz not null default now()
);
create index if not exists messages_thread_idx on public.messages (thread_id, created_at);

-- Unboxing photos a player adds after claiming their gift: the gift photo wall.
create table if not exists public.gift_photos (
  id             bigint generated always as identity primary key,
  participant_id uuid not null references public.participants (id) on delete cascade,
  path           text not null unique,
  created_at     timestamptz not null default now()
);

-- tag_code is the PUBLIC code printed on the QR card the Santa hides.
-- private_code is printed on a sticker on the gift itself, which waits under the tree.
-- A hunter only learns their private code by finding and scanning their own card.
alter table public.assignments add column if not exists private_code text;
create unique index if not exists assignments_private_code_idx on public.assignments (private_code);
-- Santa checklist steps the app cannot see for itself, ticked by the Santa:
-- 'bought' gift bought, 'labeled' private code on the gift, 'printed' QR card printed, 'at_tree' gift under the tree.
alter table public.assignments add column if not exists tasks text[] not null default '{}';

-- ---------------------------------------------------------------- helpers

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create or replace function public.require_admin() returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Host only'; end if;
end $$;

create or replace function public.current_pid() returns uuid
language sql stable security definer set search_path = public as $$
  select id from participants where user_id = auth.uid();
$$;

create or replace function public.can_read_thread(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from assignments a
    where a.id = t and (a.santa_id = current_pid() or a.recipient_id = current_pid())
  );
$$;

-- Unlocked hint level for a gift right now: 1 note, 2 hint 2, 3 hint 3, 4 hiding-spot photo.
-- Time unlocks up to 3; the photo only opens when the Santa or the host gives a bonus level.
create or replace function public.hint_level(a public.assignments) returns int
language plpgsql stable security definer set search_path = public as $$
declare e event; mins numeric; lvl int := 1;
begin
  select * into e from event where id = 1;
  if e.hunt_started_at is null then return least(4, 1 + a.bonus_level); end if;
  mins := extract(epoch from (now() - e.hunt_started_at)) / 60;
  if mins >= e.hint2_after_min then lvl := 2; end if;
  if mins >= e.hint3_after_min then lvl := 3; end if;
  return least(4, lvl + a.bonus_level);
end $$;

create or replace function public.new_tag_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  words text[] := array['HOLLY','SNOW','TINSEL','COCOA','SLEIGH','MITTEN','CANDY','STAR',
                        'BELLS','GINGER','FROST','ELF','RIBBON','PINE','CAROL','JOLLY'];
  c text;
begin
  loop
    c := words[1 + floor(random() * array_length(words, 1))::int] || '-' ||
         lpad((floor(random() * 900) + 100)::int::text, 3, '0');
    exit when not exists (select 1 from assignments where tag_code = c);
  end loop;
  return c;
end $$;

-- 5 characters without look-alikes (no 0/O, 1/I/L).
create or replace function public.new_private_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..5 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from assignments where private_code = c);
  end loop;
  return c;
end $$;

create or replace function public.checkin_code_for(win bigint) returns text
language sql stable security definer set search_path = public, extensions as $$
  select upper(substr(encode(extensions.hmac(win::text, (select secret from event_secret where id = 1), 'sha256'), 'hex'), 1, 8));
$$;

-- ---------------------------------------------------------------- player API

-- Links the signed-in email to its row in the guest list (first login).
create or replace function public.join_game() returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update participants
     set user_id = auth.uid(), joined_at = coalesce(joined_at, now())
   where lower(email) = lower(auth.jwt() ->> 'email') and user_id is null;
  return current_pid() is not null;
end $$;

-- The only thing a signed-out visitor may read: the title on the login screen.
create or replace function public.event_title() returns text
language sql stable security definer set search_path = public as $$
  select name from event where id = 1;
$$;

create or replace function public.my_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me participants; e event; out_g assignments; in_g assignments;
  r_num int; r_wish text; lvl int; hunting boolean;
begin
  perform join_game();
  select * into e from event where id = 1;
  select * into me from participants where user_id = auth.uid();
  if me.id is null then
    return jsonb_build_object('invited', false, 'is_admin', is_admin(),
      'event', jsonb_build_object('name', e.name, 'phase', e.phase));
  end if;

  select * into out_g from assignments where santa_id = me.id;
  select * into in_g  from assignments where recipient_id = me.id;
  select number, wish into r_num, r_wish from participants where id = out_g.recipient_id;
  hunting := e.phase in ('hunting', 'ended');
  lvl := case when in_g.id is null then 1 else hint_level(in_g) end;

  return jsonb_build_object(
    'invited', true,
    'is_admin', is_admin(),
    'now', now(),
    'event', jsonb_build_object(
      'name', e.name, 'area', e.area, 'budget', e.budget, 'phase', e.phase,
      'hunt_started_at', e.hunt_started_at,
      'hint2_after_min', e.hint2_after_min, 'hint3_after_min', e.hint3_after_min,
      'hide_by', e.hide_by),
    'me', jsonb_build_object('name', me.name, 'number', me.number, 'wish', me.wish,
                             'draw_seen', me.draw_seen_at is not null),
    'santa', case when out_g.id is null then null else jsonb_build_object(
      'thread_id', out_g.id,
      'recipient_number', r_num,
      'recipient_wish', r_wish,
      'tag_code', out_g.tag_code,
      'private_code', out_g.private_code,
      'tasks', out_g.tasks,
      'note', out_g.note, 'hint2', out_g.hint2, 'hint3', out_g.hint3,
      'has_spot_photo', out_g.spot_photo_path is not null,
      'hidden_at', out_g.hidden_at,
      'hunter_level', hint_level(out_g),
      'found_at', out_g.found_at,
      'checked_in_at', out_g.checked_in_at,
      'thanks', out_g.thanks,
      'last_in', (select max(id) from messages where thread_id = out_g.id and role <> 'santa')) end,
    'hunter', case when in_g.id is null then null else jsonb_build_object(
      'thread_id', in_g.id,
      'level', lvl,
      'note',  case when hunting then in_g.note end,
      'hint2', case when hunting and lvl >= 2 then coalesce(in_g.hint2, '') end,
      'hint3', case when hunting and lvl >= 3 then coalesce(in_g.hint3, '') end,
      'has_photo_hint', hunting and lvl >= 4 and in_g.spot_photo_path is not null,
      'santa_ready', in_g.hidden_at is not null,
      'found_at', in_g.found_at,
      'private_code', case when in_g.found_at is not null then in_g.private_code end,
      'checked_in_at', in_g.checked_in_at,
      'thanks', in_g.thanks,
      'last_in', (select max(id) from messages where thread_id = in_g.id and role <> 'hunter')) end
  );
end $$;

-- Open from the draw until the hunt starts, while Santas are still shopping.
create or replace function public.save_wish(p_wish text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select phase from event where id = 1) <> 'hiding' then
    raise exception 'Wishes can only be changed between the draw and the hunt';
  end if;
  update participants set wish = nullif(left(trim(coalesce(p_wish, '')), 300), '')
   where id = current_pid();
  if not found then raise exception 'You are not on the guest list'; end if;
end $$;

-- The wish tree: every player's wish, for everyone in the game.
-- Never a name, number or participant id. `id` is a per-viewer hash, and the order is a
-- per-viewer shuffle that stays put between refreshes, so neither says whose wish it is.
create or replace function public.wish_tree() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := current_pid(); salt text;
begin
  if me is null then raise exception 'You are not on the guest list'; end if;
  if (select phase from event where id = 1) = 'setup' then return '[]'::jsonb; end if;
  salt := (select secret from event_secret where id = 1) || me::text;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', x.h, 'wish', x.wish, 'mine', x.mine) order by x.h)
      from (select md5(salt || p.id::text) as h, p.wish, p.id = me as mine
              from participants p
             where p.wish is not null and p.number is not null) x), '[]'::jsonb);
end $$;

drop function if exists public.save_hide(text, text, text, text);

-- The Santa's clues for their hunter. A draft may be incomplete; submitting means
-- "my QR card is hidden" and needs the note, both hints and a photo of the spot.
create or replace function public.save_clues(p_note text, p_hint2 text, p_hint3 text, p_spot_path text, p_submit boolean)
returns void language plpgsql security definer set search_path = public as $$
declare ph text; a assignments; sub boolean;
  n text := nullif(left(trim(coalesce(p_note, '')), 400), '');
  h2 text := nullif(left(trim(coalesce(p_hint2, '')), 300), '');
  h3 text := nullif(left(trim(coalesce(p_hint3, '')), 300), '');
begin
  select phase into ph from event where id = 1;
  if ph not in ('hiding', 'hunting') then raise exception 'Hiding is closed'; end if;
  select * into a from assignments where santa_id = current_pid();
  if a.id is null then raise exception 'You have no card to hide yet'; end if;
  if p_spot_path is not null and not exists (
    select 1 from storage.objects where bucket_id = 'spots' and name = p_spot_path
      and (storage.foldername(name))[1] = auth.uid()::text
  ) then raise exception 'Upload your own hiding-spot photo first'; end if;
  -- Once submitted, clues stay complete.
  sub := coalesce(p_submit, false) or a.hidden_at is not null;
  if sub then
    if n is null then raise exception 'Write the sticky note'; end if;
    if h2 is null or h3 is null then raise exception 'Write both backup hints'; end if;
    if coalesce(p_spot_path, a.spot_photo_path) is null then raise exception 'Add a photo of where you hid the card'; end if;
  end if;
  update assignments set note = n, hint2 = h2, hint3 = h3,
    spot_photo_path = coalesce(p_spot_path, spot_photo_path),
    hidden_at = case when sub then coalesce(hidden_at, now()) end
  where id = a.id;
end $$;

-- The Santa may open the next clue early, all the way to the photo.
create or replace function public.santa_unlock_next() returns int
language plpgsql security definer set search_path = public as $$
declare a assignments; lvl int;
begin
  if (select phase from event where id = 1) <> 'hunting' then raise exception 'The hunt is not running'; end if;
  select * into a from assignments where santa_id = current_pid();
  if a.id is null or a.hidden_at is null then raise exception 'Submit your clues first'; end if;
  if a.found_at is not null then raise exception 'Your hunter already found the card'; end if;
  lvl := hint_level(a);
  if lvl >= 4 then raise exception 'Everything is already unlocked'; end if;
  update assignments set bonus_level = bonus_level + 1 where id = a.id;
  insert into messages (thread_id, role, body)
  values (a.id, 'system', case when lvl + 1 = 4 then 'Your Santa revealed the photo of the hiding spot.'
                               else 'Your Santa unlocked hint ' || (lvl + 1) || '.' end);
  return lvl + 1;
end $$;

-- Hunter side: a reference to the hiding-spot photo once it has been unlocked.
create or replace function public.my_hint_photo() returns uuid
language plpgsql security definer set search_path = public as $$
declare a assignments;
begin
  if (select phase from event where id = 1) not in ('hunting', 'ended') then raise exception 'Not unlocked'; end if;
  select * into a from assignments where recipient_id = current_pid();
  if a.id is null or a.spot_photo_path is null or hint_level(a) < 4 then raise exception 'Not unlocked'; end if;
  return a.id;
end $$;

-- Tick or untick one of the Santa's own checklist steps.
create or replace function public.set_task(p_key text, p_done boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_key not in ('bought', 'labeled', 'printed', 'at_tree') then raise exception 'Unknown step'; end if;
  if (select phase from event where id = 1) not in ('hiding', 'hunting') then raise exception 'The checklist is closed'; end if;
  update assignments set tasks = case
      when p_done then (select array_agg(distinct k order by k) from unnest(tasks || p_key) k)
      else array_remove(tasks, p_key) end
   where santa_id = current_pid();
  if not found then raise exception 'You have no Santa job yet'; end if;
end $$;

create or replace function public.mark_draw_seen() returns void
language sql security definer set search_path = public as $$
  update participants set draw_seen_at = coalesce(draw_seen_at, now()) where user_id = auth.uid();
$$;

-- p_as: 'santa' (writing to the hunter you hid a gift for) or 'hunter' (to your own Santa)
create or replace function public.send_message(p_as text, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare t uuid; ph text;
begin
  select phase into ph from event where id = 1;
  if ph <> 'hunting' then raise exception 'Chat is only open during the hunt'; end if;
  if coalesce(trim(p_body), '') = '' then return; end if;
  if p_as = 'santa' then select id into t from assignments where santa_id = current_pid();
  elsif p_as = 'hunter' then select id into t from assignments where recipient_id = current_pid();
  else raise exception 'Bad role'; end if;
  if t is null then raise exception 'No chat for you yet'; end if;
  insert into messages (thread_id, role, body) values (t, p_as, left(trim(p_body), 500));
end $$;

create or replace function public.nudge_santa() returns void
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if (select phase from event where id = 1) <> 'hunting' then
    raise exception 'Nudges are only available during the hunt';
  end if;
  select id into t from assignments where recipient_id = current_pid();
  if t is null then raise exception 'No gift for you yet'; end if;
  if exists (select 1 from messages where thread_id = t and role = 'system'
             and body like 'Nudge%' and created_at > now() - interval '60 seconds') then
    raise exception 'You just nudged. Give your Santa a minute.';
  end if;
  insert into messages (thread_id, role, body) values (t, 'system', 'Nudge! Your hunter needs a clue.');
end $$;

-- Returns 'ok' | 'not_yours' | 'unknown'
create or replace function public.confirm_found(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(trim(coalesce(p_code, ''))); ph text;
begin
  select phase into ph from event where id = 1;
  if ph <> 'hunting' then raise exception 'The hunt is not running'; end if;
  update assignments set found_at = coalesce(found_at, now())
   where recipient_id = current_pid() and tag_code = c;
  if found then return 'ok'; end if;
  if exists (select 1 from assignments where tag_code = c) then return 'not_yours'; end if;
  return 'unknown';
end $$;

-- Checking in at the tree: the hunter types the private code from the sticky note on
-- the gift they picked up. It must be their own gift's code, and they must have found
-- their QR card first (that is where they learn the code).
create or replace function public.check_in(p_code text, p_photo_path text) returns void
language plpgsql security definer set search_path = public as $$
declare c text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')); a assignments;
begin
  if (select phase from event where id = 1) <> 'hunting' then
    raise exception 'Check-in is only open during the hunt';
  end if;
  if p_photo_path is not null and not exists (
    select 1 from storage.objects where bucket_id = 'checkins' and name = p_photo_path
      and (storage.foldername(name))[1] = auth.uid()::text
  ) then raise exception 'Upload your own check-in photo first'; end if;
  select * into a from assignments where recipient_id = current_pid();
  if a.id is null then raise exception 'You have no gift in this game'; end if;
  if a.found_at is null then raise exception 'Find and scan your QR card first'; end if;
  if c = '' then raise exception 'Type the private code from the sticky note on your gift'; end if;
  if c <> a.private_code then raise exception 'That code doesn''t match your gift. Check the sticky note again.'; end if;
  update assignments
     set checked_in_at = coalesce(checked_in_at, now()),
         checkin_photo_path = coalesce(p_photo_path, checkin_photo_path)
   where id = a.id;
end $$;

create or replace function public.send_thanks(p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare t uuid; b text := left(trim(coalesce(p_body, '')), 300);
begin
  if b = '' then return; end if;
  update assignments set thanks = b
   where recipient_id = current_pid() and checked_in_at is not null
  returning id into t;
  if t is null then raise exception 'Check in first'; end if;
  insert into messages (thread_id, role, body) values (t, 'hunter', 'Thank-you note: ' || b);
end $$;

-- Big screen and in-app progress. Shows hunters only, never their Santas.
create or replace function public.wall_data() returns jsonb
language plpgsql security definer set search_path = public as $$
declare e event;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not is_admin() and not exists (
    select 1 from participants where lower(email) = lower(auth.jwt() ->> 'email')
  ) then raise exception 'You are not on the guest list'; end if;
  select * into e from event where id = 1;
  return jsonb_build_object(
    'event', jsonb_build_object('name', e.name, 'phase', e.phase, 'hunt_started_at', e.hunt_started_at,
                                'hint2_after_min', e.hint2_after_min, 'hint3_after_min', e.hint3_after_min),
    'now', now(),
    'total', (select count(*) from assignments),
    'hidden', (select count(*) from assignments where hidden_at is not null),
    'found', (select count(*) from assignments where found_at is not null),
    'checked_in', (select count(*) from assignments where checked_in_at is not null),
    -- Santas tick "gift under the tree" themselves; the wish tree shows how many have.
    'at_tree', (select count(*) from assignments where 'at_tree' = any(tasks)),
    -- Every check-in and every unboxing photo, not just the newest: players browse them all.
    'recent', coalesce((
      select jsonb_agg(x order by x.checked_in_at desc) from (
        -- Names only, never numbers: a Santa knows their hunter's number, so name + number
        -- would tell them who they shopped for. `mine` lets a player spot their own photo.
        select p.name, p.user_id is not distinct from auth.uid() as mine,
               a.checked_in_at, a.checkin_photo_path as photo, a.thanks,
               extract(epoch from (a.found_at - e.hunt_started_at))::int as seconds
          from assignments a join participants p on p.id = a.recipient_id
         where a.checked_in_at is not null
         order by a.checked_in_at desc) x), '[]'::jsonb),
    'gift_photos', coalesce((
      select jsonb_agg(x order by x.created_at desc) from (
        select g.id, p.name, p.user_id is not distinct from auth.uid() as mine, g.path as photo, g.created_at
          from gift_photos g join participants p on p.id = g.participant_id
         order by g.created_at desc) x), '[]'::jsonb),
    'fastest', (
      select jsonb_build_object('name', p.name,
                                'seconds', extract(epoch from (a.found_at - e.hunt_started_at))::int)
        from assignments a join participants p on p.id = a.recipient_id
       where a.found_at is not null and e.hunt_started_at is not null
       order by a.found_at limit 1),
    'most_clues', (
      select jsonb_build_object('hunter_number', p.number, 'count', count(*))
        from messages m join assignments a on a.id = m.thread_id
        join participants p on p.id = a.recipient_id
       where m.role = 'santa'
       group by p.number order by count(*) desc limit 1)
  );
end $$;

-- ---------------------------------------------------------------- host API

create or replace function public.host_overview() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me_player text;
begin
  perform require_admin();
  select lower(player_email) into me_player from admins where lower(email) = lower(auth.jwt() ->> 'email');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'email', p.email, 'number', p.number,
      'joined', p.user_id is not null,
      'invited_at', p.invited_at, 'invite_error', p.invite_error, 'added_at', p.created_at,
      'is_me', lower(p.email) = me_player,
      -- their own hiding job (as Santa): none / draft / submitted (= card hidden)
      'hid_gift', out_g.hidden_at is not null,
      'tasks', coalesce(out_g.tasks, '{}'),
      'has_wish', p.wish is not null,
      'clues', case when out_g.id is null then null
                    when out_g.hidden_at is not null then 'submitted'
                    when coalesce(out_g.note, out_g.hint2, out_g.hint3, out_g.spot_photo_path) is not null then 'draft'
                    else 'none' end,
      -- the gift they are hunting for
      'has_gift', inc.id is not null,
      'gift_ready', inc.hidden_at is not null,
      'level', case when inc.id is null then null else hint_level(inc) end,
      'found_at', inc.found_at,
      'checked_in_at', inc.checked_in_at,
      'checkin_photo', inc.checkin_photo_path
    ) order by p.number nulls last, p.created_at)
    from participants p
    left join assignments inc on inc.recipient_id = p.id
    left join assignments out_g on out_g.santa_id = p.id), '[]'::jsonb);
end $$;

create or replace function public.host_draw(p_only_joined boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; n int; i int;
begin
  perform require_admin();
  if (select phase from event where id = 1) <> 'setup' then raise exception 'Already drawn. Reset the game first.'; end if;
  if p_only_joined then
    delete from participants where user_id is null;
  end if;
  select array_agg(id order by random()) into ids from participants;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then raise exception 'You need at least 3 players'; end if;

  delete from assignments where id is not null;  -- Supabase requires a WHERE clause
  update participants set number = null, draw_seen_at = null where id is not null;
  update participants p set number = s.num
    from (select id, row_number() over (order by random()) as num from participants) s
   where p.id = s.id;
  -- One big loop: ids[1] → ids[2] → … → ids[n] → ids[1]. No self-gifts, no swaps.
  for i in 1..n loop
    insert into assignments (santa_id, recipient_id, tag_code, private_code)
    values (ids[i], ids[(i % n) + 1], new_tag_code(), new_private_code());
  end loop;
  update event set phase = 'hiding', hunt_started_at = null, updated_at = now() where id = 1;
  return n;
end $$;

create or replace function public.host_set_phase(p_phase text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  if p_phase not in ('hiding', 'hunting', 'ended') then raise exception 'Bad phase'; end if;
  if not exists (select 1 from assignments) then raise exception 'Run the draw first'; end if;
  update event set phase = p_phase,
         hunt_started_at = case when p_phase = 'hunting' then coalesce(hunt_started_at, now()) else hunt_started_at end,
         updated_at = now()
   where id = 1;
end $$;

create or replace function public.host_reset_game() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  delete from messages where id is not null;  -- Supabase requires a WHERE clause
  delete from gift_photos where id is not null;  -- Supabase requires a WHERE clause
  delete from assignments where id is not null;  -- Supabase requires a WHERE clause
  update participants set number = null, wish = null, draw_seen_at = null where id is not null;
  update event set phase = 'setup', hunt_started_at = null, updated_at = now() where id = 1;
end $$;

-- Every QR card and gift sticker for bulk printing: recipient number and codes, never the Santa.
create or replace function public.host_tags() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('number', p.number, 'tag_code', a.tag_code, 'private_code', a.private_code) order by p.number)
    from assignments a join participants p on p.id = a.recipient_id), '[]'::jsonb);
end $$;

-- Rescue data for the gift a given number is hunting (the app warns the host before opening their own).
create or replace function public.host_rescue(p_number int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a assignments; p participants; me_player text;
begin
  perform require_admin();
  select * into p from participants where number = p_number;
  if p.id is null then raise exception 'No player #%', p_number; end if;
  -- The host may open their own gift's clues too; the app warns them first.
  select * into a from assignments where recipient_id = p.id;
  return jsonb_build_object('number', p_number, 'name', p.name, 'tag_code', a.tag_code, 'private_code', a.private_code,
    'submitted', a.hidden_at is not null,
    'note', a.note, 'hint2', a.hint2, 'hint3', a.hint3, 'has_spot_photo', a.spot_photo_path is not null,
    'photo_ref', case when a.spot_photo_path is not null then a.id end,
    'level', hint_level(a), 'found_at', a.found_at);
end $$;

create or replace function public.host_send_hint(p_number int, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  perform require_admin();
  select a.id into t from assignments a join participants p on p.id = a.recipient_id where p.number = p_number;
  if t is null then raise exception 'No gift for #%', p_number; end if;
  insert into messages (thread_id, role, body) values (t, 'host', left(trim(p_body), 500));
end $$;

create or replace function public.host_unlock_next(p_number int) returns void
language plpgsql security definer set search_path = public as $$
declare g assignments; lvl int;
begin
  perform require_admin();
  select a.* into g from assignments a join participants p on p.id = a.recipient_id where p.number = p_number;
  if g.id is null then raise exception 'No gift for #%', p_number; end if;
  lvl := hint_level(g);
  if lvl >= 4 then raise exception 'Everything is already unlocked'; end if;
  if lvl + 1 = 4 and g.spot_photo_path is null then raise exception 'Their Santa has not added a photo yet'; end if;
  update assignments set bonus_level = bonus_level + 1 where id = g.id;
  insert into messages (thread_id, role, body)
  values (g.id, 'system', case when lvl + 1 = 4 then 'The host revealed the photo of the hiding spot.'
                               else 'The host unlocked hint ' || (lvl + 1) || '.' end);
end $$;

create or replace function public.host_mark(p_number int, p_what text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  update assignments a set
    found_at = case when p_what in ('found', 'checkin') then coalesce(found_at, now()) else found_at end,
    checked_in_at = case when p_what = 'checkin' then coalesce(checked_in_at, now()) else checked_in_at end
  from participants p where p.id = a.recipient_id and p.number = p_number;
end $$;

-- Take a no-show out of the loop: A → X → B becomes A → B.
create or replace function public.host_remove_player(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a_in assignments; a_out assignments; b_num int;
begin
  perform require_admin();
  select * into a_in  from assignments where recipient_id = p_id;
  select * into a_out from assignments where santa_id = p_id;
  if a_in.id is not null and a_out.id is not null then
    if a_in.santa_id = a_out.recipient_id then
      raise exception 'Too few players left in the loop to remove this one';
    end if;
    delete from assignments where id = a_out.id;
    -- The physical gift stays, but the new hunter must not inherit the previous
    -- hunter's conversation, check-in photo, progress or thank-you note.
    delete from messages where thread_id = a_in.id;
    update assignments set recipient_id = a_out.recipient_id,
      found_at = null, checked_in_at = null, checkin_photo_path = null,
      thanks = null, bonus_level = 0
    where id = a_in.id;
    select number into b_num from participants where id = a_out.recipient_id;
    insert into messages (thread_id, role, body)
    values (a_in.id, 'system', 'Change of plan: your hunter is now #' || lpad(b_num::text, 2, '0')
            || '. Please reprint your QR card from the Hide tab. Your codes stay the same.');
  end if;
  delete from participants where id = p_id;
end $$;

-- Add someone who joined after the draw (only while hiding): A → B becomes A → X → B.
create or replace function public.host_insert_late(p_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare a assignments; new_num int;
begin
  perform require_admin();
  if (select phase from event where id = 1) <> 'hiding' then raise exception 'Late players can only be added while hiding'; end if;
  if exists (select 1 from assignments where santa_id = p_id or recipient_id = p_id) then raise exception 'Already in the loop'; end if;
  -- Prefer a Santa who hasn't hidden their gift yet, so relabelling is painless.
  select * into a from assignments where hidden_at is null order by random() limit 1;
  if a.id is null then select * into a from assignments order by random() limit 1; end if;
  if a.id is null then raise exception 'Run the draw first'; end if;
  select coalesce(max(number), 0) + 1 into new_num from participants;
  update participants set number = new_num where id = p_id;
  delete from messages where thread_id = a.id;
  update assignments set recipient_id = p_id,                          -- A → X
    found_at = null, checked_in_at = null, checkin_photo_path = null,
    thanks = null, bonus_level = 0
  where id = a.id;
  insert into assignments (santa_id, recipient_id, tag_code, private_code)
  values (p_id, a.recipient_id, new_tag_code(), new_private_code());                         -- X → B
  insert into messages (thread_id, role, body)
  values (a.id, 'system', 'Change of plan: your hunter is now #' || lpad(new_num::text, 2, '0')
          || '. Please reprint your QR card from the Hide tab. Your codes stay the same.');
  return new_num;
end $$;

create or replace function public.host_checkin_code() returns jsonb
language plpgsql security definer set search_path = public as $$
declare ep numeric := extract(epoch from now()); win bigint := floor(ep / 30);
begin
  perform require_admin();
  return jsonb_build_object('code', checkin_code_for(win), 'seconds_left', 30 - floor(ep - win * 30)::int);
end $$;

-- Rescue: open everything, up to the photo of the hiding spot, in one go.
create or replace function public.rescue_gift(a assignments, who text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if a.id is null then raise exception 'No gift found'; end if;
  if a.spot_photo_path is null then raise exception 'There is no photo of the hiding spot yet'; end if;
  if a.found_at is not null then raise exception 'The QR code has already been found'; end if;
  if hint_level(a) >= 4 then raise exception 'The photo is already showing'; end if;
  update assignments set bonus_level = 3 where id = a.id;
  insert into messages (thread_id, role, body)
  values (a.id, 'system', 'Rescue! ' || who || ' revealed the photo of the hiding spot.');
end $$;

create or replace function public.santa_rescue() returns void
language plpgsql security definer set search_path = public as $$
declare a assignments;
begin
  if (select phase from event where id = 1) <> 'hunting' then raise exception 'The hunt is not running'; end if;
  select * into a from assignments where santa_id = current_pid();
  perform rescue_gift(a, 'Your Santa');
end $$;

create or replace function public.host_rescue_reveal(p_number int) returns void
language plpgsql security definer set search_path = public as $$
declare a assignments; p participants; me_player text;
begin
  perform require_admin();
  if (select phase from event where id = 1) <> 'hunting' then raise exception 'The hunt is not running'; end if;
  select * into p from participants where number = p_number;
  if p.id is null then raise exception 'No player #%', p_number; end if;
  -- The host may open their own gift's clues too; the app warns them first.
  select * into a from assignments where recipient_id = p.id;
  perform rescue_gift(a, 'The host');
end $$;

-- Every photo for the host's "download all": check-ins and unboxing photos, with whose they are.
create or replace function public.host_all_photos() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform require_admin();
  return jsonb_build_object(
    'checkins', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'number', p.number, 'path', a.checkin_photo_path) order by p.number)
                 from assignments a join participants p on p.id = a.recipient_id where a.checkin_photo_path is not null), '[]'::jsonb),
    'gifts', coalesce((select jsonb_agg(jsonb_build_object('name', p.name, 'number', p.number, 'path', g.path) order by p.number, g.created_at)
              from gift_photos g join participants p on p.id = g.participant_id), '[]'::jsonb));
end $$;

-- Unboxing photos: only after checking in, only your own upload, at most 10 each.
create or replace function public.add_gift_photo(p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := current_pid();
begin
  if me is null then raise exception 'You are not on the guest list'; end if;
  if not exists (select 1 from assignments where recipient_id = me and checked_in_at is not null) then
    raise exception 'Check in at the tree first';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id = 'gifts' and name = p_path
      and (storage.foldername(name))[1] = auth.uid()::text
  ) then raise exception 'Upload your own photo first'; end if;
  if (select count(*) from gift_photos where participant_id = me) >= 10 then
    raise exception 'You can add up to 10 photos';
  end if;
  insert into gift_photos (participant_id, path) values (me, p_path) on conflict (path) do nothing;
end $$;

-- Plain ASCII emails only (stops "name，email" pasted as one address). NOT VALID keeps any
-- older rows; the host can remove a bad one from the Players tab.
do $$ begin
  alter table public.participants add constraint participants_email_format
    check (email ~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$') not valid;
exception when duplicate_object then null; end $$;

-- A guest added (or re-added) after they already signed in is linked to that account
-- straight away, so they show as joined and don't need an invitation.
create or replace function public.link_existing_account() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is null then
    select u.id into new.user_id from auth.users u
     where lower(u.email) = lower(new.email) and u.last_sign_in_at is not null
       and not exists (select 1 from participants p where p.user_id = u.id)
     limit 1;
    if new.user_id is not null then new.joined_at := coalesce(new.joined_at, now()); end if;
  end if;
  return new;
end $$;
drop trigger if exists participants_link_account on public.participants;
create trigger participants_link_account before insert on public.participants
  for each row execute function public.link_existing_account();

-- Guests already on the list who have signed in before get linked now.
update public.participants p set user_id = u.id, joined_at = coalesce(p.joined_at, now())
  from auth.users u
 where p.user_id is null and lower(u.email) = lower(p.email) and u.last_sign_in_at is not null
   and not exists (select 1 from public.participants q where q.user_id = u.id);

-- Games drawn before private codes existed get one now.
update public.assignments set private_code = public.new_private_code() where private_code is null;

-- ---------------------------------------------------------------- RLS

alter table public.event        enable row level security;
alter table public.event_secret enable row level security;
alter table public.admins       enable row level security;
alter table public.participants enable row level security;
alter table public.assignments  enable row level security;
alter table public.messages     enable row level security;
alter table public.gift_photos  enable row level security;

drop policy if exists "event readable" on public.event;
create policy "event readable" on public.event for select to authenticated using (true);
drop policy if exists "host edits event" on public.event;
create policy "host edits event" on public.event for update to authenticated using (is_admin()) with check (is_admin());

drop policy if exists "host manages guests" on public.participants;
create policy "host manages guests" on public.participants for all to authenticated
  using (is_admin()) with check (is_admin());

drop policy if exists "read own threads" on public.messages;
create policy "read own threads" on public.messages for select to authenticated
  using (can_read_thread(thread_id));

-- assignments, admins, event_secret: no policies on purpose (functions only).
revoke all on public.assignments, public.admins, public.event_secret, public.gift_photos from anon, authenticated;

-- ---------------------------------------------------------------- grants

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.my_state(), public.join_game(), public.save_wish(text), public.wish_tree(), public.save_clues(text, text, text, text, boolean),
  public.santa_unlock_next(), public.my_hint_photo(), public.mark_draw_seen(), public.set_task(text, boolean),
  public.send_message(text, text), public.nudge_santa(), public.confirm_found(text),
  public.check_in(text, text), public.send_thanks(text), public.wall_data(),
  public.is_admin(), public.can_read_thread(uuid),
  public.host_overview(), public.host_draw(boolean), public.host_set_phase(text),
  public.host_reset_game(), public.host_rescue(int), public.host_send_hint(int, text),
  public.host_unlock_next(int), public.host_mark(int, text), public.host_remove_player(uuid),
  public.host_insert_late(uuid), public.host_checkin_code(), public.host_tags(),
  public.santa_rescue(), public.host_rescue_reveal(int), public.add_gift_photo(text), public.host_all_photos()
to authenticated;

grant execute on function public.event_title() to anon, authenticated;

-- Supabase grants every new function to `authenticated` by default.
-- These helpers must only run inside the functions above.
revoke execute on function
  public.checkin_code_for(bigint), public.new_tag_code(), public.new_private_code(), public.current_pid(),
  public.link_existing_account(), public.rescue_gift(public.assignments, text),
  public.require_admin(), public.hint_level(public.assignments)
from authenticated, anon, public;

-- ---------------------------------------------------------------- realtime

do $$ begin
  begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.event;    exception when duplicate_object then null; end;
end $$;

-- ---------------------------------------------------------------- storage

insert into storage.buckets (id, name, public) values ('spots', 'spots', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('checkins', 'checkins', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('gifts', 'gifts', true) on conflict (id) do nothing;

drop policy if exists "upload own spot photo" on storage.objects;
create policy "upload own spot photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'spots' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "host reads spot photos" on storage.objects;
drop policy if exists "read own spot photos" on storage.objects;
create policy "read own spot photos" on storage.objects for select to authenticated
  using (bucket_id = 'spots' and (storage.foldername(name))[1] = auth.uid()::text);
-- Host rescue photos go through /api/rescue-photo, which checks the spoiler
-- shield and streams the image without exposing its uploader's path or ID.
drop policy if exists "upload own checkin photo" on storage.objects;
create policy "upload own checkin photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'checkins' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- your host account
-- Replace with your own addresses, then run just these lines:
-- insert into public.admins (email, player_email)
-- values ('host-account@example.com', 'your-player-email@example.com')
-- on conflict (email) do update set player_email = excluded.player_email;

drop policy if exists "upload own gift photo" on storage.objects;
create policy "upload own gift photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'gifts' and (storage.foldername(name))[1] = auth.uid()::text);
