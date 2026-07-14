import webpush from "web-push";
import type { PushSubscriptionRecord } from "./data/types";

// このモジュールはサーバー専用 (web-push を使う)。クライアントから import しないこと。

// Web Push (VAPID) 送信のサーバー側ヘルパー。
// VAPID 鍵は .env(.local) から読む。鍵が無ければ「未設定」として送信をスキップする
// (ローカル/プレビューで鍵未設定でもクラッシュしないように)。

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: { url?: string; eventId?: string | null; kind?: string };
}

export function vapidConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
  );
}

let configured = false;
function ensureVapid(): boolean {
  if (!vapidConfigured()) return false;
  if (!configured) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:taro@example.com",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY as string,
      process.env.VAPID_PRIVATE_KEY as string
    );
    configured = true;
  }
  return true;
}

export interface SendResult {
  sent: number;
  failed: number;
  skipped: boolean; // VAPID 未設定 or 購読なしで送信しなかった
  goneEndpoints: string[]; // 404/410 で無効化すべき endpoint
}

// 購読一覧に payload を送る。VAPID 未設定なら skipped=true で何もしない。
export async function sendPushToAll(
  subscriptions: PushSubscriptionRecord[],
  payload: PushPayload
): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, skipped: false, goneEndpoints: [] };
  if (!ensureVapid() || subscriptions.length === 0) {
    result.skipped = true;
    return result;
  }
  const body = JSON.stringify(payload);
  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: sub.keys },
          body
        );
        result.sent += 1;
      } catch (err: unknown) {
        result.failed += 1;
        const status = (err as { statusCode?: number })?.statusCode;
        // 404/410 は購読が失効 → 呼び出し側でクリーンアップできるよう記録。
        if (status === 404 || status === 410) {
          result.goneEndpoints.push(sub.endpoint);
        }
      }
    })
  );
  return result;
}
