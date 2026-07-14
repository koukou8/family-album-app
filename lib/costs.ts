import type { EventItem } from "./data/types";
import { jstYmd } from "./anniversary";

// 費用集計の純ロジック (spec 3.2「月間・年間の旅行/外食費を振り返れる簡易集計」)。
//
// 対象: past かつ cost が記録されている (null でない) ハコ。
//   - ホーム統計「今年の旅行・外食費」= 全 past の cost 合計 と整合させる (下記 grandTotal)。
//   - 年別 / 月別 に合算する。金額はすべて円 (整数)。JST 壁時計で年月を判定する。
//
// 表示側 (CostsView) はこの純データを受け取り、バー/一覧を描画するだけにする。

export interface MonthlyCost {
  month: number; // 1-12
  total: number; // その月の cost 合計 (円)
  count: number; // 件数
  events: EventItem[]; // その月のハコ (新しい順)
}

export interface YearlyCost {
  year: number;
  total: number; // その年の cost 合計 (円)
  count: number; // 件数
  months: MonthlyCost[]; // 集計のある月のみ (新しい月が先)
}

export interface CostSummary {
  grandTotal: number; // 全 past の cost 合計 (ホーム統計と一致)
  count: number; // cost ありの past 件数
  years: YearlyCost[]; // 集計のある年のみ (新しい年が先)
  maxMonthlyTotal: number; // バーの正規化用 (全月を通じた最大月合計)
}

// cost 集計の対象イベントか (past かつ cost が記録済み)。
export function isCostEvent(e: EventItem): boolean {
  return e.phase === "past" && e.cost != null;
}

// 全 past の cost 合計 (ホーム統計「今年の旅行・外食費」と同じ値)。
// ※ホームは past 全件を合算しているため、それに一致させる。
export function totalPastCost(events: EventItem[]): number {
  return events
    .filter((e) => e.phase === "past")
    .reduce((sum, e) => sum + (e.cost ?? 0), 0);
}

// events を年別・月別に集計する。集計のある年月のみを、新しい順に並べて返す。
export function summarizeCosts(events: EventItem[]): CostSummary {
  const targets = events.filter(isCostEvent);

  // year -> month -> events
  const byYear = new Map<number, Map<number, EventItem[]>>();
  for (const e of targets) {
    const { y, mo } = jstYmd(e.startsAt);
    if (!byYear.has(y)) byYear.set(y, new Map());
    const months = byYear.get(y)!;
    if (!months.has(mo)) months.set(mo, []);
    months.get(mo)!.push(e);
  }

  let maxMonthlyTotal = 0;

  const years: YearlyCost[] = [...byYear.entries()]
    .map(([year, months]) => {
      const monthList: MonthlyCost[] = [...months.entries()]
        .map(([month, evs]) => {
          const sorted = [...evs].sort((a, b) =>
            a.startsAt < b.startsAt ? 1 : -1
          );
          const total = sorted.reduce((s, e) => s + (e.cost ?? 0), 0);
          if (total > maxMonthlyTotal) maxMonthlyTotal = total;
          return { month, total, count: sorted.length, events: sorted };
        })
        .sort((a, b) => b.month - a.month); // 新しい月が先
      const total = monthList.reduce((s, m) => s + m.total, 0);
      const count = monthList.reduce((s, m) => s + m.count, 0);
      return { year, total, count, months: monthList };
    })
    .sort((a, b) => b.year - a.year); // 新しい年が先

  return {
    grandTotal: totalPastCost(events),
    count: targets.length,
    years,
    maxMonthlyTotal,
  };
}

// 円を日本語表記の文字列にする (¥ は付けない)。
export function yen(n: number): string {
  return n.toLocaleString("ja-JP");
}
