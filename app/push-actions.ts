"use server";

import { getStore } from "@/lib/data";
import { getCurrentUser } from "@/lib/auth";

// Web Push 購読の保存/解除サーバーアクション。
// 設定画面の Push トグルから呼ばれる。購読は push_subscriptions に endpoint をキーに upsert する。

export interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export async function savePushSubscriptionAction(sub: PushSubscriptionInput) {
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) {
    throw new Error("購読情報が不正です");
  }
  const user = await getCurrentUser();
  const rec = await getStore().savePushSubscription({
    endpoint: sub.endpoint,
    keys: sub.keys,
    userId: user?.id,
  });
  return { ok: true as const, id: rec.id };
}

export async function deletePushSubscriptionAction(endpoint: string) {
  if (!endpoint) return { ok: true as const };
  await getStore().deletePushSubscription(endpoint);
  return { ok: true as const };
}

// クライアントに VAPID 公開鍵を供給する (NEXT_PUBLIC_ でも取れるが、
// 未設定検出やフォールバック分岐のためサーバー経由でも取得できるようにする)。
export async function getVapidPublicKeyAction(): Promise<string | null> {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
}
