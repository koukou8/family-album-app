import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options: CookieOptions };

// Supabase セッション更新用ミドルウェア。
// DATA_BACKEND=supabase の時のみ Supabase の cookie セッションをリフレッシュする。
// local バックエンド (既定) では何もしない = 既存の Sprint1〜4 挙動そのまま。
export async function middleware(request: NextRequest) {
  if ((process.env.DATA_BACKEND ?? "local") !== "supabase") {
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  // 認証情報が無ければ素通し (ビルド/プレビューを壊さない)。
  if (!url || !anon) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // セッションをリフレッシュ (getUser がトークン更新のトリガになる)。
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 未ログインガード: 認証が必要なパスは /login へ誘導。
  // /login・/auth/*(コールバック)・/api/*(cron は CRON_SECRET、upload は RLS で保護) は除外。
  // 静的アセットは matcher で既に除外済み。
  const path = request.nextUrl.pathname;
  const isPublic =
    path === "/login" || path.startsWith("/auth/") || path.startsWith("/api/");
  if (!user && !isPublic) {
    const to = request.nextUrl.clone();
    to.pathname = "/login";
    to.search = "";
    return NextResponse.redirect(to);
  }
  // ログイン済みで /login に来たらホームへ。
  if (user && path === "/login") {
    const to = request.nextUrl.clone();
    to.pathname = "/";
    to.search = "";
    return NextResponse.redirect(to);
  }

  return response;
}

export const config = {
  // 静的アセット・画像最適化・favicon を除く全パスに適用。
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
