import { NextRequest, NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import {
  createSupabaseServerClient,
  createSupabaseAdminClient,
} from "@/lib/supabase/server";
import { isAllowedEmail } from "@/lib/auth";

// Magic Link のコールバック。メールのリンクからここに戻る。
// - PKCE フロー: ?code=... → exchangeCodeForSession
// - token_hash フロー: ?token_hash=...&type=... → verifyOtp
// セッション確立後、public.families / public.users を service_role で upsert して
// RLS の family 分離を初回ログインだけで有効にする (手動 SQL 不要)。

export const dynamic = "force-dynamic";

// アプリのシード family (dev/seed と同一)。夫婦2人は同じ family を共有する。
const FAMILY_ID = "00000000-0000-0000-0000-000000000001";

function profileFor(email: string): { displayName: string; color: string } {
  const e = email.toLowerCase();
  if (e === "hana@example.com") return { displayName: "はなこ", color: "#b0b0b0" };
  if (e === "taro@example.com") return { displayName: "たろう", color: "#1a1a1a" };
  // allowlist を変更した場合の汎用フォールバック
  return { displayName: email.split("@")[0], color: "#d2553b" };
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const origin = process.env.APP_URL?.replace(/\/$/, "") || url.origin;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const sb = await createSupabaseServerClient();

  // --- セッション確立 (2 つのマジックリンク形式に対応) ---
  let authError: string | null = null;
  if (code) {
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (error) authError = error.message;
  } else if (tokenHash && type) {
    const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) authError = error.message;
  } else {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }
  if (authError) {
    return NextResponse.redirect(`${origin}/login?error=exchange_failed`);
  }

  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user?.email) {
    return NextResponse.redirect(`${origin}/login?error=no_user`);
  }

  // --- allowlist 外は即サインアウト ---
  if (!isAllowedEmail(user.email)) {
    await sb.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=not_allowed`);
  }

  // --- プロビジョニング (service_role, RLS バイパス) ---
  try {
    const admin = createSupabaseAdminClient();
    await admin
      .from("families")
      .upsert({ id: FAMILY_ID, name: "たろう & はなこ" }, { onConflict: "id" });
    const p = profileFor(user.email);
    await admin.from("users").upsert(
      {
        id: user.id,
        family_id: FAMILY_ID,
        email: user.email,
        display_name: p.displayName,
        color: p.color,
      },
      { onConflict: "id" }
    );
  } catch {
    // プロビジョニングに失敗しても、既に users 行があればログインは成立する。
  }

  return NextResponse.redirect(`${origin}/`);
}
