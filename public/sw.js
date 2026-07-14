/*
 * ハコ Service Worker
 *
 * Sprint 7: Web Push
 *   - push:            サーバーから届いた payload(title/body/icon/data)で通知を表示。
 *   - notificationclick: 通知タップで data.url (該当ハコ/画面) を開く/フォーカスする。
 *
 * Sprint 8: オフライン閲覧キャッシュ (push は壊さない)
 *   - install:  app shell / 静的アセットを precache。
 *   - activate: 古いバージョンのキャッシュを掃除。
 *   - fetch:    navigation は network-first + オフライン fallback、
 *               静的アセット (_next/static, 画像, フォント等) は cache-first。
 *               それ以外 (API / server action / POST 等) は素通し (キャッシュしない)。
 */

// キャッシュ名にバージョンを付け、更新時に activate で旧キャッシュを掃除する。
const VERSION = "v1";
const APP_CACHE = `hako-app-${VERSION}`; // app shell (ナビゲーション fallback)
const STATIC_CACHE = `hako-static-${VERSION}`; // 静的アセット (cache-first)
const OFFLINE_URL = "/offline.html";

// install 時に precache する最小の app shell / アイコン。
// (Next の各ページはナビゲーション時に network-first で取得しキャッシュする。
//  オフラインで未訪問ページを開いた場合は OFFLINE_URL を返す。)
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/icon.svg",
  "/apple-icon.svg",
];

// 即時有効化 (新しい SW をすぐ使う) + app shell の precache。
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(APP_CACHE);
      // 個別に addAll (1つ失敗しても install 全体を止めない)。
      await Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url)));
      await self.skipWaiting();
    })()
  );
});

// 旧バージョンのキャッシュを掃除してから制御を取得。
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (k) =>
              k.startsWith("hako-") && k !== APP_CACHE && k !== STATIC_CACHE
          )
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
    })()
  );
});

// 静的アセットとみなす URL か (cache-first の対象)。
function isStaticAsset(url) {
  if (url.pathname.startsWith("/_next/static/")) return true;
  if (url.pathname === "/icon.svg" || url.pathname === "/apple-icon.svg") return true;
  if (url.pathname.startsWith("/uploads/")) return true; // ローカル保存の写真
  return /\.(?:css|js|woff2?|ttf|otf|png|jpe?g|gif|svg|webp|ico)$/i.test(
    url.pathname
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;

  // GET 以外 (POST の server action / upload 等) はキャッシュ介入しない。
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // 別オリジン (OSM タイル / Google Fonts / R2 画像など) は素通し。
  // (ブラウザ既定の HTTP キャッシュに任せる。SW がタイル取得を邪魔しない。)
  if (url.origin !== self.location.origin) return;

  // API ルートはキャッシュしない (常に最新)。
  if (url.pathname.startsWith("/api/")) return;

  // ナビゲーション (ページ遷移) は network-first + オフライン fallback。
  const isNavigation =
    req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html");

  if (isNavigation) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          // 取得できたら app shell キャッシュを更新 (次回オフライン用)。
          const cache = await caches.open(APP_CACHE);
          cache.put(req, fresh.clone());
          return fresh;
        } catch {
          // オフライン: 同一ページのキャッシュ → 無ければオフラインページ。
          const cache = await caches.open(APP_CACHE);
          const cached = await cache.match(req);
          if (cached) return cached;
          const offline = await cache.match(OFFLINE_URL);
          if (offline) return offline;
          return new Response(
            "<h1>オフライン</h1><p>接続を確認してください。</p>",
            { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 }
          );
        }
      })()
    );
    return;
  }

  // 静的アセットは cache-first (あればキャッシュ、無ければ取得してキャッシュ)。
  if (isStaticAsset(url)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE);
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.status === 200) cache.put(req, fresh.clone());
          return fresh;
        } catch {
          // フォントなどはオフラインで諦める (致命的でない)。
          return cached || Response.error();
        }
      })()
    );
    return;
  }

  // それ以外は既定の取得に任せる (SW が介入しない)。
});

// ==================== Web Push (Sprint 7 / 維持) ====================

// Push 受信 → 通知表示。
self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (e) {
      // JSON でなければテキストを body として扱う。
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || "ハコ";
  const options = {
    body: payload.body || "",
    icon: payload.icon || "/icon.svg",
    badge: payload.badge || "/icon.svg",
    tag: payload.tag, // 同 tag は上書き (連続通知の氾濫を防ぐ)。
    data: {
      url: (payload.data && payload.data.url) || payload.url || "/",
      eventId: (payload.data && payload.data.eventId) || payload.eventId || null,
      kind: (payload.data && payload.data.kind) || payload.kind || null,
    },
    // renotify は tag 指定時のみ有効。
    renotify: Boolean(payload.tag),
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// 通知タップ → 該当 URL を開く (既に開いていればフォーカス)。
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // 既存タブがあれば再利用してフォーカス。
        for (const client of clientList) {
          const url = new URL(client.url);
          if (url.origin === self.location.origin && "focus" in client) {
            client.postMessage({ type: "notification-click", url: targetUrl });
            return client.focus();
          }
        }
        // 無ければ新規に開く。
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
