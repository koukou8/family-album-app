import type { EventItem } from "./data/types";

// 「◯年前の今日」の純ロジック。
// 基準日 (JST の壁時計) に対して、過去の同じ月日 (month/day) の past ハコを抽出する。
// スキーマは追加せず starts_at から判定する (docs/spec.md「データモデル」/ family-app-spec §3.5)。
//
// 実行環境の TZ に依存しないよう、日時は +9h して UTC ゲッターで JST 壁時計を読む。

export interface JstYmd {
  y: number;
  mo: number; // 1-12
  d: number; // 1-31
}

// ISO 文字列 -> JST 壁時計の {y, mo, d}。
export function jstYmd(iso: string): JstYmd {
  const t = new Date(iso);
  const j = new Date(t.getTime() + 9 * 3600 * 1000);
  return {
    y: j.getUTCFullYear(),
    mo: j.getUTCMonth() + 1,
    d: j.getUTCDate(),
  };
}

// 2/29 起点の年に 2/29 が無い場合の同日判定に使う「実効的な (month,day)」。
// 基準日が 2/28 かつ非うるう年のとき、過去の 2/29 の記念日も「同日」として拾えるようにする。
// (2/29 を 2/28 に丸める慣習に合わせる。)
function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

// past イベント e が、基準 (baseMo, baseDay, baseYear) の「◯年前の今日」に該当するか。
// - 月日が一致し、かつ年が基準年より過去であること。
// - うるう年考慮: 基準日が 2/28 (非うるう年) の場合、過去の 2/29 も該当とみなす。
function matchesAnniversary(
  e: EventItem,
  baseYear: number,
  baseMo: number,
  baseDay: number,
  baseIsLeap: boolean
): boolean {
  const p = jstYmd(e.startsAt);
  if (p.y >= baseYear) return false; // 過去の年のみ。
  if (p.mo === baseMo && p.d === baseDay) return true;
  // うるう年の丸め: 非うるう年の 2/28 は、過去の 2/29 も同日として扱う。
  if (!baseIsLeap && baseMo === 2 && baseDay === 28 && p.mo === 2 && p.d === 29) {
    return true;
  }
  return false;
}

// 基準日 (ISO, 既定は現在時刻) に対する「◯年前の今日」該当ハコを、
// 新しい順 (starts_at 降順 = 直近の過去が先) に返す。past のみ対象。
export function anniversaryEvents(
  events: EventItem[],
  nowIso: string = new Date().toISOString()
): EventItem[] {
  const base = jstYmd(nowIso);
  const baseIsLeap = isLeapYear(base.y);
  return events
    .filter((e) => e.phase === "past")
    .filter((e) => matchesAnniversary(e, base.y, base.mo, base.d, baseIsLeap))
    .sort((a, b) => (a.startsAt < b.startsAt ? 1 : -1));
}

// ホームカード用: 「◯年前の今日」該当ハコを1件返す (最も直近の過去)。無ければ null。
export function anniversaryForHome(
  events: EventItem[],
  nowIso: string = new Date().toISOString()
): EventItem | null {
  const list = anniversaryEvents(events, nowIso);
  return list[0] ?? null;
}

// 「◯年前」の年差 (基準年 - イベント年)。ラベル表示に使う (例: 1 → "1年前の今日")。
export function yearsAgo(e: EventItem, nowIso: string = new Date().toISOString()): number {
  const base = jstYmd(nowIso);
  const p = jstYmd(e.startsAt);
  return base.y - p.y;
}
