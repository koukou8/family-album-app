import type { DataStore } from "./store";
import { getLocalStore } from "./local";
import { getSupabaseStore } from "./supabase";

// DATA_BACKEND=local(既定) | supabase で実装を切替。
// 既定は local (JSON ファイル永続)。認証情報が揃ったら DATA_BACKEND=supabase で flip する。
export function getStore(): DataStore {
  const backend = process.env.DATA_BACKEND ?? "local";
  if (backend === "supabase") {
    return getSupabaseStore();
  }
  return getLocalStore();
}

export type { DataStore };
