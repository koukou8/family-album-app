// Leaflet の accent 雫ピン (モックの SVG) を L.divIcon で生成するヘルパー。
//
// デフォルトマーカー (marker-icon.png / marker-shadow.png) は Next の bundler 下で
// 404 になりがちなので使わない。代わりに mock_body.html の雫マーカー
//   M15 37C15 37 28 24 28 14A13 13 0 1 0 2 14C2 24 15 37 15 37Z (fill accent / stroke 白)
//   + 白丸 (cx15 cy14 r5)
// を SVG の divIcon にして、画像アセット取得を一切不要にする。
//
// このモジュールは leaflet(=window 依存) を import するため、必ず
// クライアント専用 (LeafletMap 経由 = dynamic ssr:false) からのみ読み込むこと。
import L from "leaflet";

const PIN_SVG = (accent: string) => `
<svg width="30" height="38" viewBox="0 0 30 38" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M15 37C15 37 28 24 28 14A13 13 0 1 0 2 14C2 24 15 37 15 37Z"
        fill="${accent}" stroke="#fff" stroke-width="2.5"/>
  <circle cx="15" cy="14" r="5" fill="#fff"/>
</svg>`;

// タイトルラベル (白ピル) 付きの雫ピン。ラベルはピンの上に被せる (mock 準拠)。
function markerHtml(title: string | undefined, accent: string): string {
  const label =
    title && title.length
      ? `<div class="hako-pin-label">${escapeHtml(title)}</div>`
      : "";
  return `<div class="hako-pin">${PIN_SVG(accent)}${label}</div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// accent は CSS 変数を解決できない (SVG 内 string) ため直接色を渡す。
const ACCENT = "#d2553b";

export function dropIcon(title?: string): L.DivIcon {
  return L.divIcon({
    html: markerHtml(title, ACCENT),
    className: "hako-pin-wrap", // 既定の白背景/枠を消すため空クラス + CSS で無効化
    iconSize: [30, 38],
    iconAnchor: [15, 37], // 雫の先端を座標に合わせる
    popupAnchor: [0, -34],
  });
}
