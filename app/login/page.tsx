"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";

const initial: LoginState = { status: "idle", message: "" };

// 最小ログイン画面。allowlist (夫婦2名) 検証を通す。
// local バックエンドでは実サインインは不要 (たろう固定ログイン)。
// supabase 導入時に Magic Link 送信へ接続する。
export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <div className="scr screen-pad" style={{ maxWidth: 380 }}>
      <div style={{ fontSize: 27, fontWeight: 900, letterSpacing: "-.01em" }}>
        ログイン
      </div>
      <p style={{ marginTop: 14, fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
        夫婦2人だけのクローズドアプリです。登録済みのメールアドレスのみログインできます。
      </p>

      <form action={formAction} style={{ marginTop: 22 }}>
        <label
          style={{
            display: "block",
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: ".12em",
            color: "var(--text-faint)",
            marginBottom: 8,
          }}
        >
          メールアドレス
        </label>
        <input
          type="email"
          name="email"
          autoComplete="email"
          placeholder="taro@example.com"
          style={{
            width: "100%",
            padding: "12px 14px",
            fontSize: 15,
            border: "1px solid var(--border-2)",
            borderRadius: 10,
            background: "#fff",
            boxSizing: "border-box",
          }}
        />
        <button
          type="submit"
          disabled={pending}
          className="tapscale"
          style={{
            marginTop: 14,
            width: "100%",
            padding: "13px 0",
            fontSize: 15,
            fontWeight: 700,
            color: "#fff",
            background: "var(--accent)",
            border: "none",
            borderRadius: 10,
            cursor: pending ? "default" : "pointer",
            opacity: pending ? 0.6 : 1,
          }}
        >
          {pending ? "確認中…" : "ログインリンクを送る"}
        </button>
      </form>

      {state.status !== "idle" && (
        <p
          role="status"
          style={{
            marginTop: 16,
            fontSize: 13,
            lineHeight: 1.6,
            color: state.status === "error" ? "var(--accent)" : "var(--text-2)",
          }}
        >
          {state.message}
        </p>
      )}
    </div>
  );
}
