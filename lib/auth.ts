import type { AppUser } from "@/lib/data/types";
import { getStore } from "@/lib/data";

// 認証まわり。夫婦2人のみのクローズドアプリなので、メール allowlist で入場を制御する。
// - local バックエンド: 固定ユーザー (たろう) でログイン済み扱い (既存画面は認証を意識しない)。
// - supabase バックエンド: Supabase Auth のセッションを見る。allowlist 外はサインアップ/ログイン不可。

// 既定 allowlist (spec: taro@example.com / hana@example.com)。
export const DEFAULT_ALLOWLIST = ["taro@example.com", "hana@example.com"];

// ALLOWLIST_EMAILS 環境変数 (カンマ区切り) があればそれを、無ければ既定を返す。
// 大文字小文字・前後空白を正規化する。
export function getAllowlist(): string[] {
  const raw = process.env.ALLOWLIST_EMAILS;
  const list = raw
    ? raw.split(",").map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWLIST;
  return list.map((e) => e.toLowerCase());
}

// メールが allowlist に含まれるか (サインアップ/ログイン可否の判定)。
export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAllowlist().includes(email.trim().toLowerCase());
}

export type AuthResult =
  | { ok: true; email: string }
  | { ok: false; reason: "not_allowed" | "empty" };

// サインアップ/ログイン試行の allowlist ゲート。UI/ルート側の分岐に使う。
export function checkSignIn(email: string | null | undefined): AuthResult {
  const e = (email ?? "").trim();
  if (!e) return { ok: false, reason: "empty" };
  if (!isAllowedEmail(e)) return { ok: false, reason: "not_allowed" };
  return { ok: true, email: e.toLowerCase() };
}

// 現在ユーザー。バックエンド差を吸収する。
// local は たろう 固定 (getStore().getCurrentUser がそれを返す)。
// supabase は Supabase セッション由来 (未認証なら null)。
export async function getCurrentUser(): Promise<AppUser | null> {
  try {
    return await getStore().getCurrentUser();
  } catch {
    // supabase で未認証 / allowlist 外の場合など。
    return null;
  }
}
