import { HomeView } from "@/components/HomeView";
import { getStore } from "@/lib/data";
import { HOME_RECENT_IDS, HOME_WEEK_IDS } from "@/lib/data/seed";
import { anniversaryForHome, yearsAgo } from "@/lib/anniversary";

// モックの「今日」= 2026-07-07 (JST) を基準日にする。
// (シード日時はこの日を前提にモックの見た目を再現している。)
const HOME_NOW_ISO = "2026-07-07T09:00:00+09:00";

export default async function HomePage() {
  const events = await getStore().listEvents();
  const byId = new Map(events.map((e) => [e.id, e]));

  const week = HOME_WEEK_IDS.map((id) => byId.get(id)!).filter(Boolean);
  const recent = HOME_RECENT_IDS.map((id) => byId.get(id)!).filter(Boolean);

  // 「◯年前の今日」を starts_at ベースで動的判定 (ハードコード ID を置換)。
  // 基準日 2026-07-07 では 江ノ島デート(2025-07-07) が該当し、現行と同じ見た目になる。
  const anniversary = anniversaryForHome(events, HOME_NOW_ISO);
  const anniversaryYears = anniversary ? yearsAgo(anniversary, HOME_NOW_ISO) : 1;

  const past = events.filter((e) => e.phase === "past");
  const memCount = past.length;
  const costTotal = past
    .reduce((sum, e) => sum + (e.cost ?? 0), 0)
    .toLocaleString("ja-JP");

  return (
    <HomeView
      dateLabel="2026年 7月7日 火曜日"
      greeting="おかえりなさい"
      anniversary={anniversary}
      anniversaryYears={anniversaryYears}
      week={week}
      recent={recent}
      memCount={memCount}
      costTotal={costTotal}
    />
  );
}
