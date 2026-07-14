import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

// setAll のコールバック引数型 (@supabase/ssr の SetAllCookies に一致)。
type CookieToSet = { name: string; value: string; options: CookieOptions };

// サーバー (Server Component / Server Action / Route Handler) 用 Supabase クライアント。
// Next 15 の cookies() は async のため await する。@supabase/ssr の getAll/setAll で
// リクエスト cookie とセッションを連携する (RLS はログインユーザーの JWT で効く)。
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

  return createServerClient(url, anon, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Component からの set はレンダリング中に失敗しうる。
          // middleware でセッションを更新するため、ここは無視して問題ない。
        }
      },
    },
  });
}

// service_role キーを使う管理用クライアント (RLS をバイパス)。
// seed / cron / server 内の family 横断処理で使用。ブラウザには絶対に露出しない。
export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
