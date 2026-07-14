import type { EventItem } from "./data/types";

// アルバムのクライアント側フィルタ (検索 + タグ絞り込み)。
// store.search と同じ意味論: title / planNote / memoryNote / place.name を横断部分一致、
// タグは AND (「すべて」/空はタグ絞り込みなし)。past イベントのみを対象にする前提で呼ぶ。

export const ALBUM_MAP_PIN_POSITIONS: { x: string; y: string }[] = [
  { x: "28%", y: "34%" },
  { x: "68%", y: "58%" },
  { x: "46%", y: "72%" },
  { x: "78%", y: "30%" },
];

export function matchesAlbumQuery(e: EventItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [e.title, e.planNote ?? "", e.memoryNote ?? "", e.place?.name ?? ""]
    .join("\n")
    .toLowerCase();
  return hay.includes(q);
}

export function matchesAlbumTag(e: EventItem, tag: string): boolean {
  if (!tag || tag === "すべて") return true;
  return e.tags.includes(tag);
}

export function filterAlbum(
  events: EventItem[],
  query: string,
  tag: string
): EventItem[] {
  return events.filter(
    (e) => matchesAlbumTag(e, tag) && matchesAlbumQuery(e, query)
  );
}

// マップのピン座標を割り当てる。mock の 4 点を先頭から使い、5件目以降は決定的に散らす。
// (疑似地図時代の名残。Sprint 6 で Leaflet 実地図に置換され、実座標 lat/lng を使う。)
export function albumPinPosition(index: number): { x: string; y: string } {
  const preset = ALBUM_MAP_PIN_POSITIONS[index];
  if (preset) return preset;
  // 5件目以降: 20%〜80% の格子状に決定的配置 (重複回避の簡易ハッシュ)。
  const cols = [22, 50, 78];
  const rows = [22, 46, 70, 88];
  const col = cols[index % cols.length];
  const row = rows[Math.floor(index / cols.length) % rows.length];
  return { x: `${col}%`, y: `${row}%` };
}

// ---- Sprint 6: Leaflet 実地図用のピン導出 ----
// アルバムのマップ (実地図) に置くピン。place が lat/lng を持つ past イベントのみ。
export interface AlbumMapPin {
  id: string;
  lat: number;
  lng: number;
  title: string;
}

export function albumMapPins(events: EventItem[]): AlbumMapPin[] {
  const pins: AlbumMapPin[] = [];
  for (const e of events) {
    const p = e.place;
    if (p && typeof p.lat === "number" && typeof p.lng === "number") {
      pins.push({ id: e.id, lat: p.lat, lng: p.lng, title: e.title });
    }
  }
  return pins;
}
