-- ハコ シード: families 1 レコード + users 2 名 (たろう / はなこ)。
-- 適用: supabase db seed もしくは psql < seed.sql (0001_init.sql の後)。
--
-- 注意: users.id は Supabase Auth の user id と一致させる必要がある。
-- 運用フロー:
--   1. Supabase Auth で taro@example.com / hana@example.com を招待またはサインアップ
--      (allowlist によりこの2アドレスのみ許可)。
--   2. 発行された auth.users.id を下の :taro_id / :hana_id に差し込むか、
--      下部の「Auth 連携版」ブロックを使って email から自動解決する。
--
-- ここでは冪等に family を用意し、既に auth に居るユーザーを public.users へ紐付ける。

-- 固定 family id (アプリのシード FAMILY_ID='fam-1' に相当する運用上の1家族)
insert into public.families (id, name)
values ('00000000-0000-0000-0000-000000000001', 'たろう & はなこ')
on conflict (id) do nothing;

-- シードタグ (設定/絞り込み候補)
insert into public.tags (family_id, name)
select '00000000-0000-0000-0000-000000000001', t
from unnest(array['温泉','旅行','デート','ラーメン','帰省','夏','記念日','おでかけ']) as t
on conflict (family_id, name) do nothing;

-- ---- Auth 連携版: auth.users から email で解決して public.users を upsert ----
-- Supabase 上 (auth スキーマ参照可能な環境) で実行する。ローカル psql では auth.users が
-- 無ければこのブロックは 0 件になる (エラーにはならない)。
insert into public.users (id, family_id, display_name, email, color)
select au.id,
       '00000000-0000-0000-0000-000000000001',
       case au.email when 'taro@example.com' then 'たろう' else 'はなこ' end,
       au.email,
       case au.email when 'taro@example.com' then '#1a1a1a' else '#b0b0b0' end
from auth.users au
where au.email in ('taro@example.com', 'hana@example.com')
on conflict (id) do update
  set family_id = excluded.family_id,
      display_name = excluded.display_name,
      email = excluded.email,
      color = excluded.color;
