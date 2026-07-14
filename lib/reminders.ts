import type { EventItem } from "./data/types";

// 予定リマインドの純ロジック (Cron から利用)。
// reminder_minutes を持つ upcoming events について、
// 「starts_at - minutes」(= 通知すべき時刻) が実行ウィンドウ [now - windowMs, now] に入るものを対象化する。
//
// Cron は毎朝(または任意間隔)で走る想定。前回実行〜今回実行の間に「通知時刻」が到来した
// リマインドを拾う、という考え方。windowMinutes は実行間隔に合わせる (既定 24h = 毎朝バッチ)。

export interface ReminderHit {
  event: EventItem;
  minutes: number; // 何分前のリマインドか
  fireAtIso: string; // 通知すべき時刻 (starts_at - minutes) の ISO
}

// starts_at から minutes 分だけ引いた時刻の ISO を返す。
export function reminderFireAt(startsAtIso: string, minutes: number): string {
  const t = new Date(startsAtIso).getTime() - minutes * 60 * 1000;
  return new Date(t).toISOString();
}

// 実行時刻 now (ISO) と ウィンドウ幅 windowMinutes で、対象となるリマインドを列挙する。
// - 各イベントの reminderMinutes ごとに fireAt を計算。
// - fireAt が (now - window, now] に入っていれば対象 (= 直近ウィンドウで通知時刻が到来した)。
// - starts_at 自体は未来 (まだ開始していない) であること = upcoming を対象にする。
export function dueReminders(
  events: EventItem[],
  nowIso: string = new Date().toISOString(),
  windowMinutes = 24 * 60
): ReminderHit[] {
  const now = new Date(nowIso).getTime();
  const windowStart = now - windowMinutes * 60 * 1000;
  const hits: ReminderHit[] = [];

  for (const e of events) {
    const startMs = new Date(e.startsAt).getTime();
    if (startMs <= now) continue; // 既に開始した予定はリマインド対象外。
    for (const minutes of e.reminderMinutes ?? []) {
      const fireMs = startMs - minutes * 60 * 1000;
      // (windowStart, now] に入る通知時刻のみ。
      if (fireMs > windowStart && fireMs <= now) {
        hits.push({
          event: e,
          minutes,
          fireAtIso: new Date(fireMs).toISOString(),
        });
      }
    }
  }
  // 通知時刻の昇順に整列。
  hits.sort((a, b) => (a.fireAtIso < b.fireAtIso ? -1 : 1));
  return hits;
}

// 「◯分前」の日本語ラベル (通知本文用)。分→時間/日に丸める。
export function reminderOffsetLabel(minutes: number): string {
  if (minutes % (24 * 60) === 0) {
    const days = minutes / (24 * 60);
    return days === 1 ? "前日" : `${days}日前`;
  }
  if (minutes % 60 === 0) {
    return `${minutes / 60}時間前`;
  }
  return `${minutes}分前`;
}
