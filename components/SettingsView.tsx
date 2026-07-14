"use client";

import { useEffect, useState } from "react";
import type { AppUser } from "@/lib/data/types";
import {
  pushSupported,
  subscribeToPush,
  unsubscribeFromPush,
  currentSubscriptionEndpoint,
  serializeSubscription,
} from "@/lib/push-client";
import {
  savePushSubscriptionAction,
  deletePushSubscriptionAction,
} from "@/app/push-actions";
import { signOutAction } from "@/app/auth-actions";

const SECTION_LABEL: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: ".12em",
  color: "var(--text-faint)",
  margin: "0 2px 12px",
};

const CARD: React.CSSProperties = {
  background: "var(--bg-card)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  overflow: "hidden",
  marginBottom: 34,
};

type PushState =
  | "loading" // 起動時の状態確認中
  | "off" // 未購読
  | "on" // 購読中
  | "unsupported" // ブラウザ非対応
  | "denied"; // 通知許可が拒否されている

export function SettingsView({
  tags,
  users,
  vapidPublicKey,
  authEnabled = false,
}: {
  tags: string[];
  users: AppUser[];
  vapidPublicKey: string;
  authEnabled?: boolean;
}) {
  const [push, setPush] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string>("");

  // 起動時: 対応状況と現在の購読状態を確認して初期トグルを決める。
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!pushSupported()) {
        if (!cancelled) setPush("unsupported");
        return;
      }
      if (typeof Notification !== "undefined" && Notification.permission === "denied") {
        if (!cancelled) setPush("denied");
        return;
      }
      const endpoint = await currentSubscriptionEndpoint();
      if (!cancelled) setPush(endpoint ? "on" : "off");
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function turnOn() {
    setBusy(true);
    setNote("");
    try {
      const res = await subscribeToPush(vapidPublicKey);
      if (!res.ok) {
        if (res.reason === "denied") {
          setPush("denied");
          setNote("通知がブラウザでブロックされています。サイトの通知設定を許可に変更してください。");
        } else if (res.reason === "unsupported") {
          setPush("unsupported");
        } else if (res.reason === "no-key") {
          setNote("VAPID 公開鍵が未設定です。`npm run gen:vapid` で鍵を生成してください。");
        } else {
          setNote("購読に失敗しました。もう一度お試しください。");
        }
        return;
      }
      const payload = serializeSubscription(res.subscription);
      await savePushSubscriptionAction(payload);
      setPush("on");
      setNote("通知をオンにしました。");
    } catch {
      setNote("購読の保存に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  async function turnOff() {
    setBusy(true);
    setNote("");
    try {
      const endpoint = await unsubscribeFromPush();
      if (endpoint) await deletePushSubscriptionAction(endpoint);
      setPush("off");
      setNote("通知をオフにしました。");
    } catch {
      setNote("解除に失敗しました。");
    } finally {
      setBusy(false);
    }
  }

  const isOn = push === "on";
  const toggleDisabled = busy || push === "loading" || push === "unsupported";
  const trackColor = isOn ? "var(--accent)" : "#d6d6d6";
  const knobLeft = isOn ? 23 : 3;

  function onToggle() {
    if (toggleDisabled) return;
    if (push === "denied") {
      setNote("通知がブラウザでブロックされています。サイトの通知設定を許可に変更してください。");
      return;
    }
    if (isOn) turnOff();
    else turnOn();
  }

  return (
    <div className="scr screen-pad">
      <div style={{ fontSize: 27, fontWeight: 900, marginBottom: 30, letterSpacing: "-.01em" }}>
        設定
      </div>

      {/* 通知 */}
      <div style={SECTION_LABEL}>通知</div>
      <div style={CARD}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "15px 16px" }}>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 700 }}>Push通知</div>
            <div style={{ fontSize: 11.5, color: "var(--text-faint)", marginTop: 2 }}>
              予定リマインドと「◯年前の今日」
            </div>
          </div>
          <div
            role="switch"
            aria-checked={isOn}
            aria-label="Push通知"
            onClick={onToggle}
            className={toggleDisabled ? undefined : "tapscale"}
            style={{
              cursor: toggleDisabled ? "default" : "pointer",
              width: 50,
              height: 30,
              borderRadius: 20,
              background: trackColor,
              position: "relative",
              transition: "background .2s",
              opacity: toggleDisabled ? 0.55 : 1,
              flex: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: 3,
                left: knobLeft,
                width: 24,
                height: 24,
                borderRadius: "50%",
                background: "#fff",
                border: "1px solid rgba(0,0,0,.05)",
                transition: "left .2s",
              }}
            />
          </div>
        </div>

        <div style={{ height: 1, background: "var(--border-3)", margin: "0 16px" }} />

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "15px 16px" }}>
          <div style={{ fontSize: 14.5, fontWeight: 700 }}>リマインドの既定</div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", fontWeight: 600 }}>
            前日21時 · 当日8時 ›
          </div>
        </div>
      </div>

      {/* 状態メッセージ / フォールバック */}
      {(note || push === "unsupported" || push === "denied") && (
        <div
          role="status"
          style={{
            marginTop: -22,
            marginBottom: 34,
            fontSize: 12,
            lineHeight: 1.6,
            color: push === "denied" || push === "unsupported" ? "var(--accent)" : "var(--text-muted)",
            padding: "0 2px",
          }}
        >
          {push === "unsupported"
            ? "このブラウザは Web Push に対応していません。iOS はホーム画面に追加した PWA でのみ通知が使えます。"
            : note ||
              (push === "denied"
                ? "通知がブラウザでブロックされています。サイトの通知設定を許可に変更してください。"
                : "")}
        </div>
      )}

      {/* タグ管理 */}
      <div style={SECTION_LABEL}>タグ管理</div>
      <div style={{ ...CARD, padding: 15 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {tags.map((t) => (
            <span
              key={t}
              style={{
                fontSize: 12.5,
                fontWeight: 600,
                padding: "6px 12px",
                borderRadius: 20,
                border: "1px solid var(--bg-outer)",
                color: "var(--text-muted)",
              }}
            >
              {t}
            </span>
          ))}
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              padding: "6px 12px",
              borderRadius: 20,
              color: "var(--accent)",
              border: "1px dashed var(--text-disabled)",
            }}
          >
            追加
          </span>
        </div>
      </div>

      {/* アカウント */}
      <div style={SECTION_LABEL}>アカウント</div>
      <div style={CARD}>
        {users.map((u, i) => (
          <div key={u.id}>
            {i > 0 && <div style={{ height: 1, background: "var(--border-3)", margin: "0 16px" }} />}
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px" }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: u.color,
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                {u.initial}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{u.displayName}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-faint)" }}>{u.email}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ホーム画面に追加 */}
      <div style={{ border: "1px solid var(--border-2)", borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>ホーム画面に追加</div>
        <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 6, lineHeight: 1.6 }}>
          通知を受け取るにはホーム画面に追加してください。共有ボタンから「ホーム画面に追加」を選べます。
        </div>
      </div>

      {authEnabled && (
        <form action={signOutAction} style={{ marginTop: 20 }}>
          <button
            type="submit"
            className="tapscale"
            style={{
              width: "100%",
              padding: "13px 0",
              fontSize: 14,
              fontWeight: 700,
              color: "var(--accent)",
              background: "transparent",
              border: "1px solid var(--border-2)",
              borderRadius: 12,
              cursor: "pointer",
            }}
          >
            ログアウト
          </button>
        </form>
      )}

      <div style={{ textAlign: "center", fontSize: 11, color: "var(--text-fainter)", marginTop: 24 }}>
        ハコ v0.2
      </div>
    </div>
  );
}
