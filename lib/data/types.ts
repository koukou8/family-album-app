// ハコ データモデル型 (family-app-spec.md §5 / docs/spec.md 準拠)

export type Participants = "both" | "me" | "partner";
export type Recurrence = "weekly" | "monthly" | "yearly" | null;
export type Phase = "past" | "upcoming";

export interface AppUser {
  id: string;
  displayName: string;
  email: string;
  color: string; // カレンダー色分け用
  initial: string; // アバター表示文字
}

export interface Reaction {
  id: string;
  eventId: string;
  emoji?: string; // スタンプ (emoji と comment のどちらか必須)
  comment?: string; // ひとことコメント
  by: string; // 表示名 (たろう / はなこ / あなた)
  createdAt: string;
}

export interface Place {
  id: string;
  eventId: string;
  name: string;
  url?: string; // Google Maps / 食べログ等
  lat?: number;
  lng?: number;
}

export interface Photo {
  id: string;
  eventId: string;
  storagePath: string; // R2 / local のパス。空文字ならプレースホルダ表示
  thumbnailPath?: string;
  takenAt?: string;
}

// 予定 = ハコ (同一エンティティ)
export interface EventItem {
  id: string;
  familyId: string;
  title: string;
  startsAt: string; // ISO
  endsAt?: string | null;
  allDay: boolean;
  participants: Participants;
  recurrence: Recurrence;
  reminderMinutes: number[]; // 開始何分前に通知するか (複数可)
  planNote?: string; // 計画メモ
  memoryNote?: string; // 思い出メモ
  cost?: number | null; // かかった費用 (円)
  tags: string[]; // タグ名
  place?: Place | null;
  photos: Photo[];
  reactions: Reaction[];
  createdBy: string;
  createdAt: string;

  // ---- 表示用ヘルパー (モック忠実再現のため保持。将来 startsAt から算出可) ----
  phase: Phase; // past=思い出既定 / upcoming=計画既定
  dateLabel: string; // 例: "6月14日〜15日" / "2025年7月7日"
  timeLabel: string; // 例: "1泊2日" / "19:00" / "終日" / ""
  wd: string; // 曜日 1文字
  d: number; // 日
  julyDay?: number; // 2026年7月のカレンダー配置日 (該当時のみ)
}

export interface WishlistItem {
  id: string;
  familyId: string;
  name: string;
  url?: string;
  note?: string;
  convertedEventId?: string | null; // 昇格済みなら参照
  createdAt: string;
}

export interface Tag {
  id: string;
  familyId: string;
  name: string;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  createdAt: string;
}

// 作成入力
export interface EventInput {
  title: string;
  startsAt: string;
  endsAt?: string | null;
  allDay?: boolean;
  participants: Participants;
  recurrence?: Recurrence;
  reminderMinutes?: number[];
  planNote?: string;
  memoryNote?: string;
  cost?: number | null;
  tags?: string[];
  place?: Pick<Place, "name" | "url" | "lat" | "lng"> | null;
}
