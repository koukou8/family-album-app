import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/lib/data";
import { putObject, contentTypeForExt, useR2 } from "@/lib/storage";

// 写真アップロード API。
//  - クライアントで canvas リサイズ済みの本体 (長辺2000px) + サムネイル (長辺400px) を
//    multipart/form-data で受け取り、ストレージへ保存して photos に紐付ける。
//  - DATA_BACKEND=local (または R2 未設定): public/uploads/ に保存 (認証情報不要)。
//  - DATA_BACKEND=supabase かつ R2_* 設定あり: R2 (S3 互換) に put + 公開/署名 URL。
//  - 保存後に store.addPhoto(eventId, {storagePath, thumbnailPath}) を呼び、更新後の event を返す。
//
// フォームフィールド:
//   eventId : 紐付け先ハコ ID (必須)
//   full    : リサイズ済み画像 (Blob, 必須)
//   thumb   : サムネイル画像 (Blob, 任意。無ければ full を流用)

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 拡張子をファイル名/型から推定 (既定 jpg)。
function extFromFile(file: File): string {
  const type = file.type || "";
  if (type.includes("png")) return "png";
  if (type.includes("webp")) return "webp";
  if (type.includes("gif")) return "gif";
  if (type.includes("jpeg") || type.includes("jpg")) return "jpg";
  const name = file.name || "";
  const m = name.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toLowerCase() : "jpg";
}

function randomKeyBase(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rand}`;
}

export async function POST(req: NextRequest) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid form data" },
      { status: 400 }
    );
  }

  const eventId = String(form.get("eventId") ?? "").trim();
  const full = form.get("full");
  const thumb = form.get("thumb");

  if (!eventId) {
    return NextResponse.json({ ok: false, error: "eventId is required" }, { status: 400 });
  }
  if (!(full instanceof File) || full.size === 0) {
    return NextResponse.json({ ok: false, error: "full image is required" }, { status: 400 });
  }

  // サイズ上限 (リサイズ済みなので緩め: 10MB)。
  const MAX = 10 * 1024 * 1024;
  if (full.size > MAX || (thumb instanceof File && thumb.size > MAX)) {
    return NextResponse.json({ ok: false, error: "file too large" }, { status: 413 });
  }

  const store = getStore();

  // 対象ハコの存在確認 (無効な eventId で孤児ファイルを作らない)。
  try {
    const ev = await store.getEvent(eventId);
    if (!ev) {
      return NextResponse.json({ ok: false, error: "event not found" }, { status: 404 });
    }
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "event lookup failed", message: (e as Error).message },
      { status: 500 }
    );
  }

  try {
    const base = randomKeyBase();
    const fullExt = extFromFile(full);
    const fullKey = `${eventId}/${base}.${fullExt}`;
    const fullBuf = Buffer.from(await full.arrayBuffer());
    const fullRes = await putObject(fullKey, fullBuf, contentTypeForExt(fullExt));

    let thumbUrl = fullRes.url;
    if (thumb instanceof File && thumb.size > 0) {
      const thumbExt = extFromFile(thumb);
      const thumbKey = `${eventId}/${base}-thumb.${thumbExt}`;
      const thumbBuf = Buffer.from(await thumb.arrayBuffer());
      const thumbRes = await putObject(thumbKey, thumbBuf, contentTypeForExt(thumbExt));
      thumbUrl = thumbRes.url;
    }

    const event = await store.addPhoto(eventId, {
      storagePath: fullRes.url,
      thumbnailPath: thumbUrl,
      takenAt: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      storage: useR2() ? "r2" : "local",
      storagePath: fullRes.url,
      thumbnailPath: thumbUrl,
      event,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "upload failed", message: (e as Error).message },
      { status: 500 }
    );
  }
}
