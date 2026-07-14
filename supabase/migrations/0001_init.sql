-- ハコ (夫婦の予定×思い出 PWA) 初期スキーマ
-- family-app-spec.md §5 (データモデル) / §7 (認証) 準拠。
-- - 全テーブル family_id ベース RLS (自分の所属 family の行のみ read/write)。
-- - users は Supabase Auth の user id と 1:1 (auth.uid() 連携)。
-- - 検索は pg_trgm + ILIKE 部分一致 (title / plan_note / memory_note / places.name 横断)。
-- - ハコは別テーブルにせず events に集約 (photos / places / reactions / tags をぶら下げる)。
--
-- 適用: supabase db push もしくは psql < 0001_init.sql
-- seed (families 1 + users 2) は supabase/seed.sql を参照。

-- ============================================================
-- 拡張
-- ============================================================
create extension if not exists pg_trgm;
create extension if not exists "pgcrypto"; -- gen_random_uuid()

-- ============================================================
-- テーブル
-- ============================================================

-- 将来の拡張用 (MVP では 1 レコードのみ)
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text
);

-- users.id = Supabase Auth の user id
create table if not exists public.users (
  id uuid primary key,
  family_id uuid not null references public.families(id) on delete cascade,
  display_name text,
  email text unique,
  color text -- カレンダー色分け用
);

-- 予定 = ハコ (同一エンティティ)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  participants text not null check (participants in ('both', 'me', 'partner')),
  recurrence text check (recurrence in ('weekly', 'monthly', 'yearly')), -- null 可
  reminder_minutes integer[] not null default '{}', -- 開始何分前に通知するか (複数可)
  plan_note text,   -- 計画メモ (行き方・予約リンク等)
  memory_note text, -- 思い出メモ (感想)
  cost integer,     -- かかった費用 (円)
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  storage_path text not null, -- R2 / Supabase Storage のパス
  thumbnail_path text,
  taken_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  url text,                  -- Google Maps / 食べログ等
  lat double precision,
  lng double precision
);

create table if not exists public.wishlist (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  url text,
  note text,
  converted_event_id uuid references public.events(id) on delete set null, -- 昇格済みなら参照
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid references public.users(id) on delete set null,
  emoji text,   -- スタンプ(絵文字)
  comment text, -- ひとことコメント
  created_at timestamptz not null default now(),
  -- emoji か comment のどちらか必須
  constraint reactions_emoji_or_comment_check
    check (emoji is not null or comment is not null)
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  name text not null,
  unique (family_id, name)
);

create table if not exists public.event_tags (
  event_id uuid not null references public.events(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (event_id, tag_id)
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  endpoint text not null,
  keys jsonb not null, -- p256dh / auth
  created_at timestamptz not null default now(),
  unique (endpoint)
);

-- ============================================================
-- インデックス
-- ============================================================

-- 検索用 GIN index (pg_trgm)。ILIKE 部分一致を高速化する。
create index if not exists idx_events_title_trgm
  on public.events using gin (title gin_trgm_ops);
create index if not exists idx_events_plan_note_trgm
  on public.events using gin (plan_note gin_trgm_ops);
create index if not exists idx_events_memory_note_trgm
  on public.events using gin (memory_note gin_trgm_ops);
create index if not exists idx_places_name_trgm
  on public.places using gin (name gin_trgm_ops);

-- 参照/絞り込み用の一般 index
create index if not exists idx_events_family_starts on public.events (family_id, starts_at);
create index if not exists idx_photos_event on public.photos (event_id);
create index if not exists idx_places_event on public.places (event_id);
create index if not exists idx_reactions_event on public.reactions (event_id);
create index if not exists idx_wishlist_family on public.wishlist (family_id);
create index if not exists idx_event_tags_tag on public.event_tags (tag_id);

-- ============================================================
-- RLS: family_id が自分の所属 family と一致する行のみ read/write
-- ============================================================

-- 現在ユーザーの family_id を返すヘルパー (RLS ポリシーから参照)。
create or replace function public.current_family_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.users where id = auth.uid();
$$;

alter table public.families           enable row level security;
alter table public.users              enable row level security;
alter table public.events             enable row level security;
alter table public.photos             enable row level security;
alter table public.places             enable row level security;
alter table public.wishlist           enable row level security;
alter table public.reactions          enable row level security;
alter table public.tags               enable row level security;
alter table public.event_tags         enable row level security;
alter table public.push_subscriptions enable row level security;

-- families: 自分の所属 family のみ参照可 (更新は管理者/サービスロールのみ)
drop policy if exists families_select on public.families;
create policy families_select on public.families
  for select using (id = public.current_family_id());

-- users: 同じ family のメンバーを参照可。自分の行のみ更新可。
drop policy if exists users_select on public.users;
create policy users_select on public.users
  for select using (family_id = public.current_family_id());
drop policy if exists users_update_self on public.users;
create policy users_update_self on public.users
  for update using (id = auth.uid()) with check (id = auth.uid());

-- events: family 一致で全操作
drop policy if exists events_all on public.events;
create policy events_all on public.events
  for all
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());

-- wishlist: family 一致で全操作
drop policy if exists wishlist_all on public.wishlist;
create policy wishlist_all on public.wishlist
  for all
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());

-- tags: family 一致で全操作
drop policy if exists tags_all on public.tags;
create policy tags_all on public.tags
  for all
  using (family_id = public.current_family_id())
  with check (family_id = public.current_family_id());

-- photos: 親 event の family を辿って一致判定
drop policy if exists photos_all on public.photos;
create policy photos_all on public.photos
  for all
  using (exists (
    select 1 from public.events e
    where e.id = photos.event_id and e.family_id = public.current_family_id()
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = photos.event_id and e.family_id = public.current_family_id()
  ));

-- places: 親 event の family を辿って一致判定
drop policy if exists places_all on public.places;
create policy places_all on public.places
  for all
  using (exists (
    select 1 from public.events e
    where e.id = places.event_id and e.family_id = public.current_family_id()
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = places.event_id and e.family_id = public.current_family_id()
  ));

-- reactions: 親 event の family を辿って一致判定
drop policy if exists reactions_all on public.reactions;
create policy reactions_all on public.reactions
  for all
  using (exists (
    select 1 from public.events e
    where e.id = reactions.event_id and e.family_id = public.current_family_id()
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = reactions.event_id and e.family_id = public.current_family_id()
  ));

-- event_tags: 親 event の family を辿って一致判定
drop policy if exists event_tags_all on public.event_tags;
create policy event_tags_all on public.event_tags
  for all
  using (exists (
    select 1 from public.events e
    where e.id = event_tags.event_id and e.family_id = public.current_family_id()
  ))
  with check (exists (
    select 1 from public.events e
    where e.id = event_tags.event_id and e.family_id = public.current_family_id()
  ));

-- push_subscriptions: 自分の購読のみ
drop policy if exists push_subscriptions_all on public.push_subscriptions;
create policy push_subscriptions_all on public.push_subscriptions
  for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
