"use client";

import { useMemo, useState } from "react";
import type { EventItem, Participants } from "@/lib/data/types";
import { participantStyle } from "@/lib/participants";
import { useDetail } from "./DetailContext";

const ACCENT = "var(--accent)";
const WD = ["日", "月", "火", "水", "木", "金", "土"];

// 参加者色 (モック buildCells の marks と一致するドット色)
const DOT_COLOR: Record<Participants, string> = {
  both: ACCENT,
  me: "#1a1a1a",
  partner: "#b0b0b0",
};

// mock: 基準は 2026年7月。前後月移動でオフセット。
const BASE_YEAR = 2026;
const BASE_MONTH = 6; // 0-indexed = 7月
const TODAY_DAY = 7; // 当日 (2026-07-07)

interface Cell {
  key: number;
  label: string;
  day: number | null;
  isToday: boolean;
  isSelected: boolean;
  inMonth: boolean;
  dots: string[];
}

export function CalendarView() {
  const { events, open, openCreate } = useDetail();
  // 月オフセット (0 = 2026年7月)。selDay 既定 = 10 (モック)。
  const [monthOffset, setMonthOffset] = useState(0);
  const [selDay, setSelDay] = useState(10);

  const viewDate = useMemo(
    () => new Date(BASE_YEAR, BASE_MONTH + monthOffset, 1),
    [monthOffset]
  );
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth(); // 0-indexed
  const isBaseMonth = monthOffset === 0;

  // 当月の予定を { day: participants[] } に集約。
  // 基準月(2026年7月)は julyDay を優先し、モックのドット (8/9/10/20) を厳密再現。
  const daysWithEvents = useMemo(() => {
    const map = new Map<number, Participants[]>();
    for (const e of events) {
      let day: number | null = null;
      if (isBaseMonth) {
        if (e.julyDay != null) day = e.julyDay;
      } else {
        const s = new Date(e.startsAt);
        if (s.getFullYear() === year && s.getMonth() === month) {
          day = s.getDate();
        }
      }
      if (day == null) continue;
      const arr = map.get(day) ?? [];
      if (!arr.includes(e.participants)) arr.push(e.participants);
      map.set(day, arr);
    }
    return map;
  }, [events, isBaseMonth, year, month]);

  const cells = useMemo<Cell[]>(() => {
    const first = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const out: Cell[] = [];
    for (let i = 0; i < 42; i++) {
      const day = i - first + 1;
      const inMonth = day >= 1 && day <= daysInMonth;
      const parts = inMonth ? daysWithEvents.get(day) ?? [] : [];
      out.push({
        key: i,
        label: inMonth ? String(day) : "",
        day: inMonth ? day : null,
        isToday: inMonth && isBaseMonth && day === TODAY_DAY,
        isSelected: inMonth && day === selDay,
        inMonth,
        dots: parts.map((p) => DOT_COLOR[p]),
      });
    }
    return out;
  }, [year, month, daysWithEvents, isBaseMonth, selDay]);

  // 選択日の予定 (基準月は julyDay 一致、他月は日付一致)
  const selEvents = useMemo<EventItem[]>(() => {
    return events.filter((e) => {
      if (isBaseMonth) return e.julyDay === selDay;
      const s = new Date(e.startsAt);
      return (
        s.getFullYear() === year && s.getMonth() === month && s.getDate() === selDay
      );
    });
  }, [events, isBaseMonth, year, month, selDay]);

  const selWd = WD[new Date(year, month, selDay).getDay()];
  const selLabel = `${month + 1}月${selDay}日 (${selWd})`;
  const headerLabel = `${year}年 ${month + 1}月`;

  const goMonth = (delta: number) => {
    setMonthOffset((m) => m + delta);
    setSelDay(1);
  };

  return (
    <div className="scr" style={{ padding: "calc(26px + env(safe-area-inset-top,0px)) 20px 24px" }}>
      {/* ヘッダー: 年月 + 前後移動 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 24,
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: "-.01em" }}>
          {headerLabel}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            aria-label="前の月"
            onClick={() => goMonth(-1)}
            className="tapscale"
            style={navBtn}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="次の月"
            onClick={() => goMonth(1)}
            className="tapscale"
            style={navBtn}
          >
            ›
          </button>
        </div>
      </div>

      {/* 曜日ヘッダー */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7,1fr)",
          textAlign: "center",
          marginBottom: 10,
        }}
      >
        {WD.map((w) => (
          <div key={w} style={{ fontSize: 10.5, fontWeight: 700, color: "var(--text-faint)" }}>
            {w}
          </div>
        ))}
      </div>

      {/* 月グリッド */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 2 }}>
        {cells.map((c) => (
          <div
            key={c.key}
            onClick={() => {
              if (!c.inMonth || c.day == null) return;
              setSelDay(c.day);
            }}
            className={c.inMonth ? "tapscale" : undefined}
            style={{
              height: 50,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              paddingTop: 5,
              cursor: c.inMonth ? "pointer" : "default",
            }}
          >
            <div style={numStyle(c)}>{c.label}</div>
            <div style={{ display: "flex", gap: 3, marginTop: 5 }}>
              {c.dots.map((color, di) => (
                <div
                  key={di}
                  style={{ width: 5, height: 5, borderRadius: "50%", background: color }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 凡例 */}
      <div
        style={{
          display: "flex",
          gap: 16,
          justifyContent: "center",
          margin: "24px 0 4px",
        }}
      >
        <LegendItem color={ACCENT} label="ふたり" />
        <LegendItem color="#1a1a1a" label="自分だけ" />
        <LegendItem color="#b0b0b0" label="相手だけ" />
      </div>

      {/* 区切り線 + 選択日ラベル */}
      <div style={{ height: 1, background: "var(--border)", margin: "18px 0" }} />
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 14,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 900 }}>{selLabel}</div>
        <button
          type="button"
          onClick={() => openCreate(isBaseMonth ? selDay : undefined)}
          className="tapscale"
          style={{
            border: "none",
            background: "transparent",
            color: "var(--accent)",
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            fontFamily: "inherit",
            padding: 0,
          }}
        >
          + 予定を追加
        </button>
      </div>

      {/* 選択日の予定リスト / 空状態 */}
      {selEvents.length > 0 ? (
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          {selEvents.map((ev, i) => {
            const p = participantStyle(ev.participants);
            return (
              <div
                key={ev.id}
                onClick={() => open(ev.id)}
                className="tapscale"
                style={{
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 13,
                  padding: "15px 16px",
                  borderTop: `1px solid ${i === 0 ? "transparent" : "var(--border)"}`,
                }}
              >
                <div
                  style={{ width: 3, height: 34, borderRadius: 3, background: p.color }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{ev.title}</div>
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}
                  >
                    <span
                      style={{ fontSize: 11, fontWeight: 700, color: p.labelColor }}
                    >
                      {p.label}
                    </span>
                    <span style={{ fontSize: 12, color: "var(--text-fainter)" }}>
                      {ev.timeLabel}
                    </span>
                  </div>
                </div>
                <span style={{ color: "#c8c8c8" }}>›</span>
              </div>
            );
          })}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => openCreate(isBaseMonth ? selDay : undefined)}
          className="tapscale"
          style={{
            display: "block",
            width: "100%",
            textAlign: "center",
            color: "var(--text-fainter)",
            fontSize: 13,
            padding: "24px 0",
            border: "1px dashed var(--border-2)",
            borderRadius: 12,
            background: "transparent",
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          この日の予定はまだありません
        </button>
      )}
    </div>
  );
}

const navBtn: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 9,
  border: "1px solid var(--border-2)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "var(--text-muted)",
  background: "#fff",
  cursor: "pointer",
  fontSize: 18,
  lineHeight: 1,
  fontFamily: "inherit",
};

function numStyle(c: Cell): React.CSSProperties {
  const base: React.CSSProperties = {
    width: 30,
    height: 30,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    fontSize: 14,
  };
  if (!c.inMonth) return { ...base, color: "var(--text-disabled)", fontWeight: 400 };
  if (c.isSelected)
    return { ...base, background: ACCENT, color: "#fff", fontWeight: 900 };
  if (c.isToday)
    return {
      ...base,
      color: ACCENT,
      fontWeight: 900,
      border: `1.5px solid ${ACCENT}`,
    };
  return { ...base, color: "#1a1a1a", fontWeight: 500 };
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        fontSize: 11.5,
        color: "var(--text-muted)",
      }}
    >
      <span
        style={{ width: 9, height: 9, borderRadius: "50%", background: color }}
      />
      {label}
    </div>
  );
}
