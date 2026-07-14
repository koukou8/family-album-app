"use client";

// 共通の Leaflet + OpenStreetMap 地図コンポーネント。
//
// SSR 厳禁: leaflet は window に依存するため、このコンポーネントは必ず
// `next/dynamic(() => import(...), { ssr: false })` 経由でクライアントのみ描画する
// (LeafletMapDynamic 参照)。ここで直接 import すると SSR で ReferenceError になる。
//
// - MapContainer + TileLayer(OSM) + Marker(divIcon 雫) + Popup
// - デフォルトマーカー画像は使わず divIcon(SVG) にして画像 404 を回避
// - OSM 帰属表記 (© OpenStreetMap contributors) を attribution に含める
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { dropIcon } from "./leaflet-icon";

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  title: string;
  onClick?: () => void;
}

export interface LeafletMapProps {
  pins: MapPin[];
  height: number;
  center?: [number, number]; // 未指定時はピンから算出
  zoom?: number; // center 指定時のズーム / 単一ピン時のズーム
  radius?: number; // 角丸 (px)
  interactive?: boolean; // false でドラッグ/ズーム操作を無効 (詳細の小地図向け)
  showPopups?: boolean; // ピンクリックで Popup を出すか (既定 true)
}

const OSM_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// 全ピンが収まるように fitBounds する内部コンポーネント。
// center/zoom が明示されている場合 (単一ピンの小地図など) は fitBounds しない。
function FitToPins({
  pins,
  explicitView,
}: {
  pins: MapPin[];
  explicitView: boolean;
}) {
  const map = useMap();
  useEffect(() => {
    if (explicitView) return;
    if (pins.length === 0) return;
    if (pins.length === 1) {
      map.setView([pins[0].lat, pins[0].lng], 13);
      return;
    }
    const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
  }, [map, pins, explicitView]);
  return null;
}

// Leaflet は初期表示時にコンテナサイズを取り違えることがある (タイルが欠ける)。
// マウント直後に invalidateSize してタイルを敷き直す。
function InvalidateOnMount() {
  const map = useMap();
  useEffect(() => {
    const id = window.setTimeout(() => map.invalidateSize(), 0);
    return () => window.clearTimeout(id);
  }, [map]);
  return null;
}

export default function LeafletMap({
  pins,
  height,
  center,
  zoom,
  radius = 10,
  interactive = true,
  showPopups = true,
}: LeafletMapProps) {
  // 初期 center/zoom: 明示があればそれ、無ければ東京中心・zoom 9 (fitBounds が後で調整)。
  const initialCenter: [number, number] = center ?? [35.68, 139.7];
  const initialZoom = zoom ?? 9;
  const explicitView = center != null && zoom != null;

  return (
    <MapContainer
      center={initialCenter}
      zoom={initialZoom}
      scrollWheelZoom={interactive}
      dragging={interactive}
      doubleClickZoom={interactive}
      zoomControl={interactive}
      touchZoom={interactive}
      boxZoom={interactive}
      keyboard={interactive}
      attributionControl
      style={{ height, width: "100%", borderRadius: radius, zIndex: 0 }}
    >
      <TileLayer url={OSM_URL} attribution={OSM_ATTRIBUTION} maxZoom={19} />
      <InvalidateOnMount />
      <FitToPins pins={pins} explicitView={explicitView} />
      {pins.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={dropIcon(p.title)}
          eventHandlers={p.onClick ? { click: () => p.onClick!() } : undefined}
        >
          {showPopups ? (
            <Popup>
              <button
                type="button"
                onClick={p.onClick}
                style={{
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  margin: 0,
                  fontSize: 13,
                  fontWeight: 700,
                  color: p.onClick ? "var(--accent, #d2553b)" : "#1a1a1a",
                  cursor: p.onClick ? "pointer" : "default",
                  fontFamily: "inherit",
                }}
              >
                {p.title}
              </button>
            </Popup>
          ) : null}
        </Marker>
      ))}
    </MapContainer>
  );
}
