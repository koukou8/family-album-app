import { createBrowserClient } from "@supabase/ssr";

// ブラウザ (client component) 用 Supabase クライアント。
// NEXT_PUBLIC_* を使うため、実接続はビルド時ではなく実行時に評価される。
// 認証情報が無い local バックエンドではこのモジュールは使われない。
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return createBrowserClient(url, anon);
}
