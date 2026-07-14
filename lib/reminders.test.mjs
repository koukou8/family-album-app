// 予定リマインド抽出ロジックの単体テスト (lib/reminders.ts のミラー)。
// 「分前ウィンドウ」判定を検証する。
// 実行: node --test lib/reminders.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

// --- lib/reminders.ts の JS ミラー (実装と一致) ---
function dueReminders(events, nowIso, windowMinutes = 24 * 60) {
  const now = new Date(nowIso).getTime();
  const windowStart = now - windowMinutes * 60 * 1000;
  const hits = [];
  for (const e of events) {
    const startMs = new Date(e.startsAt).getTime();
    if (startMs <= now) continue;
    for (const minutes of e.reminderMinutes ?? []) {
      const fireMs = startMs - minutes * 60 * 1000;
      if (fireMs > windowStart && fireMs <= now) {
        hits.push({ event: e, minutes, fireAtIso: new Date(fireMs).toISOString() });
      }
    }
  }
  hits.sort((a, b) => (a.fireAtIso < b.fireAtIso ? -1 : 1));
  return hits;
}
function reminderOffsetLabel(minutes) {
  if (minutes % (24 * 60) === 0) {
    const days = minutes / (24 * 60);
    return days === 1 ? "前日" : `${days}日前`;
  }
  if (minutes % 60 === 0) return `${minutes / 60}時間前`;
  return `${minutes}分前`;
}

// reminderMinutes 1260=21h前(=前日21時相当), 480=8h前(=当日8時相当) はシードで多用。
const dinner = {
  id: "2",
  title: "結婚2周年ディナー",
  startsAt: "2026-07-10T19:00:00+09:00", // 19:00
  reminderMinutes: [1260, 480],
};
const dental = {
  id: "4",
  title: "歯科検診",
  startsAt: "2026-07-08T18:30:00+09:00",
  reminderMinutes: [120], // 2時間前
};

test("当日 8:00 (JST) 基準 + 24h ウィンドウ: ディナーの前日/当日リマインドを両方拾う", () => {
  // now = 2026-07-10 08:00 JST。fire は 19:00-21h=前日22:00, 19:00-8h=当日11:00。
  // 当日11:00 は now(08:00) より未来なのでこのウィンドウでは拾わない → 前日22:00 のみ。
  const hits = dueReminders([dinner], "2026-07-10T08:00:00+09:00", 24 * 60);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].minutes, 1260);
});

test("開始8時間前ちょうどを含む瞬間に基準を置くと当日リマインドが対象", () => {
  // now = fireAt(11:00) の瞬間。fireMs <= now を満たす。
  const hits = dueReminders([dinner], "2026-07-10T11:00:00+09:00", 60); // 直近1hウィンドウ
  assert.equal(hits.length, 1);
  assert.equal(hits[0].minutes, 480);
});

test("ウィンドウ外 (通知時刻が窓より前) は対象外", () => {
  // now = 2026-07-11 08:00。ディナーは既に開始済み(7/10 19:00 < now) → 全て除外。
  const hits = dueReminders([dinner], "2026-07-11T08:00:00+09:00", 24 * 60);
  assert.equal(hits.length, 0);
});

test("開始済みの予定はリマインドしない", () => {
  const hits = dueReminders([dental], "2026-07-08T19:00:00+09:00", 24 * 60);
  assert.equal(hits.length, 0); // 18:30 開始済み
});

test("2時間前リマインド: 当日 16:30〜18:30 の窓に入る", () => {
  // now = 2026-07-08 17:00。fire = 18:30-2h = 16:30。16:30 <= 17:00 かつ窓内 → 対象。
  const hits = dueReminders([dental], "2026-07-08T17:00:00+09:00", 60);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].minutes, 120);
});

test("reminderMinutes 空の予定は対象にならない", () => {
  const noReminder = { id: "x", startsAt: "2026-07-10T19:00:00+09:00", reminderMinutes: [] };
  const hits = dueReminders([noReminder], "2026-07-10T08:00:00+09:00", 24 * 60);
  assert.equal(hits.length, 0);
});

test("複数イベントは通知時刻の昇順に整列", () => {
  const hits = dueReminders([dinner, dental], "2026-07-10T12:00:00+09:00", 3 * 24 * 60);
  // 対象 fire: 歯科(7/8 16:30), ディナー前日(7/9 22:00), ディナー当日(7/10 11:00)。
  const times = hits.map((h) => h.fireAtIso);
  const sorted = [...times].sort();
  assert.deepEqual(times, sorted);
});

test("reminderOffsetLabel: 分→前日/時間/分の丸め", () => {
  assert.equal(reminderOffsetLabel(1260), "21時間前");
  assert.equal(reminderOffsetLabel(1440), "前日");
  assert.equal(reminderOffsetLabel(2880), "2日前");
  assert.equal(reminderOffsetLabel(480), "8時間前");
  assert.equal(reminderOffsetLabel(30), "30分前");
});
