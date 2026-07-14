// 費用集計ロジックの単体テスト (lib/costs.ts のミラー)。
// past+cost の年別/月別集計、grandTotal がホーム統計 (¥72,200) と一致することを検証する。
// 実行: node --test lib/costs.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

// --- lib/anniversary.ts jstYmd のミラー ---
function jstYmd(iso) {
  const t = new Date(iso);
  const j = new Date(t.getTime() + 9 * 3600 * 1000);
  return { y: j.getUTCFullYear(), mo: j.getUTCMonth() + 1, d: j.getUTCDate() };
}

// --- lib/costs.ts のミラー (実装と一致させている) ---
function isCostEvent(e) {
  return e.phase === "past" && e.cost != null;
}
function totalPastCost(events) {
  return events
    .filter((e) => e.phase === "past")
    .reduce((sum, e) => sum + (e.cost ?? 0), 0);
}
function summarizeCosts(events) {
  const targets = events.filter(isCostEvent);
  const byYear = new Map();
  for (const e of targets) {
    const { y, mo } = jstYmd(e.startsAt);
    if (!byYear.has(y)) byYear.set(y, new Map());
    const months = byYear.get(y);
    if (!months.has(mo)) months.set(mo, []);
    months.get(mo).push(e);
  }
  let maxMonthlyTotal = 0;
  const years = [...byYear.entries()]
    .map(([year, months]) => {
      const monthList = [...months.entries()]
        .map(([month, evs]) => {
          const sorted = [...evs].sort((a, b) => (a.startsAt < b.startsAt ? 1 : -1));
          const total = sorted.reduce((s, e) => s + (e.cost ?? 0), 0);
          if (total > maxMonthlyTotal) maxMonthlyTotal = total;
          return { month, total, count: sorted.length, events: sorted };
        })
        .sort((a, b) => b.month - a.month);
      const total = monthList.reduce((s, m) => s + m.total, 0);
      const count = monthList.reduce((s, m) => s + m.count, 0);
      return { year, total, count, months: monthList };
    })
    .sort((a, b) => b.year - a.year);
  return { grandTotal: totalPastCost(events), count: targets.length, years, maxMonthlyTotal };
}

// seed 相当 (past + cost ありの6件 + upcoming/コストなしを混ぜる)。
const EVENTS = [
  { id: "1", startsAt: "2026-06-14T15:00:00+09:00", phase: "past", cost: 42800 }, // 箱根 2026-06
  { id: "2", startsAt: "2026-07-10T19:00:00+09:00", phase: "upcoming", cost: null }, // 除外(upcoming)
  { id: "3", startsAt: "2026-05-03T10:00:00+09:00", phase: "past", cost: 11500 }, // 名古屋 2026-05
  { id: "4", startsAt: "2026-07-08T18:30:00+09:00", phase: "upcoming", cost: null }, // 除外
  { id: "5", startsAt: "2025-07-07T11:00:00+09:00", phase: "past", cost: 6800 }, // 江ノ島 2025-07
  { id: "6", startsAt: "2026-06-28T12:00:00+09:00", phase: "past", cost: 2100 }, // ラーメン 2026-06
  { id: "9", startsAt: "2025-08-01T18:00:00+09:00", phase: "past", cost: 3400 }, // 花火 2025-08
  { id: "10", startsAt: "2025-03-01T10:00:00+09:00", phase: "past", cost: 5600 }, // いちご 2025-03
];

test("grandTotal はホーム統計と一致する (72,200)", () => {
  assert.equal(summarizeCosts(EVENTS).grandTotal, 72200);
  assert.equal(totalPastCost(EVENTS), 72200);
});

test("cost ありの past は6件", () => {
  assert.equal(summarizeCosts(EVENTS).count, 6);
});

test("upcoming / cost なしは集計対象外", () => {
  assert.equal(isCostEvent({ phase: "upcoming", cost: 1000 }), false);
  assert.equal(isCostEvent({ phase: "past", cost: null }), false);
  assert.equal(isCostEvent({ phase: "past", cost: 0 }), true); // cost=0 は記録扱い
});

test("年別集計: 2026 と 2025 が新しい順で並ぶ", () => {
  const s = summarizeCosts(EVENTS);
  assert.deepEqual(s.years.map((y) => y.year), [2026, 2025]);
  // 2026: 42800 + 11500 + 2100 = 56400
  assert.equal(s.years[0].total, 56400);
  assert.equal(s.years[0].count, 3);
  // 2025: 6800 + 3400 + 5600 = 15800
  assert.equal(s.years[1].total, 15800);
  assert.equal(s.years[1].count, 3);
  // 年合計の和 = grandTotal
  assert.equal(s.years.reduce((a, y) => a + y.total, 0), 72200);
});

test("月別集計: 2026年6月は箱根+ラーメンで44,900 / 新しい月が先", () => {
  const s = summarizeCosts(EVENTS);
  const y2026 = s.years.find((y) => y.year === 2026);
  // 集計のある月: 6月(44900) と 5月(11500)。新しい月が先。
  assert.deepEqual(y2026.months.map((m) => m.month), [6, 5]);
  const jun = y2026.months.find((m) => m.month === 6);
  assert.equal(jun.total, 44900); // 42800 + 2100
  assert.equal(jun.count, 2);
  // 月内は新しい順 (starts_at 降順): 6/28 ラーメン(id6) → 6/14 箱根(id1)。
  assert.deepEqual(jun.events.map((e) => e.id), ["6", "1"]);
});

test("maxMonthlyTotal は最大の月合計 (44,900)", () => {
  assert.equal(summarizeCosts(EVENTS).maxMonthlyTotal, 44900);
});

test("空配列でも安全 (grandTotal 0 / years 空)", () => {
  const s = summarizeCosts([]);
  assert.equal(s.grandTotal, 0);
  assert.equal(s.count, 0);
  assert.deepEqual(s.years, []);
  assert.equal(s.maxMonthlyTotal, 0);
});
