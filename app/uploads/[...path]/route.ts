import { NextRequest } from "next/server";
import fs from "node:fs";
import path from "node:path";

// ローカル保存 (public/uploads) の画像を配信するルートハンドラ。
//
// なぜ必要か: Next.js の production (`next start`) は、ビルド後に public/ へ書き足した
// ファイルを静的配信しない (静的マニフェストがビルド時に固定されるため)。
// アップロードした写真は実行時に書き込まれるので、この動的ルートで読み出して返す。
// dev では public 静的配信でも見えるが、両環境で一貫させるため常にこのルートを URL に使う。
//
// R2 バックエンド時は絶対 URL (R2_PUBLIC_BASE_URL / 署名 URL) を使うため、このルートは通らない。

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;

  // パストラバーサル防止: 各セグメントを検証し、正規化後も uploads 配下に収まることを確認。
  if (!segments || segments.some((s) => s.includes("..") || s.includes("/") || s.includes("\\"))) {
    return new Response("Bad Request", { status: 400 });
  }

  const uploadsRoot = path.join(process.cwd(), "public", "uploads");
  const filePath = path.join(uploadsRoot, ...segments);
  const normalized = path.normalize(filePath);
  if (!normalized.startsWith(uploadsRoot + path.sep)) {
    return new Response("Forbidden", { status: 403 });
  }

  let data: Buffer;
  try {
    data = await fs.promises.readFile(normalized);
  } catch {
    return new Response("Not Found", { status: 404 });
  }

  const ext = path.extname(normalized).toLowerCase();
  const contentType = CONTENT_TYPES[ext] || "application/octet-stream";

  return new Response(new Uint8Array(data), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      // アップロード画像は不変 (ファイル名がユニーク)。強めにキャッシュ。
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
