# ハコ デプロイ手順（Vercel + Supabase + Cloudflare R2）

夫婦2人が各自のスマホから使う本番運用の手順です。所要 30〜60分。すべて**無料枠**で収まります。

## 全体像

| 役割 | サービス | 使うもの |
|---|---|---|
| ホスティング + Cron | **Vercel** | GitHub連携で自動デプロイ、`vercel.json` の Cron |
| DB + 認証 | **Supabase** | PostgreSQL(RLS) + Auth(Magic Link) |
| 画像ストレージ | **Cloudflare R2** | S3互換オブジェクトストレージ（egress無料） |
| Web Push | VAPID（自前生成） | 予定リマインド・「◯年前の今日」 |

本番は **`DATA_BACKEND=supabase`** で動かします（`local` はJSONファイル永続なのでサーバーレスでは使えません）。

> ⚠️ アカウント作成・シークレット入力・カード登録などは**あなた自身**が行ってください（このガイドは手順の提示です）。パスワードやトークンは信頼できないソースに貼らないこと。

---

## Step 0. リポジトリを GitHub に上げる

```bash
cd /Users/koukiyoshida/development/family-album-app
git init
git add -A
git commit -m "ハコ v0.2"
# GitHub で空のプライベートリポジトリを作成し、その URL を使う
git remote add origin git@github.com:<あなた>/hako.git
git branch -M main
git push -u origin main
```
`.gitignore` 済みなので `node_modules` / `.env*` / `env.local` / `data/*.json` / `public/uploads/*` は上がりません（秘密情報は commit されない）。

---

## Step 1. Supabase プロジェクト

### 1-1. プロジェクト作成
1. https://supabase.com でプロジェクト作成（リージョンは Tokyo 推奨）。
2. **Project Settings → API** で以下を控える：
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY`（**サーバー専用・秘密**）

### 1-2. スキーマ適用（RLS・pg_trgm 込み）
Supabase ダッシュボードの **SQL Editor** で、リポジトリの以下を順に貼って実行：
1. `supabase/migrations/0001_init.sql`（全テーブル + RLS + pg_trgm + 制約）
2. `supabase/seed.sql`（family 1件 + タグ8件。users はログイン時に自動作成されるのでこの時点では0件でOK）

> CLI 派なら: `npx supabase link --project-ref <ref>` → `npx supabase db push`。

### 1-3. Auth 設定（Magic Link）
1. **Authentication → Providers → Email** を有効化。「Confirm email」はオン（Magic Link を使う）。パスワードは使いません。
2. **Authentication → URL Configuration**：
   - `Site URL` = 本番URL（例 `https://hako.vercel.app`）。Vercel デプロイ後に確定するので、後で戻って設定してもOK。
   - `Redirect URLs` に **`https://<本番URL>/auth/callback`** を追加（ローカル検証用に `http://localhost:4321/auth/callback` も足してよい）。
3. **allowlist は2アドレスのみ**：このアプリは `ALLOWLIST_EMAILS`（既定 `taro@example.com,hana@example.com`）で入場を絞ります。**実際の2人のメールアドレスに変更**してください（下の env で設定）。allowlist 外はログイン時に弾かれます。
   - 参考：Supabase 側でも Authentication → Providers → Email の「Allow new users to sign up」をオフにし、**Authentication → Users** で2人を手動 Invite すると二重に安全です（任意）。

> ✅ ログイン時、初回に `/auth/callback` が `public.users` にあなたの行（同じ family_id）を自動作成するので、手動での users 挿入は不要です。夫婦2人は同じ family を共有し、互いの予定・思い出が見えます。

---

## Step 2. Cloudflare R2（画像）

1. Cloudflare ダッシュボード → **R2** → バケット作成（例 `hako-photos`）。
2. **R2 → Manage R2 API Tokens** で **Account API token**（Object Read & Write）を発行し控える：
   - Account ID → `R2_ACCOUNT_ID`
   - Access Key ID → `R2_ACCESS_KEY_ID`
   - Secret Access Key → `R2_SECRET_ACCESS_KEY`
   - バケット名 → `R2_BUCKET`（例 `hako-photos`）
3. **公開配信URL**（`R2_PUBLIC_BASE_URL`）：
   - 簡単なのは R2 バケットの **Settings → Public access → r2.dev サブドメインを有効化** → `https://pub-xxxx.r2.dev` を控える。
   - 独自ドメインを使うなら Custom Domain を設定し、そのURL。
   - ※ 画像URLがそのまま見えてよいプライベート用途なので r2.dev で十分。より厳密にするなら非公開のまま署名URL配信も可（`R2_PUBLIC_BASE_URL` 未設定で署名URLを返す実装）。

> 画像は端末側で長辺2000pxにリサイズ後アップロードされ、Vercelを通ってR2に保存されます（4.5MB上限の心配は実質なし）。

---

## Step 3. VAPID 鍵（Web Push）

ローカルで生成：
```bash
npm run gen:vapid          # 公開鍵/秘密鍵を表示
```
出力の3つを控える：
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`（公開鍵・クライアントに供給）
- `VAPID_PRIVATE_KEY`（秘密・サーバー専用）
- `VAPID_SUBJECT`（`mailto:あなたのメール`）

---

## Step 4. Vercel デプロイ

1. https://vercel.com で **Add New → Project → GitHub の hako リポジトリを Import**。フレームワークは Next.js が自動検出。ビルド設定は既定でOK。
2. **Environment Variables**（Production・Preview 両方に設定）に以下を投入：

| 変数 | 値 | 備考 |
|---|---|---|
| `DATA_BACKEND` | `supabase` | **これで本番モードに** |
| `ALLOWLIST_EMAILS` | `you@example.com,partner@example.com` | **実際の2アドレス** |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key | |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service_role key | 🔒 秘密 |
| `APP_URL` | `https://<本番URL>` | callback / 通知遷移に使用（末尾スラッシュ無し） |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID 公開鍵 | |
| `VAPID_PRIVATE_KEY` | VAPID 秘密鍵 | 🔒 秘密 |
| `VAPID_SUBJECT` | `mailto:you@example.com` | |
| `CRON_SECRET` | 任意のランダム文字列 | Cron 保護。Vercel が Bearer で送る |
| `R2_ACCOUNT_ID` | Cloudflare Account ID | |
| `R2_ACCESS_KEY_ID` | R2 Access Key ID | 🔒 |
| `R2_SECRET_ACCESS_KEY` | R2 Secret | 🔒 |
| `R2_BUCKET` | `hako-photos` | |
| `R2_PUBLIC_BASE_URL` | `https://pub-xxxx.r2.dev` | |

3. **Deploy**。完了後に本番URL（例 `https://hako.vercel.app`）が確定します。
4. **確定した本番URLを戻って設定**：
   - Vercel の `APP_URL` を本番URLに（未設定でもヘッダから復元しますが明示推奨）。
   - **Supabase の Site URL / Redirect URLs**（Step 1-3）に本番URL / `…/auth/callback` を登録。
   - 必要なら Redeploy。

> `vercel.json` に Cron（`/api/cron` を毎日 23:00 UTC = 08:00 JST）が定義済みなので、Vercel が自動で毎朝バッチを叩きます（`CRON_SECRET` を設定していれば Vercel が Authorization ヘッダで保護）。

---

## Step 5. 動作確認

1. 本番URLを開く → **未ログインなら `/login` にリダイレクト**される。
2. 2人それぞれのメールを入力 →「ログインリンクを送る」→ 届いたメールのリンクを開く → `/auth/callback` 経由でホームへ。
3. **予定作成 / ハコ詳細 / 写真アップロード / 行きたい / アルバム地図 / 費用**が動くことを確認。写真は R2 に保存され URL 配信される。
4. **スマホで PWA 化**：Safari(iOS)/Chrome(Android) で本番URLを開き「ホーム画面に追加」。iOS の Web Push は**ホーム画面に追加した PWA でのみ**動作（iOS 16.4+）。
5. **通知**：設定 → Push通知 をオン（通知を許可）。動作テストは Cron を手動で叩く：
   ```
   https://<本番URL>/api/cron?key=<CRON_SECRET>&now=2026-07-20T08:00:00+09:00
   ```
   → 対象（リマインド / ◯年前）のJSONが返り、購読済みなら通知が届く。

---

## 環境変数まとめ（`env.example` と対応）

- **本番で必須**：`DATA_BACKEND=supabase`、`ALLOWLIST_EMAILS`、`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`、`APP_URL`。
- **画像**：`R2_*`（未設定だと画像だけ機能しない。他は動く）。
- **通知**：`NEXT_PUBLIC_VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`、`CRON_SECRET`。

ローカルで本番同等を試すには `cp env.example .env.local`（またはサンドボックス回避で `env.local`）に値を入れ、`DATA_BACKEND=supabase npm run dev`。

---

## トラブルシューティング

| 症状 | 原因 / 対処 |
|---|---|
| ログイン後に空っぽ / エラー | `SUPABASE_SERVICE_ROLE_KEY` 未設定だと初回プロビジョニングが失敗。設定して再ログイン。または SQL Editor で `supabase/seed.sql` の users 連携ブロックを実行 |
| メールのリンクで「invalid」 | Supabase の **Redirect URLs** に `…/auth/callback` を登録し忘れ。`APP_URL` と実URLの不一致も確認 |
| ログインできない（allowlist） | `ALLOWLIST_EMAILS` に実アドレスを入れる（大小文字は無視）。Supabase 側で対象ユーザーを Invite |
| 写真が上がらない | `R2_*` の4つ + `R2_PUBLIC_BASE_URL`、R2 API トークンの権限（Read/Write）、バケット名を確認 |
| 通知が来ない | iOSは**ホーム画面追加PWA**必須。設定でPush許可 → `/api/cron?key=...` で対象JSONを確認。VAPID鍵の一致を確認 |
| Cron が動かない | Vercel の Cron は本番デプロイでのみ有効。`vercel.json` があること、`CRON_SECRET` を設定 |
| 本番で `local` にした | サーバーレスでは JSON 永続が消える。必ず `DATA_BACKEND=supabase` |

---

## Cloudflare（Vercel の代わりに）を使う場合の差分（任意）

- `@opennextjs/cloudflare` で Workers/Pages にデプロイ。Cron は `vercel.json` の代わりに **Cloudflare Cron Triggers** で `/api/cron` を毎朝叩く設定。
- 環境変数は Cloudflare のダッシュボード/`wrangler` で同じキーを設定。R2 は同一アカウントでバインドも可能。
- Next.js のフル機能は Vercel の方が素直なので、まずは Vercel を推奨。
