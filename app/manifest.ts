import type { MetadataRoute } from "next";

// PWA manifest (Next.js が /manifest.webmanifest として配信する)。
// インストール可能・ホーム画面追加のための最小要件を満たす。
// アイコンは SVG (accent 背景 + ハコ/箱モチーフ, maskable) を使用する。
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ハコ",
    short_name: "ハコ",
    description: "夫婦の予定と思い出をひとつに。",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "ja",
    theme_color: "#d2553b",
    background_color: "#fafafa",
    categories: ["lifestyle", "productivity"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
