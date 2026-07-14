"use client";

// ハコ詳細「計画」タブの場所プレビュー地図 (120px)。
//
// Sprint 6: 疑似地図 → Leaflet + OpenStreetMap の実地図に置換。
// place が lat/lng を持つ場合はその場所を中心にした小地図 + 単一の accent 雫ピン。
// 操作は最小 (ドラッグ/ズーム無効) にしてカード内で暴れないようにする。
// lat/lng が無い場合は従来相当の簡易プレースホルダ (場所名は呼び出し側で表示)。
import { LeafletMapDynamic } from "./LeafletMapDynamic";
import type { MapPin } from "./LeafletMap";

const PREVIEW_HEIGHT = 120;

export function MapPreview({
  lat,
  lng,
  title,
}: {
  lat?: number;
  lng?: number;
  title?: string;
}) {
  const hasCoords = typeof lat === "number" && typeof lng === "number";

  if (!hasCoords) {
    // 座標なし: 簡易プレースホルダ (地図は出さず、場所名リンクは呼び出し側が表示)。
    return (
      <div
        style={{
          height: PREVIEW_HEIGHT,
          background: "#eef0f1",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "var(--text-fainter)",
          fontSize: 12,
        }}
      >
        地図情報はありません
      </div>
    );
  }

  const pin: MapPin = {
    id: "place",
    lat: lat as number,
    lng: lng as number,
    title: title ?? "",
    // 詳細内の小地図はナビゲーションしないので onClick なし (Popup も出さない)。
  };

  return (
    <LeafletMapDynamic
      pins={[pin]}
      height={PREVIEW_HEIGHT}
      center={[lat as number, lng as number]}
      zoom={14}
      radius={0}
      interactive={false}
      showPopups={false}
    />
  );
}
