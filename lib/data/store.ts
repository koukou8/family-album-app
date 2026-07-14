import type {
  AppUser,
  EventInput,
  EventItem,
  Photo,
  PushSubscriptionRecord,
  Reaction,
  Tag,
  WishlistItem,
} from "./types";

// データアクセス抽象。local(既定) と supabase の2実装がこれを満たす。
// すべて async。将来 supabase 実装に差し替えても呼び出し側は無変更。
export interface DataStore {
  // events (= ハコ)
  listEvents(): Promise<EventItem[]>;
  getEvent(id: string): Promise<EventItem | null>;
  createEvent(input: EventInput): Promise<EventItem>;
  updateEvent(id: string, patch: Partial<EventInput>): Promise<EventItem>;
  deleteEvent(id: string): Promise<void>;

  // reactions
  addReaction(
    eventId: string,
    reaction: { emoji?: string; comment?: string; by?: string }
  ): Promise<EventItem>;

  // photos (R2 / local upload。storagePath = 表示URL, thumbnailPath = サムネURL)
  listPhotos(eventId: string): Promise<Photo[]>;
  addPhoto(
    eventId: string,
    photo: { storagePath: string; thumbnailPath?: string; takenAt?: string }
  ): Promise<EventItem>;
  deletePhoto(eventId: string, photoId: string): Promise<EventItem>;

  // wishlist
  listWishlist(): Promise<WishlistItem[]>;
  createWishlistItem(
    input: Pick<WishlistItem, "name" | "url" | "note">
  ): Promise<WishlistItem>;
  updateWishlistItem(
    id: string,
    patch: Partial<Pick<WishlistItem, "name" | "url" | "note">>
  ): Promise<WishlistItem>;
  deleteWishlistItem(id: string): Promise<void>;
  convertWishlistToEvent(id: string, input: EventInput): Promise<EventItem>;

  // tags
  listTags(): Promise<Tag[]>;
  createTag(name: string): Promise<Tag>;

  // users / auth
  listUsers(): Promise<AppUser[]>;
  getCurrentUser(): Promise<AppUser>;

  // 検索 (title / plan_note / memory_note / place.name 横断部分一致 + タグ絞り込み)
  search(query: string, tag?: string): Promise<EventItem[]>;

  // push 購読 (Web Push / VAPID)。endpoint をキーに upsert / 解除する。
  savePushSubscription(input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userId?: string;
  }): Promise<PushSubscriptionRecord>;
  deletePushSubscription(endpoint: string): Promise<void>;
  listPushSubscriptions(): Promise<PushSubscriptionRecord[]>;
}

export type { Reaction };
