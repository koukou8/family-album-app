"use client";

import Link from "next/link";
import type { EventItem } from "@/lib/data/types";
import { participantStyle } from "@/lib/participants";
import { useDetail } from "./DetailContext";
import { PhotoIcon } from "./icons";

const SECTION_LABEL: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: ".12em",
  color: "var(--text-faint)",
};

// カバー写真 (サムネ優先)。無ければプレースホルダアイコン。実写真は遅延読み込み。
function PhotoThumb({ event, size }: { event: EventItem; size: number }) {
  const p = event.photos.find((ph) => ph.thumbnailPath || ph.storagePath);
  const src = p?.thumbnailPath || p?.storagePath;
  if (!src) return <PhotoIcon size={size} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

function Avatar({ initial, bg, overlap }: { initial: string; bg: string; overlap?: boolean }) {
  return (
    <div
      style={{
        width: 34,
        height: 34,
        borderRadius: "50%",
        background: bg,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 14,
        fontWeight: 700,
        border: "2px solid var(--bg-app)",
        marginLeft: overlap ? -10 : 0,
      }}
    >
      {initial}
    </div>
  );
}

export function HomeView({
  dateLabel,
  greeting,
  anniversary,
  anniversaryYears = 1,
  week,
  recent,
  memCount,
  costTotal,
}: {
  dateLabel: string;
  greeting: string;
  anniversary: EventItem | null;
  anniversaryYears?: number;
  week: EventItem[];
  recent: EventItem[];
  memCount: number;
  costTotal: string;
}) {
  const { open } = useDetail();

  return (
    <div className="scr screen-pad">
      {/* header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 34 }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--text-faint)", fontWeight: 500, letterSpacing: ".02em" }}>
            {dateLabel}
          </div>
          <div style={{ fontSize: 29, fontWeight: 900, marginTop: 6, lineHeight: 1.1, letterSpacing: "-.01em" }}>
            {greeting}
          </div>
        </div>
        <div style={{ display: "flex", marginTop: 6 }}>
          <Avatar initial="た" bg="#1a1a1a" />
          <Avatar initial="は" bg="#b0b0b0" overlap />
        </div>
      </div>

      {/* 1年前の今日 */}
      {anniversary && (
        <div
          onClick={() => open(anniversary.id)}
          className="tapscale"
          style={{ cursor: "pointer", display: "flex", gap: 16, alignItems: "center", marginBottom: 40 }}
        >
          <div style={{ flex: "none", width: 88, height: 88, borderRadius: 4, background: "var(--bg-photo)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
            <PhotoThumb event={anniversary} size={26} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: ".08em", color: "var(--accent)" }}>{anniversaryYears}年前の今日</div>
            <div style={{ fontSize: 19, fontWeight: 900, marginTop: 6, letterSpacing: "-.01em" }}>{anniversary.title}</div>
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 5, lineHeight: 1.5 }}>去年の今日、行ったね。ひらいて振り返る →</div>
          </div>
        </div>
      )}

      {/* 今日・今週の予定 */}
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={SECTION_LABEL}>今日・今週の予定</div>
        <Link href="/calendar" style={{ fontSize: 12, color: "var(--accent)", fontWeight: 700 }}>
          カレンダー →
        </Link>
      </div>
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 12, overflow: "hidden", marginBottom: 44 }}>
        {week.map((ev, i) => {
          const p = participantStyle(ev.participants);
          return (
            <div
              key={ev.id}
              onClick={() => open(ev.id)}
              className="tapscale"
              style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 14, padding: "14px 16px", borderTop: `1px solid ${i === 0 ? "transparent" : "var(--border)"}` }}
            >
              <div style={{ flex: "none", width: 40, textAlign: "center" }}>
                <div style={{ fontSize: 10.5, color: "var(--text-faint)", fontWeight: 600 }}>{ev.wd}</div>
                <div style={{ fontSize: 22, fontWeight: 900, lineHeight: 1 }}>{ev.d}</div>
              </div>
              <div style={{ width: 3, height: 34, borderRadius: 3, background: p.color }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ev.title}</div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: p.labelColor }}>{p.label}</span>
                  <span style={{ fontSize: 12, color: "var(--text-fainter)" }}>{ev.timeLabel}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 最近の思い出 */}
      <div style={{ ...SECTION_LABEL, marginBottom: 16 }}>最近の思い出</div>
      <div className="hscroll" style={{ display: "flex", gap: 14, overflowX: "auto", margin: "0 -22px", padding: "0 22px 4px" }}>
        {recent.map((m) => (
          <div
            key={m.id}
            onClick={() => open(m.id)}
            className="tapscale"
            style={{ cursor: "pointer", flex: "none", width: 150 }}
          >
            <div style={{ height: 112, borderRadius: 6, background: "var(--bg-photo)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              <PhotoThumb event={m} size={24} />
            </div>
            <div style={{ fontSize: 14, fontWeight: 700, marginTop: 10, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.title}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-faint)", marginTop: 2 }}>{m.dateLabel}</div>
          </div>
        ))}
      </div>

      {/* stats */}
      <div style={{ display: "flex", marginTop: 40, borderTop: "1px solid var(--border)", paddingTop: 22 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color: "var(--text-faint)", fontWeight: 600 }}>これまでの思い出</div>
          <div style={{ fontSize: 28, fontWeight: 900, marginTop: 4 }}>
            {memCount}
            <span style={{ fontSize: 13, color: "var(--text-faint)", fontWeight: 700, marginLeft: 3 }}>件</span>
          </div>
        </div>
        <Link href="/costs" className="tapscale" style={{ flex: 1, display: "block", cursor: "pointer" }}>
          <div style={{ fontSize: 11, color: "var(--text-faint)", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
            今年の旅行・外食費
            <span style={{ color: "var(--accent)", fontSize: 12, fontWeight: 700 }}>›</span>
          </div>
          <div style={{ fontSize: 28, fontWeight: 900, marginTop: 4 }}>¥{costTotal}</div>
        </Link>
      </div>
    </div>
  );
}
