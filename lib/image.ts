// クライアント側の画像リサイズ (ブラウザ専用)。
//  - アップロード前に canvas で本体 (長辺2000px) + サムネイル (長辺400px) を生成する。
//  - EXIF 回転は考慮しない簡易実装 (2人利用・スマホ撮影で概ね問題ない)。
//  - 出力は JPEG (透過不要・軽量)。元が小さければ拡大はしない。

export const FULL_MAX_EDGE = 2000;
export const THUMB_MAX_EDGE = 400;

export interface ResizedImage {
  full: Blob;
  thumb: Blob;
  width: number; // 本体の実サイズ
  height: number;
}

// File(画像) を HTMLImageElement に読み込む。
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("画像の読み込みに失敗しました"));
    };
    img.src = url;
  });
}

// 長辺 maxEdge に収まる寸法を計算 (元が小さければそのまま)。
export function fitWithin(
  w: number,
  h: number,
  maxEdge: number
): { w: number; h: number } {
  const longest = Math.max(w, h);
  if (longest <= maxEdge) return { w, h };
  const scale = maxEdge / longest;
  return { w: Math.round(w * scale), h: Math.round(h * scale) };
}

// img を指定寸法に描画して JPEG Blob を得る。
function drawToBlob(
  img: HTMLImageElement,
  w: number,
  h: number,
  quality: number
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas 2d コンテキストを取得できません");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("画像の書き出しに失敗しました"));
      },
      "image/jpeg",
      quality
    );
  });
}

// 画像 File → 本体(長辺2000) + サムネ(長辺400) の JPEG Blob。
export async function resizeImageFile(file: File): Promise<ResizedImage> {
  const img = await loadImage(file);
  const nat = { w: img.naturalWidth || img.width, h: img.naturalHeight || img.height };

  const fullDim = fitWithin(nat.w, nat.h, FULL_MAX_EDGE);
  const thumbDim = fitWithin(nat.w, nat.h, THUMB_MAX_EDGE);

  const full = await drawToBlob(img, fullDim.w, fullDim.h, 0.85);
  const thumb = await drawToBlob(img, thumbDim.w, thumbDim.h, 0.8);

  return { full, thumb, width: fullDim.w, height: fullDim.h };
}

// 画像として扱える MIME か (拡張子ではなく type を見る)。
export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/");
}
