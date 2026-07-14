"use client";

import { usePathname } from "next/navigation";
import { useDetail } from "./DetailContext";
import { PlusIcon } from "./icons";

// ホーム・カレンダー表示時のみ表示。タップで予定作成フォームを開く。
export function Fab() {
  const pathname = usePathname();
  const { openCreate, form, detailId } = useDetail();
  const visible = pathname === "/" || pathname.startsWith("/calendar");
  // フォーム / 詳細オーバーレイ表示中は隠す (モックの showFab に一致)
  if (!visible || form || detailId) return null;
  return (
    <button
      className="tapscale"
      aria-label="予定を作成"
      onClick={() => openCreate()}
      style={{
        position: "absolute",
        right: 20,
        bottom: 98,
        width: 54,
        height: 54,
        borderRadius: "50%",
        background: "var(--accent)",
        border: "2px solid var(--bg-app)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        zIndex: 36,
        boxShadow: "0 8px 20px -6px rgba(210,85,59,.55)",
      }}
    >
      <PlusIcon size={26} />
    </button>
  );
}
