// Asia/Tokyo 前提の日時ヘルパー。
// フォームの <input type="datetime-local"> / <input type="date"> と ISO(+09:00) を相互変換する。
// 実行環境の TZ に依存しないよう、+09:00 固定でパース・整形する。

const TZ_OFFSET = "+09:00";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

// ISO 文字列 -> JST の各フィールド { y,mo,d,h,mi }
function jstParts(iso: string) {
  const t = new Date(iso);
  // JST の壁時計を得るため、UTC ミリ秒に +9h して UTC ゲッターで読む
  const j = new Date(t.getTime() + 9 * 3600 * 1000);
  return {
    y: j.getUTCFullYear(),
    mo: j.getUTCMonth() + 1,
    d: j.getUTCDate(),
    h: j.getUTCHours(),
    mi: j.getUTCMinutes(),
  };
}

// ISO -> "YYYY-MM-DDTHH:mm" (datetime-local 用, JST 壁時計)
export function isoToLocalInput(iso: string): string {
  const p = jstParts(iso);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

// ISO -> "YYYY-MM-DD" (date 用, JST 壁時計)
export function isoToDateInput(iso: string): string {
  const p = jstParts(iso);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
}

// "YYYY-MM-DDTHH:mm" (JST 壁時計) -> ISO(+09:00)
export function localInputToIso(v: string): string {
  if (!v) return "";
  return `${v}:00${TZ_OFFSET}`;
}

// "YYYY-MM-DD" (JST) -> その日 00:00 の ISO(+09:00)
export function dateInputToIso(v: string, time = "00:00"): string {
  if (!v) return "";
  return `${v}T${time}:00${TZ_OFFSET}`;
}

// 2026年7月の {day} 日 00:00(JST) の datetime-local 既定値
export function julyDayDefault(day: number, hour = 9, minute = 0): string {
  return `2026-07-${pad(day)}T${pad(hour)}:${pad(minute)}`;
}
