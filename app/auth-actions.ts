"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// サインアウト。supabase バックエンド時のみ Supabase セッションを破棄する。
// local バックエンドは固定ユーザーのため何もしない (呼ばれても /login へ)。
export async function signOutAction() {
  const backend = process.env.DATA_BACKEND ?? "local";
  if (backend === "supabase") {
    try {
      const sb = await createSupabaseServerClient();
      await sb.auth.signOut();
    } catch {
      // セッションが無い等は無視
    }
  }
  redirect("/login");
}
