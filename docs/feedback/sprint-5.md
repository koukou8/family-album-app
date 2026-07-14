# Sprint 5 評価結果

**判定:** 合格
**評価日:** 2026-07-09
**評価対象:** Sprint 5 - データ永続化 + Supabase 実装 + 認証
**評価方法:** `npm run build`(local/supabase 両方) + `npm test` + preview 実操作(永続化E2E) + 移行SQL/認証コードレビュー

## スコア

| 基準 | スコア | 閾値 | 判定 |
|------|--------|------|------|
| 機能完全性 | 5/5 | 4 | PASS |
| 動作安定性 | 5/5 | 4 | PASS |
| UI/UX品質 | 5/5 | 3 | PASS (UI変更なし・回帰なし) |
| エラーハンドリング | 4/5 | 3 | PASS |
| 回帰なし | 5/5 | 5 | PASS |

## テスト結果詳細

### 合格した項目
- **ビルド**: `npm run build`(local 既定)成功 / `DATA_BACKEND=supabase npm run build` 成功(supabase 実装が型的に DataStore を満たす。supabase 時は Dynamic レンダー)。
- **単体テスト**: `npm test` 30/30 pass(既存20 + allowlist5 + 永続5)。
- **JSON 永続 E2E(実アプリ)**: FABから「永続テスト予定」(7/10)を作成 → `/data/db.json` が 10→11件に書込 → **サーバー再起動(別プロセスで db.json 再読込)後もカレンダー7/10に残存**を確認。write→disk→read-after-restart の一連が動作。
- **移行SQL** `supabase/migrations/0001_init.sql`: 全10テーブル(families/users/events/photos/places/wishlist/reactions/tags/event_tags/push_subscriptions)、pg_trgm + GIN index(title/plan_note/memory_note/places.name)、**全テーブル RLS 有効** + `current_family_id()` ヘルパー(security definer) + family_id 一致ポリシー(子テーブルは親 event 辿り)、reactions の emoji/comment CHECK、participants/recurrence CHECK。`supabase/seed.sql` に families1+tags8+users2。**spec §5/§7 準拠**。
- **認証** `lib/auth.ts`: allowlist(taro/hana, 環境変数上書き可, case-insensitive 正規化)、`checkSignIn`(empty/not_allowed 分岐)、`getCurrentUser`(local=たろう固定 / supabase=セッション)。`middleware.ts`(supabase 時のみセッション更新)、`app/login/`。
- **回帰なし**: JSON バックエンドでもホーム(おかえりなさい/1年前=江ノ島/週予定/統計)・行きたい・カレンダー健在。コンソールエラーなし。DataStore IF シグネチャ無変更で Sprint1〜4 の actions/画面は無改修。
- `env.example`(DATA_BACKEND/ALLOWLIST_EMAILS/SUPABASE_*/VAPID_*/R2_*)、`scripts/seed-reset.mjs` + `npm run seed:reset`(db.json 削除→次回起動で seed 再生成)。

### 不合格の項目
- なし。

## バグ一覧
| # | 重要度 | 内容 | 再現手順 |
|---|--------|------|----------|
| - | - | なし | - |

## メモ / 申し送り
- `.env.example` はサンドボックスの `.env*` 書込拒否のため `env.example` 名で作成(内容は同等、`cp env.example .env.local` で使用)。運用上問題なし。
- 実 Supabase 接続テストは認証情報が無いため未実施(設計通り。migration/実装は準備済み、`DATA_BACKEND=supabase` + creds で flip 可能)。
- `seed:reset` は db.json 削除方式(次回起動で再生成)。Evaluator が初期状態に戻す用途に有効。

## Generator への指示
- 合格。Sprint 6(地図: Leaflet + OpenStreetMap — アルバムマップとハコ詳細の場所地図を実地図化。places に lat/lng を投入)へ進んでよい。
