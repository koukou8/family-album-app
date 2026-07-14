import type {
  AppUser,
  EventItem,
  Tag,
  WishlistItem,
} from "./types";

// screen_mock.html (docs/mock_script.js) と厳密一致するシードデータ。
// 「今日」= 2026-07-07 を前提に、モックの見た目を完全再現する。

export const FAMILY_ID = "fam-1";

export const SEED_USERS: AppUser[] = [
  { id: "u-taro", displayName: "たろう", email: "taro@example.com", color: "#1a1a1a", initial: "た" },
  { id: "u-hana", displayName: "はなこ", email: "hana@example.com", color: "#b0b0b0", initial: "は" },
];

// リアクションピッカーの絵文字
export const SEED_EMOJIS = ["❤️", "😊", "😆", "👍", "♨️", "🍜", "✨", "🎉"];

// 設定/絞り込みのタグ
export const SEED_TAG_NAMES = [
  "温泉", "旅行", "デート", "ラーメン", "帰省", "夏", "記念日", "おでかけ",
];

export const SEED_TAGS: Tag[] = SEED_TAG_NAMES.map((name, i) => ({
  id: `tag-${i + 1}`,
  familyId: FAMILY_ID,
  name,
}));

// アルバム絞り込みチップ (先頭は「すべて」)
export const ALBUM_TAG_FILTERS = ["すべて", "温泉", "旅行", "デート", "ラーメン", "帰省", "夏"];

let photoSeq = 0;
function photos(eventId: string, count: number) {
  return Array.from({ length: count }, () => ({
    id: `ph-${++photoSeq}`,
    eventId,
    storagePath: "", // 空 = プレースホルダアイコン表示
  }));
}
let reactionSeq = 0;
function reaction(eventId: string, emoji: string, by: string, comment = "") {
  return {
    id: `re-${++reactionSeq}`,
    eventId,
    emoji,
    comment: comment || undefined,
    by,
    createdAt: "2026-01-01T00:00:00+09:00",
  };
}

export const SEED_EVENTS: EventItem[] = [
  {
    id: "1", familyId: FAMILY_ID, title: "箱根温泉旅行",
    startsAt: "2026-06-14T15:00:00+09:00", endsAt: "2026-06-15T11:00:00+09:00", allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [1260, 480],
    planNote: "新宿からロマンスカーで。チェックイン15時、夕食は部屋食を予約済み。\n持ち物：充電器、常備薬、コンタクト。",
    memoryNote: "露天風呂が最高だった。夜の金目鯛の煮付けも美味しかったね。\nまた紅葉の季節に来たい。",
    cost: 42800, tags: ["温泉", "旅行"],
    place: { id: "pl-1", eventId: "1", name: "天成園（箱根湯本）", url: "食べログで見る", lat: 35.2325, lng: 139.1069 },
    photos: photos("1", 4),
    reactions: [reaction("1", "♨️", "はなこ", "また行きたいね"), reaction("1", "😊", "たろう")],
    createdBy: "u-taro", createdAt: "2026-06-01T00:00:00+09:00",
    phase: "past", dateLabel: "6月14日〜15日", timeLabel: "1泊2日", wd: "土", d: 14,
  },
  {
    id: "2", familyId: FAMILY_ID, title: "結婚2周年ディナー",
    startsAt: "2026-07-10T19:00:00+09:00", endsAt: null, allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [1260, 480],
    planNote: "19時に予約済み（窓際希望で伝えてある）。\nドレスコードあり。プレゼントは前日までに用意する。",
    memoryNote: "", cost: null, tags: ["記念日"],
    place: { id: "pl-2", eventId: "2", name: "代官山 ASO チェレステ", url: "予約を確認", lat: 35.648, lng: 139.703 },
    photos: [], reactions: [],
    createdBy: "u-hana", createdAt: "2026-06-20T00:00:00+09:00",
    phase: "upcoming", dateLabel: "7月10日 19:00", timeLabel: "19:00", wd: "金", d: 10, julyDay: 10,
  },
  {
    id: "3", familyId: FAMILY_ID, title: "名古屋へ帰省",
    startsAt: "2026-05-03T10:00:00+09:00", endsAt: "2026-05-05T17:00:00+09:00", allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [1260],
    planNote: "のぞみで名古屋へ。お土産は東京ばな奈と両親のワイン。",
    memoryNote: "おばあちゃんが元気そうでよかった。\n庭のバラが満開できれいだった。",
    cost: 11500, tags: ["帰省"],
    place: { id: "pl-3", eventId: "3", name: "名古屋（実家）", url: "", lat: 35.1815, lng: 136.9066 },
    photos: photos("3", 2), reactions: [reaction("3", "🌹", "たろう")],
    createdBy: "u-taro", createdAt: "2026-04-20T00:00:00+09:00",
    phase: "past", dateLabel: "5月3日〜5日", timeLabel: "2泊3日", wd: "土", d: 3,
  },
  {
    id: "4", familyId: FAMILY_ID, title: "歯科検診",
    startsAt: "2026-07-08T18:30:00+09:00", endsAt: null, allDay: false,
    participants: "me", recurrence: null, reminderMinutes: [120],
    planNote: "半年ごとの定期検診。", memoryNote: "", cost: null, tags: [],
    place: null, photos: [], reactions: [],
    createdBy: "u-taro", createdAt: "2026-06-25T00:00:00+09:00",
    phase: "upcoming", dateLabel: "7月8日 18:30", timeLabel: "18:30", wd: "水", d: 8, julyDay: 8,
  },
  {
    id: "5", familyId: FAMILY_ID, title: "江ノ島デート",
    startsAt: "2025-07-07T11:00:00+09:00", endsAt: null, allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [],
    planNote: "", memoryNote: "しらす丼を食べて、灯台にのぼった。\n夕日がきれいで、ずっと海を眺めてた。",
    cost: 6800, tags: ["デート", "海"],
    place: { id: "pl-5", eventId: "5", name: "江ノ島", url: "Google Mapで見る", lat: 35.2996, lng: 139.4801 },
    photos: photos("5", 2), reactions: [reaction("5", "🌅", "はなこ", "夕日きれいだったね")],
    createdBy: "u-hana", createdAt: "2025-07-01T00:00:00+09:00",
    phase: "past", dateLabel: "2025年7月7日", timeLabel: "", wd: "月", d: 7,
  },
  {
    id: "6", familyId: FAMILY_ID, title: "武蔵家の家系ラーメン",
    startsAt: "2026-06-28T12:00:00+09:00", endsAt: null, allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [],
    planNote: "", memoryNote: "こってりで替え玉必須。並んだ甲斐あった。", cost: 2100, tags: ["ラーメン"],
    place: { id: "pl-6", eventId: "6", name: "武蔵家（吉祥寺）", url: "食べログで見る", lat: 35.7038, lng: 139.5797 },
    photos: photos("6", 1), reactions: [reaction("6", "🍜", "はなこ"), reaction("6", "👍", "たろう")],
    createdBy: "u-taro", createdAt: "2026-06-28T00:00:00+09:00",
    phase: "past", dateLabel: "6月28日", timeLabel: "", wd: "土", d: 28,
  },
  {
    id: "7", familyId: FAMILY_ID, title: "美容院（カット）",
    startsAt: "2026-07-09T14:00:00+09:00", endsAt: null, allDay: false,
    participants: "partner", recurrence: null, reminderMinutes: [120],
    planNote: "", memoryNote: "", cost: null, tags: [],
    place: null, photos: [], reactions: [],
    createdBy: "u-hana", createdAt: "2026-06-30T00:00:00+09:00",
    phase: "upcoming", dateLabel: "7月9日 14:00", timeLabel: "14:00", wd: "木", d: 9, julyDay: 9,
  },
  {
    id: "8", familyId: FAMILY_ID, title: "結婚記念日",
    startsAt: "2026-07-20T00:00:00+09:00", endsAt: null, allDay: true,
    participants: "both", recurrence: "yearly", reminderMinutes: [1260, 480],
    planNote: "毎年の記念日。今年はどこか特別な場所へ行きたい。", memoryNote: "", cost: null, tags: ["記念日"],
    place: null, photos: [], reactions: [],
    createdBy: "u-taro", createdAt: "2026-01-01T00:00:00+09:00",
    phase: "upcoming", dateLabel: "7月20日 · 毎年", timeLabel: "終日", wd: "月", d: 20, julyDay: 20,
  },
  {
    id: "9", familyId: FAMILY_ID, title: "隅田川花火大会",
    startsAt: "2025-08-01T18:00:00+09:00", endsAt: null, allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [],
    planNote: "", memoryNote: "浴衣で行った。人はすごかったけど花火は大迫力だった。", cost: 3400, tags: ["夏"],
    place: { id: "pl-9", eventId: "9", name: "隅田川", url: "", lat: 35.7101, lng: 139.8017 },
    photos: photos("9", 2), reactions: [reaction("9", "🎆", "たろう", "来年も行こう")],
    createdBy: "u-taro", createdAt: "2025-08-01T00:00:00+09:00",
    phase: "past", dateLabel: "2025年8月", timeLabel: "", wd: "土", d: 1,
  },
  {
    id: "10", familyId: FAMILY_ID, title: "秩父でいちご狩り",
    startsAt: "2025-03-01T10:00:00+09:00", endsAt: null, allDay: false,
    participants: "both", recurrence: null, reminderMinutes: [],
    planNote: "", memoryNote: "食べ放題で元が取れた。あまおうが甘くて最高だった。", cost: 5600, tags: ["おでかけ"],
    place: { id: "pl-10", eventId: "10", name: "秩父 観光農園", url: "", lat: 35.9917, lng: 139.0857 },
    photos: photos("10", 1), reactions: [reaction("10", "🍓", "はなこ")],
    createdBy: "u-hana", createdAt: "2025-03-01T00:00:00+09:00",
    phase: "past", dateLabel: "2025年3月", timeLabel: "", wd: "日", d: 1,
  },
];

export const SEED_WISHLIST: WishlistItem[] = [
  { id: "w-1", familyId: FAMILY_ID, name: "まぐろ問屋 三浦三崎港", note: "テレビで見た三崎港の海鮮丼。平日ランチが狙い目。", url: "食べログ", convertedEventId: null, createdAt: "2026-06-01T00:00:00+09:00" },
  { id: "w-2", familyId: FAMILY_ID, name: "星野リゾート 界 箱根", note: "記念日にゆっくり泊まりたい温泉宿。露天付き客室。", url: "公式サイト", convertedEventId: null, createdAt: "2026-06-05T00:00:00+09:00" },
  { id: "w-3", familyId: FAMILY_ID, name: "boul'ange のカヌレ", note: "週末は行列らしい。朝イチで行きたい。", url: "Instagram", convertedEventId: null, createdAt: "2026-06-10T00:00:00+09:00" },
];

// ホーム画面の並び (mock renderVals より)
export const HOME_WEEK_IDS = ["4", "7", "2", "8"]; // 歯科検診 / 美容院 / 結婚2周年 / 結婚記念日
export const HOME_RECENT_IDS = ["1", "3", "6", "5"]; // 箱根 / 名古屋 / ラーメン / 江ノ島
export const HOME_ANNIVERSARY_ID = "5"; // 1年前の今日 = 江ノ島デート
