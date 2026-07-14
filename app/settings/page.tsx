import { SettingsView } from "@/components/SettingsView";
import { getStore } from "@/lib/data";
import { SEED_TAG_NAMES } from "@/lib/data/seed";

export default async function SettingsPage() {
  const store = getStore();
  let tags = SEED_TAG_NAMES;
  let users = await store.listUsers().catch(() => []);
  try {
    const t = await store.listTags();
    if (t.length) tags = t.map((x) => x.name);
  } catch {
    // supabase 未接続などでは seed のタグ名にフォールバック。
  }
  if (!users.length) {
    // フォールバック (認証情報なし等)。モック準拠の2ユーザー。
    users = [
      { id: "u-taro", displayName: "たろう", email: "taro@example.com", color: "#1a1a1a", initial: "た" },
      { id: "u-hana", displayName: "はなこ", email: "hana@example.com", color: "#b0b0b0", initial: "は" },
    ];
  }

  // クライアントに VAPID 公開鍵を供給 (購読の applicationServerKey に使う)。
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

  // supabase バックエンド時のみログアウト導線を出す (local は固定ユーザー)。
  const authEnabled = (process.env.DATA_BACKEND ?? "local") === "supabase";

  return (
    <SettingsView
      tags={tags}
      users={users}
      vapidPublicKey={vapidPublicKey}
      authEnabled={authEnabled}
    />
  );
}
