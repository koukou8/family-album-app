"use client";

import { useEffect } from "react";
import { registerServiceWorker } from "@/lib/push-client";

// アプリ起動時に Service Worker (/sw.js) を登録する。
// push 通知の受信に必要 (Sprint 8 でオフラインキャッシュ用に SW を拡張する)。
// SW からの notification-click メッセージを受けて該当 URL へ遷移する。
export function ServiceWorkerRegistrar() {
  useEffect(() => {
    registerServiceWorker();

    function onMessage(event: MessageEvent) {
      const data = event.data;
      if (data && data.type === "notification-click" && data.url) {
        // 同一オリジン内なら SPA 遷移で開く。
        try {
          const url = new URL(data.url, window.location.origin);
          if (url.origin === window.location.origin) {
            window.location.assign(url.pathname + url.search + url.hash);
          }
        } catch {
          // 不正な URL は無視。
        }
      }
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", onMessage);
    }
    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", onMessage);
      }
    };
  }, []);

  return null;
}
