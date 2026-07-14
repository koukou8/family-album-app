// クライアント側の Web Push ヘルパー (ブラウザ専用)。
// - Service Worker の登録
// - 通知許可のリクエスト
// - PushManager.subscribe / unsubscribe
// - VAPID 公開鍵 (base64url) を Uint8Array へ変換

// このブラウザが Web Push に対応しているか。
export function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

// VAPID 公開鍵 (base64url) を applicationServerKey 用の Uint8Array に変換。
// 明示的に ArrayBuffer を確保して返す (TS の Uint8Array<ArrayBufferLike> と
// BufferSource の互換問題を避けるため)。
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

// SW を登録して registration を返す (未対応なら null)。
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    return reg;
  } catch {
    return null;
  }
}

// PushSubscription を server action へ渡せるプレーンな形に整形する。
export function serializeSubscription(sub: PushSubscription): {
  endpoint: string;
  keys: { p256dh: string; auth: string };
} {
  const json = sub.toJSON();
  const keys = json.keys ?? {};
  return {
    endpoint: sub.endpoint,
    keys: {
      p256dh: keys.p256dh ?? "",
      auth: keys.auth ?? "",
    },
  };
}

export type SubscribeResult =
  | { ok: true; subscription: PushSubscription }
  | { ok: false; reason: "unsupported" | "denied" | "no-key" | "error" };

// 通知許可 → 購読までを行う。呼び出し側は返った subscription を server action で保存する。
export async function subscribeToPush(
  vapidPublicKey: string | null | undefined
): Promise<SubscribeResult> {
  if (!pushSupported()) return { ok: false, reason: "unsupported" };
  if (!vapidPublicKey) return { ok: false, reason: "no-key" };

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return { ok: false, reason: "denied" };

  const reg = await registerServiceWorker();
  if (!reg) return { ok: false, reason: "error" };

  try {
    // 既存購読があれば再利用。
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
      });
    }
    return { ok: true, subscription: sub };
  } catch {
    return { ok: false, reason: "error" };
  }
}

// 購読を解除する。解除した endpoint を返す (server 側の削除に使う)。
export async function unsubscribeFromPush(): Promise<string | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return null;
  const endpoint = sub.endpoint;
  try {
    await sub.unsubscribe();
  } catch {
    // 解除に失敗しても endpoint は返して server 側の記録は消す。
  }
  return endpoint;
}

// 現在の購読状態 (endpoint) を返す。未購読なら null。
export async function currentSubscriptionEndpoint(): Promise<string | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  const sub = await reg.pushManager.getSubscription();
  return sub?.endpoint ?? null;
}
