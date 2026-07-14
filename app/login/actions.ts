"use server";

import { headers } from "next/headers";
import { checkSignIn } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// ログイン試行の allowlist ゲート + Magic Link 送信。
// - local バックエンド: 実サインイン不要 (固定ユーザー たろう)。allowlist 検証結果のみ返す。
// - supabase バックエンド: allowlist 通過後に signInWithOtp で Magic Link を送る。
export type LoginState = { status: "idle" | "ok" | "error"; message: string };

// callback の絶対 URL を組み立てる。APP_URL 優先、無ければリクエストヘッダから復元。
async function resolveOrigin(): Promise<string> {
  const explicit = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host");
  const proto = h.get("x-forwarded-proto") || "https";
  return host ? `${proto}://${host}` : "";
}

export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "");
  const result = checkSignIn(email);
  if (!result.ok) {
    return {
      status: "error",
      message:
        result.reason === "empty"
          ? "メールアドレスを入力してください。"
          : "このメールアドレスは許可されていません。",
    };
  }

  const backend = process.env.DATA_BACKEND ?? "local";
  if (backend === "supabase") {
    try {
      const sb = await createSupabaseServerClient();
      const origin = await resolveOrigin();
      const { error } = await sb.auth.signInWithOtp({
        email: result.email,
        options: {
          emailRedirectTo: `${origin}/auth/callback`,
          shouldCreateUser: true,
        },
      });
      if (error) {
        return {
          status: "error",
          message: `ログインリンクの送信に失敗しました: ${error.message}`,
        };
      }
      return {
        status: "ok",
        message: `${result.email} にログインリンクを送信しました。メールのリンクを開くとログインできます。`,
      };
    } catch {
      return {
        status: "error",
        message: "ログイン処理でエラーが発生しました。時間をおいて再度お試しください。",
      };
    }
  }

  return {
    status: "ok",
    message: `${result.email} は許可済みです。ローカルモードでは たろう としてログイン済みです。`,
  };
}
