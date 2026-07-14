"use client";

import { useState } from "react";
import {
  convertWishlistToEventAction,
  createWishlistItemAction,
  deleteWishlistItemAction,
  updateWishlistItemAction,
} from "@/app/actions";
import type { WishlistItem } from "@/lib/data/types";
import { julyDayDefault } from "@/lib/datetime";
import { useDetail } from "./DetailContext";

// mock_body.html「WISHLIST」セクションを忠実に再現。
// 白カードの wish 行 (名前 / メモ / URL / 54×54写真) + 「予定にする」アウトラインボタン、
// 最下部に破線「行きたい場所を追加」。追加/編集/削除はボトムシート、予定への昇格 (convert)。

// 予定昇格時の既定開始日 = 2026年7月15日 09:00 (日程未定として当月の空き初期日)。
// 昇格後にハコ詳細/カレンダーから日時を編集できる。
const CONVERT_DEFAULT_START = julyDayDefault(15, 9, 0);

export function WishlistView({ items }: { items: WishlistItem[] }) {
  const { refresh, open } = useDetail();
  // シート状態: null=閉 / {mode:'create'} / {mode:'edit', item}
  const [sheet, setSheet] = useState<
    { mode: "create" } | { mode: "edit"; item: WishlistItem } | null
  >(null);
  // 昇格処理中の wish id (連打防止)
  const [converting, setConverting] = useState<string | null>(null);

  const handleConvert = async (w: WishlistItem) => {
    if (converting || w.convertedEventId) return;
    setConverting(w.id);
    try {
      const ev = await convertWishlistToEventAction(w.id, {
        title: w.name,
        startsAt: CONVERT_DEFAULT_START,
        endsAt: null,
        allDay: true,
        participants: "both",
        recurrence: null,
        reminderMinutes: [1440, 480],
        planNote: w.note ?? "",
        cost: null,
        tags: [],
        place: w.url ? { name: w.name, url: w.url } : null,
      });
      refresh();
      // 作られた予定=ハコの詳細を開く (計画タブ)。
      open(ev.id);
    } finally {
      setConverting(null);
    }
  };

  return (
    <div className="scr screen-pad">
      <div style={{ fontSize: 27, fontWeight: 900, letterSpacing: "-.01em" }}>
        行きたいところ
      </div>
      <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 28, marginTop: 6 }}>
        いつか2人で行きたい場所のストック
      </div>

      {items.length > 0 && (
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          {items.map((w, i) => {
            const converted = !!w.convertedEventId;
            return (
              <div
                key={w.id}
                style={{
                  padding: "17px 16px",
                  borderTop: `1px solid ${i === 0 ? "transparent" : "var(--border)"}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 13,
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>{w.name}</div>
                    {w.note ? (
                      <div
                        style={{
                          fontSize: 12.5,
                          color: "var(--text-muted)",
                          marginTop: 5,
                          lineHeight: 1.55,
                        }}
                      >
                        {w.note}
                      </div>
                    ) : null}
                    {w.url ? (
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--accent)",
                          fontWeight: 700,
                          marginTop: 9,
                        }}
                      >
                        {w.url} ↗
                      </div>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSheet({ mode: "edit", item: w })}
                    className="tapscale"
                    aria-label={`${w.name} を編集`}
                    style={{
                      width: 54,
                      height: 54,
                      borderRadius: 4,
                      background: "var(--bg-photo)",
                      flex: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      border: "none",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#c4c4c4"
                      strokeWidth="1.5"
                    >
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <circle cx="8.5" cy="9" r="1.5" />
                      <path d="M4 17l5-5 4 4 3-3 4 4" />
                    </svg>
                  </button>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    marginTop: 13,
                  }}
                >
                  {converted ? (
                    <button
                      type="button"
                      onClick={() => w.convertedEventId && open(w.convertedEventId)}
                      className="tapscale"
                      style={{
                        border: "1px solid var(--border-2)",
                        background: "transparent",
                        color: "var(--text-fainter)",
                        fontFamily: "inherit",
                        fontSize: 13,
                        fontWeight: 700,
                        padding: "9px 18px",
                        borderRadius: 9,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                      }}
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M5 12l5 5 9-11" />
                      </svg>
                      予定にしました
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleConvert(w)}
                      disabled={converting === w.id}
                      className="tapscale"
                      style={{
                        border: "1px solid #1a1a1a",
                        background: "transparent",
                        color: "#1a1a1a",
                        fontFamily: "inherit",
                        fontSize: 13,
                        fontWeight: 700,
                        padding: "9px 18px",
                        borderRadius: 9,
                        cursor: converting === w.id ? "default" : "pointer",
                        opacity: converting === w.id ? 0.6 : 1,
                      }}
                    >
                      {converting === w.id ? "作成中…" : "予定にする"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setSheet({ mode: "create" })}
        className="tapscale"
        style={{
          marginTop: 16,
          width: "100%",
          border: "1px dashed #d0d0d0",
          background: "transparent",
          color: "var(--text-faint)",
          fontFamily: "inherit",
          fontSize: 13.5,
          fontWeight: 700,
          padding: 14,
          borderRadius: 12,
          cursor: "pointer",
        }}
      >
        行きたい場所を追加
      </button>

      {sheet && (
        <WishlistSheet
          key={sheet.mode === "edit" ? sheet.item.id : "create"}
          initial={sheet.mode === "edit" ? sheet.item : null}
          onClose={() => setSheet(null)}
          onDone={() => {
            refresh();
            setSheet(null);
          }}
        />
      )}
    </div>
  );
}

// ==================== 追加 / 編集シート (ボトムシート slideup) ====================
// EventForm / EditSheet と視覚統一 (ハンドル + ヘッダー + フィールド + accent 保存ボタン)。
function WishlistSheet({
  initial,
  onClose,
  onDone,
}: {
  initial: WishlistItem | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const editing = initial != null;

  const save = async () => {
    const n = name.trim();
    if (!n) {
      setError("名前を入力してください。");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: n,
        url: url.trim() || undefined,
        note: note.trim() || undefined,
      };
      if (editing) {
        await updateWishlistItemAction(initial.id, payload);
      } else {
        await createWishlistItemAction(payload);
      }
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。");
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await deleteWishlistItemAction(initial.id);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました。");
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 60,
        display: "flex",
        flexDirection: "column",
        justifyContent: "flex-end",
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,.28)",
          animation: "fadein .2s ease",
        }}
      />
      <div
        style={{
          position: "relative",
          background: "var(--bg-app)",
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          maxHeight: "92%",
          display: "flex",
          flexDirection: "column",
          animation: "slideup .28s cubic-bezier(.2,.8,.2,1)",
        }}
      >
        <div style={{ padding: "10px 22px 0" }}>
          <div
            style={{
              width: 38,
              height: 4,
              borderRadius: 2,
              background: "#d8d8d8",
              margin: "0 auto 14px",
            }}
          />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 4,
            }}
          >
            <div style={{ fontSize: 21, fontWeight: 900, letterSpacing: "-.01em" }}>
              {editing ? "行きたい場所を編集" : "行きたい場所を追加"}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="tapscale"
              aria-label="閉じる"
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                border: "none",
                background: "#efefef",
                color: "var(--text-muted)",
                fontSize: 18,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                lineHeight: 1,
              }}
            >
              ×
            </button>
          </div>
        </div>

        <div className="hscroll" style={{ overflowY: "auto", padding: "18px 22px 4px" }}>
          <div style={{ marginBottom: 20 }}>
            <label style={LABEL} htmlFor="wl-name">
              名前
            </label>
            <input
              id="wl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例: 星野リゾート 界 箱根"
              style={FIELD}
            />
          </div>
          <div style={{ marginBottom: 20 }}>
            <label style={LABEL} htmlFor="wl-url">
              URL / リンク名 (任意)
            </label>
            <input
              id="wl-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="例: 公式サイト"
              style={FIELD}
            />
          </div>
          <div style={{ marginBottom: 8 }}>
            <label style={LABEL} htmlFor="wl-note">
              メモ (任意)
            </label>
            <textarea
              id="wl-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="行きたい理由・狙い目など"
              style={{ ...FIELD, resize: "vertical" }}
            />
          </div>

          {error && (
            <div
              style={{
                marginTop: 16,
                fontSize: 12.5,
                color: "var(--accent)",
                fontWeight: 700,
              }}
            >
              {error}
            </div>
          )}

          {editing && (
            <div style={{ marginTop: 26 }}>
              {confirmDelete ? (
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 13, color: "var(--text-muted)", flex: 1 }}>
                    この行きたい場所を削除しますか？
                  </span>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="tapscale"
                    style={{
                      border: "1px solid var(--border-2)",
                      background: "#fff",
                      color: "var(--text-muted)",
                      fontSize: 13,
                      fontWeight: 700,
                      padding: "9px 16px",
                      borderRadius: 9,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    やめる
                  </button>
                  <button
                    type="button"
                    onClick={remove}
                    disabled={saving}
                    className="tapscale"
                    style={{
                      border: "none",
                      background: "var(--accent)",
                      color: "#fff",
                      fontSize: 13,
                      fontWeight: 700,
                      padding: "9px 16px",
                      borderRadius: 9,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    削除する
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="tapscale"
                  style={{
                    width: "100%",
                    border: "1px solid var(--border-2)",
                    background: "transparent",
                    color: "#c0392b",
                    fontSize: 13.5,
                    fontWeight: 700,
                    padding: 13,
                    borderRadius: 10,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  この行きたい場所を削除
                </button>
              )}
            </div>
          )}
        </div>

        <div
          style={{
            padding: "14px 22px calc(16px + env(safe-area-inset-bottom,0px))",
            borderTop: "1px solid var(--border)",
            background: "var(--bg-app)",
          }}
        >
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="tapscale"
            style={{
              width: "100%",
              border: "none",
              background: "var(--accent)",
              color: "#fff",
              fontSize: 15,
              fontWeight: 700,
              padding: 15,
              borderRadius: 12,
              cursor: saving ? "default" : "pointer",
              opacity: saving ? 0.6 : 1,
              fontFamily: "inherit",
              boxShadow: "0 8px 20px -8px rgba(210,85,59,.55)",
            }}
          >
            {saving ? "保存中…" : editing ? "変更を保存" : "追加する"}
          </button>
        </div>
      </div>
    </div>
  );
}

const LABEL: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: ".08em",
  color: "var(--text-faint)",
  marginBottom: 8,
  display: "block",
};

const FIELD: React.CSSProperties = {
  width: "100%",
  border: "1px solid var(--border-2)",
  borderRadius: 10,
  background: "#fff",
  padding: "12px 13px",
  fontSize: 15,
  fontFamily: "inherit",
  color: "var(--text)",
  WebkitAppearance: "none",
  appearance: "none",
};
