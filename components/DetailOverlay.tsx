"use client";

import { useEffect, useRef, useState } from "react";
import { addReactionAction, updateEventAction } from "@/app/actions";
import { SEED_EMOJIS, SEED_TAG_NAMES } from "@/lib/data/seed";
import type { EventItem } from "@/lib/data/types";
import { isImageFile, resizeImageFile } from "@/lib/image";
import { participantStyle } from "@/lib/participants";
import { toReactionView, toggleTag } from "@/lib/reactions";
import { useDetail } from "./DetailContext";
import { MapPreview } from "./MapPreview";

type HakoTab = "plan" | "memory";

// ---- 共通の小さな見出しラベル (11px/700/letter-spacing.12em/#9a9a9a) ----
const SECTION_LABEL: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: ".12em",
  color: "var(--text-faint)",
};

function costLabel(cost: number | null | undefined): string {
  return cost != null ? `¥${cost.toLocaleString("ja-JP")}` : "未記録";
}

// 写真プレースホルダ (実画像アップロードは Sprint 8)。storagePath があれば画像を出す。
function PhotoTile({ src }: { src?: string }) {
  return (
    <div
      style={{
        height: 118,
        borderRadius: 6,
        background: "var(--bg-photo)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#c4c4c4"
          strokeWidth="1.5"
        >
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8.5" cy="9" r="1.5" />
          <path d="M4 17l5-5 4 4 3-3 4 4" />
        </svg>
      )}
    </div>
  );
}

// 「写真を追加」タイル (思い出タブ)。タップで端末の画像を選択 → リサイズ → アップロード。
function AddPhotoTile({
  uploading,
  onPick,
}: {
  uploading: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={uploading}
      className={uploading ? undefined : "tapscale"}
      aria-label="写真を追加"
      style={{
        height: 118,
        borderRadius: 6,
        background: "#fff",
        border: "1.5px dashed var(--border-2)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        cursor: uploading ? "default" : "pointer",
        color: "var(--text-muted)",
        fontFamily: "inherit",
      }}
    >
      {uploading ? (
        <span style={{ fontSize: 12, fontWeight: 700 }}>アップロード中…</span>
      ) : (
        <>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span style={{ fontSize: 12, fontWeight: 700 }}>写真を追加</span>
        </>
      )}
    </button>
  );
}

// 費用 + タグ (計画/思い出 両タブ共通)。編集ボタンで編集シートを開く。
function CostAndTags({
  event,
  onEdit,
}: {
  event: EventItem;
  onEdit: () => void;
}) {
  return (
    <div style={{ display: "flex", gap: 40 }}>
      <div>
        <div style={{ fontSize: 11, color: "var(--text-faint)", fontWeight: 600 }}>
          かかった費用
        </div>
        <div style={{ fontSize: 22, fontWeight: 900, marginTop: 4 }}>
          {costLabel(event.cost)}
        </div>
      </div>
      <div style={{ flex: 1 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ fontSize: 11, color: "var(--text-faint)", fontWeight: 600 }}>
            タグ
          </div>
          <button
            type="button"
            onClick={onEdit}
            className="tapscale"
            style={{
              border: "none",
              background: "transparent",
              color: "var(--accent)",
              fontSize: 11.5,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "inherit",
              padding: 0,
            }}
          >
            編集
          </button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {event.tags.length > 0 ? (
            event.tags.map((tg) => (
              <span
                key={tg}
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: "3px 10px",
                  borderRadius: 20,
                  border: "1px solid var(--bg-outer)",
                  color: "var(--text-muted)",
                }}
              >
                {tg}
              </span>
            ))
          ) : (
            <span style={{ fontSize: 12.5, color: "var(--text-fainter)" }}>未設定</span>
          )}
        </div>
      </div>
    </div>
  );
}

const DIVIDER: React.CSSProperties = {
  height: 1,
  background: "var(--border)",
  margin: "26px 0",
};

// ==================== 計画タブ ====================
function PlanPanel({ event, onEdit }: { event: EventItem; onEdit: () => void }) {
  return (
    <div style={{ padding: "22px 22px 40px", animation: "fadein .2s ease" }}>
      {/* 計画メモ */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <div style={SECTION_LABEL}>計画メモ</div>
        <button
          type="button"
          onClick={onEdit}
          className="tapscale"
          style={{
            border: "none",
            background: "transparent",
            color: "var(--accent)",
            fontSize: 11.5,
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "inherit",
            padding: 0,
          }}
        >
          編集
        </button>
      </div>
      {event.planNote ? (
        <div
          style={{
            fontSize: 14,
            lineHeight: 1.85,
            color: "var(--text-2)",
            whiteSpace: "pre-wrap",
          }}
        >
          {event.planNote}
        </div>
      ) : (
        <div style={{ fontSize: 13.5, color: "var(--text-fainter)" }}>
          まだ計画メモはありません。
        </div>
      )}

      {/* 場所 */}
      {event.place ? (
        <>
          <div style={DIVIDER} />
          <div style={{ ...SECTION_LABEL, marginBottom: 12 }}>場所</div>
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            <MapPreview
              lat={event.place.lat}
              lng={event.place.lng}
              title={event.place.name}
            />
            <div
              style={{
                padding: "13px 15px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 700 }}>{event.place.name}</div>
              {event.place.url ? (
                <span
                  style={{
                    fontSize: 12,
                    color: "var(--accent)",
                    fontWeight: 700,
                    flex: "none",
                  }}
                >
                  {event.place.url}
                </span>
              ) : null}
            </div>
          </div>
        </>
      ) : null}

      <div style={DIVIDER} />
      <CostAndTags event={event} onEdit={onEdit} />
    </div>
  );
}

// ==================== 思い出タブ ====================
function MemoryPanel({
  event,
  onEdit,
}: {
  event: EventItem;
  onEdit: () => void;
}) {
  const { refresh } = useDetail();
  const [adding, setAdding] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reactions = event.reactions.map(toReactionView);

  const addReaction = async (emoji: string) => {
    if (adding) return;
    setAdding(emoji);
    try {
      await addReactionAction(event.id, { emoji, by: "あなた" });
    } finally {
      setAdding(null);
    }
  };

  // ファイル選択 → クライアントでリサイズ(本体2000/サムネ400) → /api/upload へ送信。
  const onFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // 同じファイルを続けて選べるよう input はリセット。
    e.target.value = "";
    if (!file) return;
    if (!isImageFile(file)) {
      setUploadError("画像ファイルを選んでください。");
      return;
    }
    setUploadError(null);
    setUploading(true);
    try {
      const { full, thumb } = await resizeImageFile(file);
      const form = new FormData();
      form.append("eventId", event.id);
      form.append("full", full, "photo.jpg");
      form.append("thumb", thumb, "thumb.jpg");
      const res = await fetch("/api/upload", { method: "POST", body: form });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.error || "アップロードに失敗しました");
      }
      // サーバー側 store が更新済み。layout の events を再取得して即反映。
      refresh();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "アップロードに失敗しました。"
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ padding: "22px 22px 40px", animation: "fadein .2s ease" }}>
      {/* 写真 */}
      <div style={{ ...SECTION_LABEL, marginBottom: 12 }}>写真</div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={onFilePicked}
        style={{ display: "none" }}
      />
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 8,
          marginBottom: uploadError ? 10 : 26,
        }}
      >
        {/* サムネがあれば優先表示、無ければ本体。実写真は遅延読み込み。 */}
        {event.photos.map((ph) => (
          <PhotoTile
            key={ph.id}
            src={ph.thumbnailPath || ph.storagePath || undefined}
          />
        ))}
        {/* 追加タイルは常に末尾 (思い出タブから直接アップロード) */}
        <AddPhotoTile
          uploading={uploading}
          onPick={() => fileInputRef.current?.click()}
        />
      </div>
      {uploadError && (
        <div
          style={{
            fontSize: 12,
            color: "var(--accent)",
            fontWeight: 700,
            marginBottom: 24,
          }}
        >
          {uploadError}
        </div>
      )}

      {/* 思い出メモ */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 10,
        }}
      >
        <div style={SECTION_LABEL}>思い出メモ</div>
        <button
          type="button"
          onClick={onEdit}
          className="tapscale"
          style={{
            border: "none",
            background: "transparent",
            color: "var(--accent)",
            fontSize: 11.5,
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "inherit",
            padding: 0,
          }}
        >
          編集
        </button>
      </div>
      {event.memoryNote ? (
        <div
          style={{
            fontSize: 14,
            lineHeight: 1.9,
            color: "var(--text-2)",
            whiteSpace: "pre-wrap",
          }}
        >
          {event.memoryNote}
        </div>
      ) : (
        <div style={{ fontSize: 13.5, color: "var(--text-fainter)" }}>
          まだ思い出メモはありません。
        </div>
      )}

      <div style={DIVIDER} />
      <CostAndTags event={event} onEdit={onEdit} />

      {/* リアクション */}
      <div style={{ ...SECTION_LABEL, marginTop: 26, marginBottom: 14 }}>
        リアクション
      </div>
      {reactions.length > 0 ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 11,
            marginBottom: 16,
          }}
        >
          {reactions.map((r) => (
            <div
              key={r.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                animation: "pop .3s ease",
              }}
            >
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: r.avatarBg,
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 13,
                  fontWeight: 700,
                  flex: "none",
                }}
              >
                {r.initial}
              </div>
              <div
                style={{
                  background: "#fff",
                  border: "1px solid var(--border)",
                  borderRadius: 14,
                  borderTopLeftRadius: 4,
                  padding: "8px 13px",
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                }}
              >
                {r.emoji ? <span style={{ fontSize: 19 }}>{r.emoji}</span> : null}
                {r.hasComment ? (
                  <span style={{ fontSize: 13.5, color: "var(--text-2)" }}>
                    {r.comment}
                  </span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--text-fainter)", marginBottom: 16 }}>
          最初のリアクションを送ろう。
        </div>
      )}

      {/* 絵文字ピッカー */}
      <div
        style={{
          display: "flex",
          gap: 7,
          flexWrap: "wrap",
          background: "#fff",
          border: "1px solid var(--border)",
          borderRadius: 14,
          padding: 12,
        }}
      >
        {SEED_EMOJIS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => addReaction(ch)}
            disabled={!!adding}
            className="tapscale"
            aria-label={`${ch} のリアクションを追加`}
            style={{
              cursor: adding ? "default" : "pointer",
              fontSize: 22,
              width: 38,
              height: 38,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 10,
              border: "1px solid #eee",
              background: "#fff",
              fontFamily: "inherit",
              opacity: adding && adding !== ch ? 0.5 : 1,
            }}
          >
            {ch}
          </button>
        ))}
      </div>
    </div>
  );
}

// ==================== 編集シート (メモ / 費用 / タグ) ====================
function EditSheet({
  event,
  tab,
  onClose,
}: {
  event: EventItem;
  tab: HakoTab;
  onClose: () => void;
}) {
  const { refresh } = useDetail();
  const [planNote, setPlanNote] = useState(event.planNote ?? "");
  const [memoryNote, setMemoryNote] = useState(event.memoryNote ?? "");
  const [cost, setCost] = useState(event.cost != null ? String(event.cost) : "");
  const [tags, setTags] = useState<string[]>(event.tags);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    let costValue: number | null = null;
    const raw = cost.trim();
    if (raw !== "") {
      const n = Number(raw.replace(/[,，\s]/g, ""));
      if (!Number.isFinite(n) || n < 0) {
        setError("費用は0以上の数字で入力してください。");
        return;
      }
      costValue = Math.round(n);
    }
    setSaving(true);
    try {
      await updateEventAction(event.id, {
        planNote,
        memoryNote,
        cost: costValue,
        tags,
      });
      refresh();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。");
      setSaving(false);
    }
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
    resize: "vertical",
  };
  const LABEL: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: ".08em",
    color: "var(--text-faint)",
    marginBottom: 8,
    display: "block",
  };

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 70,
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
              {tab === "plan" ? "計画を編集" : "思い出を編集"}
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
          {/* メモ (タブに応じて計画 or 思い出) */}
          <div style={{ marginBottom: 20 }}>
            <label style={LABEL} htmlFor="ed-note">
              {tab === "plan" ? "計画メモ" : "思い出メモ"}
            </label>
            <textarea
              id="ed-note"
              value={tab === "plan" ? planNote : memoryNote}
              onChange={(e) =>
                tab === "plan"
                  ? setPlanNote(e.target.value)
                  : setMemoryNote(e.target.value)
              }
              rows={5}
              placeholder={
                tab === "plan"
                  ? "行き方・予約・持ち物など"
                  : "感想やエピソードを残そう"
              }
              style={FIELD}
            />
          </div>

          {/* 費用 */}
          <div style={{ marginBottom: 22 }}>
            <label style={LABEL} htmlFor="ed-cost">
              かかった費用 (円)
            </label>
            <input
              id="ed-cost"
              inputMode="numeric"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="未記録"
              style={{ ...FIELD, WebkitAppearance: "none", appearance: "none" }}
            />
          </div>

          {/* タグ (トグル) */}
          <div style={{ marginBottom: 8 }}>
            <span style={LABEL}>タグ</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {SEED_TAG_NAMES.map((name) => {
                const active = tags.includes(name);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setTags((t) => toggleTag(t, name))}
                    className="tapscale"
                    style={{
                      flex: "none",
                      fontSize: 12.5,
                      fontWeight: 700,
                      padding: "8px 15px",
                      borderRadius: 20,
                      background: active ? "var(--accent)" : "transparent",
                      color: active ? "#fff" : "var(--text-muted)",
                      border: `1px solid ${active ? "var(--accent)" : "var(--border-2)"}`,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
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
            {saving ? "保存中…" : "変更を保存"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== メインオーバーレイ ====================
export function DetailOverlay() {
  const { current, close, openEdit } = useDetail();
  const [tab, setTab] = useState<HakoTab>("plan");
  const [editOpen, setEditOpen] = useState(false);

  // 開いたハコが変わったら、フェーズに応じて既定タブを決める
  // (past=思い出 / それ以外=計画。mock_script.js open() に一致)。
  useEffect(() => {
    if (current) {
      setTab(current.phase === "past" ? "memory" : "plan");
      setEditOpen(false);
    }
  }, [current?.id, current?.phase]);

  if (!current) return null;
  const p = participantStyle(current.participants);
  const cover = current.photos.find((ph) => ph.storagePath)?.storagePath;

  const tabStyle = (active: boolean): React.CSSProperties => ({
    cursor: "pointer",
    fontSize: 14.5,
    fontWeight: 700,
    padding: 0,
    paddingBottom: 12,
    color: active ? "#1a1a1a" : "var(--text-fainter)",
    borderTop: "none",
    borderLeft: "none",
    borderRight: "none",
    borderBottom: `2px solid ${active ? "#1a1a1a" : "transparent"}`,
    background: "transparent",
    fontFamily: "inherit",
  });

  return (
    <div
      className="scr"
      style={{
        position: "absolute",
        inset: 0,
        background: "var(--bg-app)",
        zIndex: 50,
        overflowY: "auto",
        animation: "slideup .28s cubic-bezier(.2,.8,.2,1)",
      }}
    >
      {/* カバー */}
      <div
        style={{
          position: "relative",
          height: 230,
          background: "var(--bg-photo)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <svg
            width="40"
            height="40"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#c4c4c4"
            strokeWidth="1.3"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9" r="1.5" />
            <path d="M4 17l5-5 4 4 3-3 4 4" />
          </svg>
        )}
        <button
          onClick={close}
          className="tapscale"
          aria-label="閉じる"
          style={{
            position: "absolute",
            top: "calc(18px + env(safe-area-inset-top,0px))",
            left: 16,
            width: 38,
            height: 38,
            borderRadius: "50%",
            background: "#fff",
            border: "1px solid var(--bg-outer)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#1a1a1a"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
        <button
          onClick={() => openEdit(current)}
          className="tapscale"
          aria-label="予定を編集"
          style={{
            position: "absolute",
            top: "calc(18px + env(safe-area-inset-top,0px))",
            right: 16,
            width: 38,
            height: 38,
            borderRadius: "50%",
            background: "#fff",
            border: "1px solid var(--bg-outer)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="#1a1a1a">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </button>
      </div>

      {/* 見出し */}
      <div style={{ padding: "20px 22px 0" }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, color: p.labelColor }}>
          {p.label}
        </span>
        <div
          style={{
            fontSize: 26,
            fontWeight: 900,
            marginTop: 6,
            lineHeight: 1.12,
            letterSpacing: "-.01em",
          }}
        >
          {current.title}
        </div>
        <div style={{ fontSize: 13, color: "var(--text-muted)", marginTop: 5 }}>
          {current.dateLabel}
        </div>
      </div>

      {/* タブ */}
      <div
        style={{
          display: "flex",
          gap: 24,
          padding: "18px 22px 0",
          borderBottom: "1px solid var(--border)",
          marginTop: 16,
        }}
      >
        <button
          type="button"
          onClick={() => setTab("plan")}
          className="tapscale"
          style={tabStyle(tab === "plan")}
        >
          計画
        </button>
        <button
          type="button"
          onClick={() => setTab("memory")}
          className="tapscale"
          style={tabStyle(tab === "memory")}
        >
          思い出
        </button>
      </div>

      {tab === "plan" ? (
        <PlanPanel event={current} onEdit={() => setEditOpen(true)} />
      ) : (
        <MemoryPanel event={current} onEdit={() => setEditOpen(true)} />
      )}

      {editOpen && (
        <EditSheet event={current} tab={tab} onClose={() => setEditOpen(false)} />
      )}
    </div>
  );
}
