# Sprint 9 記録: 認証完成 + デプロイ準備

**実施:** 2026-07-13（メインエージェントが直接実装＝generator分類器一時停止のため代行）
**目的:** `DATA_BACKEND=supabase` で夫婦2人が各自の端末から Magic Link ログインできる、実デプロイ可能な状態にする。

## 実装内容
- **Magic Link ログイン** `app/login/actions.ts`: backend=supabase 時に `signInWithOtp({ emailRedirectTo: <origin>/auth/callback, shouldCreateUser:true })`。allowlist ゲート維持。local は従来通り（固定ユーザー案内）。
- **認証コールバック** `app/auth/callback/route.ts`(新規): `?code`(PKCE)→`exchangeCodeForSession` / `?token_hash&type`→`verifyOtp` の両対応。成功後、**service_role で `families`/`users` を upsert（初回ログインで family 分離が有効・手動SQL不要）**。allowlist 外は即 signOut。
- **未ログインガード** `middleware.ts`: backend=supabase かつ未認証で `/login`・`/auth/*`・`/api/*` 以外にアクセス→`/login` へ。ログイン済みで `/login`→`/`。**local は冒頭 early-return で完全に無改変**。
- **サインアウト** `app/auth-actions.ts`(新規) + `SettingsView`（authEnabled 時のみ「ログアウト」表示）。
- **Cron** `vercel.json`(新規): `/api/cron` を `0 23 * * *`(JST08:00)。
- **手順書** `docs/DEPLOY.md`(新規): Vercel + Supabase + R2 の完全手順・環境変数表・トラブルシューティング。

## 検証状況
- `npm run build` 成功（**local 既定 / `DATA_BACKEND=supabase` 両方**）。`npm test` **55/55 pass**。
- **local 回帰なし（静的に保証）**: middleware は `DATA_BACKEND!=='supabase'` で最初に `NextResponse.next()` を返すため、新規ガード/認証コードは local で一切実行されない。settings のログアウトは authEnabled=false で非表示。
- **未検証（環境要因）**: 実 Supabase に対する Magic Link のE2E（signInWithOtp→メール→callback→session→provisioning）は、当環境に Supabase 認証情報が無く・サンドボックスが server bind を EPERM で拒否・preview 分類器一時停止のため未実施。実装は @supabase/ssr の標準PKCEパターンに準拠。**デプロイ時 `docs/DEPLOY.md` Step 5 でユーザーが実確認**する想定。

## 申し送り
- 本番は必ず `DATA_BACKEND=supabase`（local はサーバーレスで永続不可）。
- Supabase の **Redirect URLs に `<本番>/auth/callback` 登録**、`ALLOWLIST_EMAILS` を実アドレスに、`SUPABASE_SERVICE_ROLE_KEY` 設定（初回プロビジョニングに必須）。
