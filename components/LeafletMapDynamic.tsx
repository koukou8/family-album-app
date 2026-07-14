"use client";

// LeafletMap を SSR 無効で動的 import するラッパー。
//
// Leaflet は window 依存なので、実地図を使う画面はこのラッパー越しに読み込む
// (LeafletMap を直接 import しないこと)。マウント前 (地図 JS ロード中) は
// 同じ高さのプレースホルダを出してレイアウトのガタつきを防ぐ。
import dynamic from "next/dynamic";
import type { LeafletMapProps } from "./LeafletMap";

function MapPlaceholder({
  height,
  radius = 10,
}: {
  height: number;
  radius?: number;
}) {
  return (
    <div
      aria-hidden
      style={{
        height,
        width: "100%",
        borderRadius: radius,
        background: "#eef0f1",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-fainter)",
        fontSize: 12,
      }}
    >
      地図を読み込み中…
    </div>
  );
}

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => null,
});

export function LeafletMapDynamic(props: LeafletMapProps) {
  return (
    <div style={{ position: "relative", height: props.height, width: "100%" }}>
      {/* ロード中プレースホルダ (地図がマウントされると上に重なって隠れる) */}
      <div style={{ position: "absolute", inset: 0 }}>
        <MapPlaceholder height={props.height} radius={props.radius} />
      </div>
      <div style={{ position: "relative" }}>
        <LeafletMap {...props} />
      </div>
    </div>
  );
}
