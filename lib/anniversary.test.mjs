// 「◯年前の今日」抽出ロジックの単体テスト (lib/anniversary.ts のミラー)。
// 月日一致 / 年違い / うるう年考慮 を検証する。
// 実行: node --test lib/anniversary.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

// --- lib/anniversary.ts の JS ミラー (実装と一致させている) ---
function jstYmd(iso) {
  const t = new Date(iso);
  const j = new Date(t.getTime() + 9 * 3600 * 1000);
  return { y: j.getUTCFullYear(), mo: j.getUTCMonth() + 1, d: j.getUTCDate() };
}
function isLeapYear(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
function matchesAnniversary(e, baseYear, baseMo, baseDay, baseIsLeap) {
  const p = jstYmd(e.startsAt);
  if (p.y >= baseYear) return false;
  if (p.mo === baseMo && p.d === baseDay) return true;
  if (!baseIsLeap && baseMo === 2 && baseDay === 28 && p.mo === 2 && p.d === 29) return true;
  return false;
}
function anniversaryEvents(events, nowIso) {
  const base = jstYmd(nowIso);
  const baseIsLeap = isLeapYear(base.y);
  return events
    .filter((e) => e.phase === "past")
    .filter((e) => matchesAnniversary(e, base.y, base.mo, base.d, baseIsLeap))
    .sort((a, b) => (a.startsAt < b.startsAt ? 1 : -1));
}
function anniversaryForHome(events, nowIso) {
  return anniversaryEvents(events, nowIso)[0] ?? null;
}
function yearsAgo(e, nowIso) {
  return jstYmd(nowIso).y - jstYmd(e.startsAt).y;
}

// seed 相当 (関係する分だけ)
const EVENTS = [
  { id: "5", title: "江ノ島デート", startsAt: "2025-07-07T11:00:00+09:00", phase: "past" },
  { id: "9", title: "隅田川花火大会", startsAt: "2025-08-01T18:00:00+09:00", phase: "past" },
  { id: "1", title: "箱根温泉旅行", startsAt: "2026-06-14T15:00:00+09:00", phase: "past" },
  { id: "2", title: "結婚2周年ディナー", startsAt: "2026-07-10T19:00:00+09:00", phase: "upcoming" },
];

test("基準日 2026-07-07 では 江ノ島デート(2025-07-07) が該当", () => {
  const hit = anniversaryForHome(EVENTS, "2026-07-07T09:00:00+09:00");
  assert.ok(hit);
  assert.equal(hit.id, "5");
  assert.equal(yearsAgo(hit, "2026-07-07T09:00:00+09:00"), 1);
});

test("月日が一致しない日 (2026-07-08) では該当なし", () => {
  const hit = anniversaryForHome(EVENTS, "2026-07-08T09:00:00+09:00");
  assert.equal(hit, null);
});

test("upcoming (未来) は「◯年前の今日」に含めない", () => {
  // 2027-07-10 基準なら 結婚2周年ディナー(2026-07-10) は past 化するが、phase フラグで past のみ対象。
  const list = anniversaryEvents(EVENTS, "2027-07-10T09:00:00+09:00");
  assert.ok(!list.some((e) => e.id === "2")); // phase:upcoming は除外
});

test("同月日で年が過去のもののみ (基準年以降は除外)", () => {
  // 2025-07-07 基準では、江ノ島(2025-07-07)は「同年」なので該当しない。
  const hit = anniversaryForHome(EVENTS, "2025-07-07T09:00:00+09:00");
  assert.equal(hit, null);
});

test("複数該当は直近の過去が先頭 (starts_at 降順)", () => {
  const evs = [
    { id: "a", startsAt: "2023-05-04T10:00:00+09:00", phase: "past" },
    { id: "b", startsAt: "2025-05-04T10:00:00+09:00", phase: "past" },
    { id: "c", startsAt: "2024-05-04T10:00:00+09:00", phase: "past" },
  ];
  const list = anniversaryEvents(evs, "2026-05-04T09:00:00+09:00");
  assert.deepEqual(list.map((e) => e.id), ["b", "c", "a"]);
});

test("うるう年: 非うるう年 2/28 基準では過去の 2/29 も該当", () => {
  const evs = [{ id: "leap", startsAt: "2024-02-29T12:00:00+09:00", phase: "past" }];
  // 2025 は非うるう年。2/28 を「今日」とすると 2024-02-29 の記念日を拾う。
  const hit = anniversaryForHome(evs, "2025-02-28T09:00:00+09:00");
  assert.ok(hit);
  assert.equal(hit.id, "leap");
});

test("うるう年: うるう年 2/29 基準では 2/29 が厳密一致", () => {
  const evs = [{ id: "leap", startsAt: "2020-02-29T12:00:00+09:00", phase: "past" }];
  const hit = anniversaryForHome(evs, "2024-02-29T09:00:00+09:00");
  assert.ok(hit);
  assert.equal(hit.id, "leap");
  assert.equal(yearsAgo(hit, "2024-02-29T09:00:00+09:00"), 4);
});

test("うるう年: 非うるう年 2/28 基準で過去の 2/28 (非2/29) も普通に該当", () => {
  const evs = [{ id: "normal", startsAt: "2023-02-28T12:00:00+09:00", phase: "past" }];
  const hit = anniversaryForHome(evs, "2025-02-28T09:00:00+09:00");
  assert.ok(hit);
  assert.equal(hit.id, "normal");
});
