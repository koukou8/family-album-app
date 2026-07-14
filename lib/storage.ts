import fs from "node:fs";
import path from "node:path";

// 画像ストレージ抽象 (サーバー専用)。
//  - local (DATA_BACKEND=local または R2 未設定): プロジェクト内 public/uploads/ に保存し、
//    /uploads/... の公開 URL を返す。
//  - R2 (DATA_BACKEND=supabase かつ R2_* 設定あり): S3 互換 API で put し、
//    R2_PUBLIC_BASE_URL 経由の公開 URL を返す (バケットが r2.dev 公開 or カスタムドメイン)。
//    ※ 署名付き URL 配信にしたい場合は getSignedUrl も用意 (下記 signObjectUrl)。
//
// どちらも同一インターフェース (putObject → { url })。呼び出し側 (API route) は
// バックエンドを意識しない。

export interface PutResult {
  url: string; // 表示に使う公開/署名 URL
  key: string; // ストレージ内のキー (パス)
}

// R2 設定が揃っているか。
export function r2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET
  );
}

// このリクエストで R2 を使うか (supabase バックエンド想定 + R2 設定あり)。
// local バックエンドでは常に public/uploads に保存する (認証情報不要で動く)。
export function useR2(): boolean {
  return process.env.DATA_BACKEND === "supabase" && r2Configured();
}

// 拡張子から content-type を推定 (対応外は octet-stream)。
export function contentTypeForExt(ext: string): string {
  const e = ext.replace(/^\./, "").toLowerCase();
  if (e === "jpg" || e === "jpeg") return "image/jpeg";
  if (e === "png") return "image/png";
  if (e === "webp") return "image/webp";
  if (e === "gif") return "image/gif";
  return "application/octet-stream";
}

// ---- local (public/uploads) ----

function uploadsDir(): string {
  return path.join(process.cwd(), "public", "uploads");
}

async function putLocal(
  key: string,
  data: Buffer
): Promise<PutResult> {
  const dir = uploadsDir();
  const full = path.join(dir, key);
  await fs.promises.mkdir(path.dirname(full), { recursive: true });
  await fs.promises.writeFile(full, data);
  // public/ 配下は /uploads/... で配信される。
  return { url: `/uploads/${key}`, key };
}

// ---- R2 (S3 互換) ----

async function putR2(
  key: string,
  data: Buffer,
  contentType: string
): Promise<PutResult> {
  // 動的 import (local ビルドで aws-sdk を評価しない / bundle を軽くする)。
  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
  });
  await client.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET,
      Key: key,
      Body: data,
      ContentType: contentType,
    })
  );
  const base = (process.env.R2_PUBLIC_BASE_URL || "").replace(/\/$/, "");
  if (base) {
    // 公開バケット (r2.dev / カスタムドメイン) の URL。
    return { url: `${base}/${key}`, key };
  }
  // 公開 URL 未設定なら署名付き URL を返す (非公開バケット配信)。
  const signed = await signObjectUrl(key);
  return { url: signed, key };
}

// R2 オブジェクトの署名付き取得 URL (非公開バケット配信用, 既定 7日)。
export async function signObjectUrl(
  key: string,
  expiresIn = 60 * 60 * 24 * 7
): Promise<string> {
  const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
  const { getSignedUrl } = await import("@aws-sdk/s3-request-presigner");
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID as string,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY as string,
    },
  });
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }),
    { expiresIn }
  );
}

// 統一インターフェース: key にオブジェクトを保存し公開/署名 URL を返す。
export async function putObject(
  key: string,
  data: Buffer,
  contentType: string
): Promise<PutResult> {
  if (useR2()) return putR2(key, data, contentType);
  return putLocal(key, data);
}
