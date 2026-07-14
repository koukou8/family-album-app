"use client";

import { useEffect, useMemo, useState } from "react";
import {
  createEventAction,
  deleteEventAction,
  updateEventAction,
} from "@/app/actions";
import type { EventInput, Participants, Recurrence } from "@/lib/data/types";
import {
  isoToDateInput,
  isoToLocalInput,
  julyDayDefault,
  localInputToIso,
} from "@/lib/datetime";
import { useDetail } from "./DetailContext";

// ---- 選択肢定義 (モックの PC マップ / spec の色に一致) ----
const PARTICIPANT_OPTIONS: {
  value: Participants;
  label: string;
  color: string;
}[] = [
  { value: "both", label: "ふたり", color: "var(--accent)" },
  { value: "me", label: "自分だけ", color: "#1a1a1a" },
  { value: "partner", label: "相手だけ", color: "#b0b0b0" },
];

const RECURRENCE_OPTIONS: { value: Recurrence; label: string }[] = [
  { value: null, label: "なし" },
  { value: "weekly", label: "毎週" },
  { value: "monthly", label: "毎月" },
  { value: "yearly", label: "毎年" },
];

// リマインド候補 (分前)
const REMINDER_OPTIONS: { minutes: number; label: string }[] = [
  { minutes: 1440, label: "前日" },
  { minutes: 480, label: "当日朝" },
  { minutes: 120, label: "2時間前" },
  { minutes: 60, label: "1時間前" },
  { minutes: 10, label: "10分前" },
];

// ---- 共通スタイル ----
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

function Chip({
  active,
  activeColor,
  onClick,
  children,
}: {
  active: boolean;
  activeColor?: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  const bg = active ? activeColor ?? "#1a1a1a" : "transparent";
  const fg = active ? "#fff" : "var(--text-muted)";
  const bd = active ? activeColor ?? "#1a1a1a" : "var(--border-2)";
  return (
    <button
      type="button"
      onClick={onClick}
      className="tapscale"
      style={{
        flex: "none",
        fontSize: 12.5,
        fontWeight: 700,
        padding: "8px 15px",
        borderRadius: 20,
        background: bg,
        color: fg,
        border: `1px solid ${bd}`,
        cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      {children}
    </button>
  );
}

export function EventForm() {
  const { form, closeForm, refresh } = useDetail();

  // ---- フォーム状態 ----
  const editing = form?.mode === "edit" ? form.event : undefined;

  const initial = useMemo(() => {
    if (editing) {
      return {
        title: editing.title,
        start: isoToLocalInput(editing.startsAt),
        end: editing.endsAt ? isoToLocalInput(editing.endsAt) : "",
        startDate: isoToDateInput(editing.startsAt),
        endDate: editing.endsAt ? isoToDateInput(editing.endsAt) : "",
        allDay: editing.allDay,
        participants: editing.participants,
        recurrence: editing.recurrence,
        reminders: editing.reminderMinutes ?? [],
      };
    }
    const day = form?.defaultDay ?? 10;
    return {
      title: "",
      start: julyDayDefault(day, 9, 0),
      end: "",
      startDate: `2026-07-${String(day).padStart(2, "0")}`,
      endDate: "",
      allDay: false,
      participants: "both" as Participants,
      recurrence: null as Recurrence,
      reminders: [1440, 480] as number[],
    };
  }, [editing, form?.defaultDay]);

  const [title, setTitle] = useState(initial.title);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [allDay, setAllDay] = useState(initial.allDay);
  const [participants, setParticipants] = useState<Participants>(
    initial.participants
  );
  const [recurrence, setRecurrence] = useState<Recurrence>(initial.recurrence);
  const [reminders, setReminders] = useState<number[]>(initial.reminders);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // form が開き直された / 対象が変わったら初期化
  useEffect(() => {
    setTitle(initial.title);
    setStart(initial.start);
    setEnd(initial.end);
    setStartDate(initial.startDate);
    setEndDate(initial.endDate);
    setAllDay(initial.allDay);
    setParticipants(initial.participants);
    setRecurrence(initial.recurrence);
    setReminders(initial.reminders);
    setError(null);
    setConfirmDelete(false);
    setSaving(false);
  }, [initial]);

  if (!form) return null;

  const toggleReminder = (m: number) => {
    setReminders((r) =>
      r.includes(m) ? r.filter((x) => x !== m) : [...r, m].sort((a, b) => b - a)
    );
  };

  const buildInput = (): EventInput | null => {
    const t = title.trim();
    if (!t) {
      setError("タイトルを入力してください。");
      return null;
    }
    let startsAt: string;
    let endsAt: string | null;
    if (allDay) {
      if (!startDate) {
        setError("開始日を入力してください。");
        return null;
      }
      startsAt = `${startDate}T00:00:00+09:00`;
      endsAt = endDate ? `${endDate}T00:00:00+09:00` : null;
    } else {
      if (!start) {
        setError("開始日時を入力してください。");
        return null;
      }
      startsAt = localInputToIso(start);
      endsAt = end ? localInputToIso(end) : null;
    }
    return {
      title: t,
      startsAt,
      endsAt,
      allDay,
      participants,
      recurrence,
      reminderMinutes: reminders,
    };
  };

  const handleSave = async () => {
    const input = buildInput();
    if (!input) return;
    setSaving(true);
    setError(null);
    try {
      if (editing) {
        await updateEventAction(editing.id, input);
      } else {
        await createEventAction(input);
      }
      refresh();
      closeForm();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました。");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await deleteEventAction(editing.id);
      refresh();
      closeForm();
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
      {/* 背景オーバーレイ */}
      <div
        onClick={closeForm}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,.28)",
          animation: "fadein .2s ease",
        }}
      />
      {/* ボトムシート */}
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
        {/* ハンドル + ヘッダー */}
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
              {editing ? "予定を編集" : "予定をつくる"}
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="tapscale"
              aria-label="閉じる"
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                border: "none",
                background: "#efefef",
                color: "#6b6b6b",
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

        {/* スクロール本文 */}
        <div
          className="hscroll"
          style={{ overflowY: "auto", padding: "18px 22px 4px" }}
        >
          {/* タイトル */}
          <div style={{ marginBottom: 20 }}>
            <label style={LABEL} htmlFor="ef-title">
              タイトル
            </label>
            <input
              id="ef-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例: 結婚記念日ディナー"
              style={FIELD}
            />
          </div>

          {/* 終日フラグ */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "12px 13px",
              border: "1px solid var(--border-2)",
              borderRadius: 10,
              background: "#fff",
              marginBottom: 20,
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 700 }}>終日</span>
            <button
              type="button"
              role="switch"
              aria-checked={allDay}
              aria-label="終日"
              onClick={() => setAllDay((v) => !v)}
              className="tapscale"
              style={{
                position: "relative",
                width: 44,
                height: 26,
                borderRadius: 13,
                border: "none",
                cursor: "pointer",
                background: allDay ? "var(--accent)" : "#d6d6d6",
                transition: "background .15s",
              }}
            >
              <span
                style={{
                  position: "absolute",
                  top: 3,
                  left: allDay ? 21 : 3,
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: "#fff",
                  transition: "left .15s",
                }}
              />
            </button>
          </div>

          {/* 開始 / 終了 */}
          <div style={{ marginBottom: 20 }}>
            <label style={LABEL} htmlFor="ef-start">
              {allDay ? "開始日" : "開始日時"}
            </label>
            {allDay ? (
              <input
                id="ef-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                style={FIELD}
              />
            ) : (
              <input
                id="ef-start"
                type="datetime-local"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                style={FIELD}
              />
            )}
          </div>
          <div style={{ marginBottom: 22 }}>
            <label style={LABEL} htmlFor="ef-end">
              {allDay ? "終了日 (任意)" : "終了日時 (任意)"}
            </label>
            {allDay ? (
              <input
                id="ef-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                style={FIELD}
              />
            ) : (
              <input
                id="ef-end"
                type="datetime-local"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                style={FIELD}
              />
            )}
          </div>

          {/* 参加者 (3択セグメント) */}
          <div style={{ marginBottom: 22 }}>
            <span style={LABEL}>参加者</span>
            <div
              style={{
                display: "flex",
                border: "1px solid var(--border-2)",
                borderRadius: 10,
                overflow: "hidden",
              }}
            >
              {PARTICIPANT_OPTIONS.map((o, i) => {
                const active = participants === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setParticipants(o.value)}
                    className="tapscale"
                    style={{
                      flex: 1,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                      padding: "11px 4px",
                      border: "none",
                      borderLeft: i === 0 ? "none" : "1px solid var(--border-2)",
                      background: active ? o.color : "#fff",
                      color: active ? "#fff" : "var(--text-muted)",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: active ? "#fff" : o.color,
                      }}
                    />
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 繰り返し */}
          <div style={{ marginBottom: 22 }}>
            <span style={LABEL}>繰り返し</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {RECURRENCE_OPTIONS.map((o) => (
                <Chip
                  key={o.label}
                  active={recurrence === o.value}
                  activeColor="var(--accent)"
                  onClick={() => setRecurrence(o.value)}
                >
                  {o.label}
                </Chip>
              ))}
            </div>
          </div>

          {/* リマインド (複数可) */}
          <div style={{ marginBottom: 8 }}>
            <span style={LABEL}>リマインド</span>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {REMINDER_OPTIONS.map((o) => (
                <Chip
                  key={o.minutes}
                  active={reminders.includes(o.minutes)}
                  activeColor="var(--accent)"
                  onClick={() => toggleReminder(o.minutes)}
                >
                  {o.label}
                </Chip>
              ))}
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

          {/* 削除 (編集時) */}
          {editing && (
            <div style={{ marginTop: 26 }}>
              {confirmDelete ? (
                <div
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                  }}
                >
                  <span style={{ fontSize: 13, color: "var(--text-muted)", flex: 1 }}>
                    この予定を削除しますか？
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
                    onClick={handleDelete}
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
                    padding: "13px",
                    borderRadius: 10,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  この予定を削除
                </button>
              )}
            </div>
          )}
        </div>

        {/* フッター 保存ボタン (safe-area 対応) */}
        <div
          style={{
            padding: "14px 22px calc(16px + env(safe-area-inset-bottom,0px))",
            borderTop: "1px solid var(--border)",
            background: "var(--bg-app)",
          }}
        >
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="tapscale"
            style={{
              width: "100%",
              border: "none",
              background: "var(--accent)",
              color: "#fff",
              fontSize: 15,
              fontWeight: 700,
              padding: "15px",
              borderRadius: 12,
              cursor: saving ? "default" : "pointer",
              opacity: saving ? 0.6 : 1,
              fontFamily: "inherit",
              boxShadow: "0 8px 20px -8px rgba(210,85,59,.55)",
            }}
          >
            {saving ? "保存中…" : editing ? "変更を保存" : "この予定をつくる"}
          </button>
        </div>
      </div>
    </div>
  );
}
