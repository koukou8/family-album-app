"use client";

import { useMemo, useState } from "react";
import { ALBUM_TAG_FILTERS } from "@/lib/data/seed";
import type { EventItem } from "@/lib/data/types";
import { albumMapPins, filterAlbum } from "@/lib/album";
import { useDetail } from "./DetailContext";
import { PhotoIcon } from "./icons";
import { LeafletMapDynamic } from "./LeafletMapDynamic";
import type { MapPin } from "./LeafletMap";

type AlbumMode = "grid" | "map";

// mock_body.html「ALBUM」セクションを忠実に再現。
// 見出し + グリッド/マップトグル、検索バー、タグチップ横スクロール、
// グリッド(2列) / マップ(430px疑似地図 + accent雫ピン)。past イベントを表示。
// 検索(タイトル/計画メモ/思い出メモ/場所名の横断部分一致) と タグは AND、
// マップのピンにも反映される。
export function AlbumView({ pastEvents }: { pastEvents: EventItem[] }) {
  const { open } = useDetail();
  const [mode, setMode] = useState<AlbumMode>("grid");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("すべて");

  const filtered = useMemo(
    () => filterAlbum(pastEvents, query, tag),
    [pastEvents, query, tag]
  );

  return (
    <div className="scr screen-pad">
      {/* 見出し + トグル */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 18,
        }}
      >
        <div style={{ fontSize: 27, fontWeight: 900, letterSpacing: "-.01em" }}>
          アルバム
        </div>
        <div
          style={{
            display: "flex",
            border: "1px solid var(--border-2)",
            borderRadius: 9,
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            onClick={() => setMode("grid")}
            className="tapscale"
            style={{
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 700,
              padding: "7px 13px",
              background: mode === "grid" ? "#1a1a1a" : "transparent",
              color: mode === "grid" ? "#fff" : "var(--text-faint)",
              border: "none",
              fontFamily: "inherit",
            }}
          >
            グリッド
          </button>
          <button
            type="button"
            onClick={() => setMode("map")}
            className="tapscale"
            style={{
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 700,
              padding: "7px 13px",
              background: mode === "map" ? "#1a1a1a" : "transparent",
              color: mode === "map" ? "#fff" : "var(--text-faint)",
              borderLeft: "1px solid var(--border-2)",
              borderTop: "none",
              borderRight: "none",
              borderBottom: "none",
              fontFamily: "inherit",
            }}
          >
            マップ
          </button>
        </div>
      </div>

      {/* 検索バー */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 9,
          background: "#fff",
          border: "1px solid var(--border-2)",
          borderRadius: 10,
          padding: "11px 13px",
          marginBottom: 16,
        }}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#b0b0b0"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4-4" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="タイトル・メモ・場所を検索"
          aria-label="アルバムを検索"
          style={{
            flex: 1,
            border: "none",
            outline: "none",
            background: "transparent",
            fontSize: 13.5,
            fontFamily: "inherit",
            color: "var(--text)",
            padding: 0,
            minWidth: 0,
          }}
        />
      </div>

      {/* タグチップ横スクロール */}
      <div
        className="hscroll"
        style={{
          display: "flex",
          gap: 8,
          overflowX: "auto",
          margin: "0 -20px 20px",
          padding: "0 20px",
        }}
      >
        {ALBUM_TAG_FILTERS.map((name) => {
          const active = tag === name;
          return (
            <button
              key={name}
              type="button"
              onClick={() => setTag(name)}
              className="tapscale"
              style={{
                flex: "none",
                fontSize: 12.5,
                fontWeight: 700,
                padding: "7px 14px",
                borderRadius: 20,
                background: active ? "#1a1a1a" : "transparent",
                color: active ? "#fff" : "var(--text-muted)",
                border: `1px solid ${active ? "#1a1a1a" : "var(--border-2)"}`,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              {name}
            </button>
          );
        })}
      </div>

      {mode === "grid" ? (
        <GridView items={filtered} onOpen={open} />
      ) : (
        <MapView items={filtered} onOpen={open} />
      )}
    </div>
  );
}

// ==================== グリッド (2列) ====================
function GridView({
  items,
  onOpen,
}: {
  items: EventItem[];
  onOpen: (id: string) => void;
}) {
  if (items.length === 0) return <EmptyState />;
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "18px 12px",
      }}
    >
      {items.map((a) => {
        // カバー: サムネがあれば優先 (一覧は軽く)、無ければ本体。
        const coverPhoto = a.photos.find((ph) => ph.thumbnailPath || ph.storagePath);
        const cover = coverPhoto?.thumbnailPath || coverPhoto?.storagePath;
        return (
        <div
          key={a.id}
          onClick={() => onOpen(a.id)}
          className="tapscale"
          style={{ cursor: "pointer" }}
        >
          <div
            style={{
              borderRadius: 6,
              height: 130,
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
                loading="lazy"
                decoding="async"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              <PhotoIcon size={26} />
            )}
          </div>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              marginTop: 9,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {a.title}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>
            {a.dateLabel}
          </div>
        </div>
        );
      })}
    </div>
  );
}

// ==================== マップ (430px Leaflet + OpenStreetMap) ====================
// past イベントのうち place(lat/lng) を持つものを実地図にピン表示する。
// 検索/タグ絞り込み後の items がそのままピンに反映される。ピンタップで詳細を開く。
function MapView({
  items,
  onOpen,
}: {
  items: EventItem[];
  onOpen: (id: string) => void;
}) {
  const pins: MapPin[] = useMemo(
    () =>
      albumMapPins(items).map((p) => ({
        ...p,
        onClick: () => onOpen(p.id),
      })),
    [items, onOpen]
  );

  return (
    <div
      style={{
        position: "relative",
        borderRadius: 10,
        overflow: "hidden",
        height: 430,
        border: "1px solid var(--border-2)",
      }}
    >
      {pins.length > 0 ? (
        <LeafletMapDynamic pins={pins} height={430} radius={0} />
      ) : (
        <div
          style={{
            height: 430,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            color: "var(--text-fainter)",
            fontSize: 13,
            padding: "0 24px",
            background: "#eef0f1",
          }}
        >
          {items.length === 0
            ? "該当する思い出はありません"
            : "地図に表示できる場所がありません"}
        </div>
      )}
    </div>
  );
}

function EmptyState() {
  return (
    <div
      style={{
        textAlign: "center",
        color: "var(--text-fainter)",
        fontSize: 13,
        padding: "40px 0",
        border: "1px dashed var(--border-2)",
        borderRadius: 12,
      }}
    >
      該当する思い出はありません
    </div>
  );
}
