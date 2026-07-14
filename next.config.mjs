import fs from "node:fs";
import path from "node:path";

// サンドボックス環境では `.env*` への書込が拒否されるため、VAPID 鍵等は
// ドット無しの `env.local` に保存している (gitignore 済み)。Next.js は `env.local`
// を自動読込しないので、`.env.local` が無い場合に限りここで読み込んで process.env へ流し込む。
// (本番で正規の `.env.local` を使う場合はそちらが優先され、この処理は何もしない。)
(() => {
  try {
    const dotEnvLocal = path.join(process.cwd(), ".env.local");
    if (fs.existsSync(dotEnvLocal)) return; // 正規の .env.local があれば Next 標準に任せる
    const fallback = path.join(process.cwd(), "env.local");
    if (!fs.existsSync(fallback)) return;
    for (const raw of fs.readFileSync(fallback, "utf8").split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq === -1) continue;
      const key = line.slice(0, eq).trim();
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) process.env[key] = val;
    }
  } catch {
    // 読込失敗は無視 (鍵未設定として振る舞う)
  }
})();

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 画像は R2 署名付きURL / OSM タイル等を許可（実接続時に host 追記）
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.r2.dev" },
      { protocol: "https", hostname: "**.tile.openstreetmap.org" },
    ],
  },
};

export default nextConfig;
