import type { DataStore } from "./store";
import type {
  AppUser,
  EventInput,
  EventItem,
  Photo,
  PushSubscriptionRecord,
  Tag,
  WishlistItem,
} from "./types";
import { FAMILY_ID } from "./seed";
import { loadSnapshot, saveSnapshot, type DbSnapshot } from "./db-file";

// 開発既定バックエンド。JSON ファイル (/data/db.json) にシード + 変更を永続化する。
// 起動時: ファイルが無ければ seed で初期化して書き出す。あればそれを読む。
// mutation 後は毎回 JSON に書き戻し、読み取りは JSON 由来のメモリキャッシュから返す。
// HMR / 複数リクエストで安全なように、スナップショットは globalThis にキャッシュする。
class LocalDataStore implements DataStore {
  private snap: DbSnapshot;

  constructor(snap: DbSnapshot) {
    this.snap = snap;
  }

  private get events() {
    return this.snap.events;
  }
  private set events(v: EventItem[]) {
    this.snap.events = v;
  }
  private get wishlist() {
    return this.snap.wishlist;
  }
  private set wishlist(v: WishlistItem[]) {
    this.snap.wishlist = v;
  }
  private get tags() {
    return this.snap.tags;
  }
  private get users() {
    return this.snap.users;
  }
  private get pushSubscriptions() {
    // 後方互換: 旧スナップショットに無ければ初期化。
    if (!this.snap.pushSubscriptions) this.snap.pushSubscriptions = [];
    return this.snap.pushSubscriptions;
  }

  // すべての mutation の最後に呼び、JSON へ書き戻す。
  private persist() {
    saveSnapshot(this.snap);
  }

  private nextId(prefix: string) {
    return `${prefix}-${++this.snap.seq}`;
  }

  private computePhase(startsAt: string): "past" | "upcoming" {
    return new Date(startsAt).getTime() < Date.now() ? "past" : "upcoming";
  }

  async listEvents(): Promise<EventItem[]> {
    return structuredClone(this.events);
  }

  async getEvent(id: string): Promise<EventItem | null> {
    const e = this.events.find((x) => x.id === id);
    return e ? structuredClone(e) : null;
  }

  async createEvent(input: EventInput): Promise<EventItem> {
    const id = this.nextId("e");
    const start = new Date(input.startsAt);
    const wdArr = ["日", "月", "火", "水", "木", "金", "土"];
    const ev: EventItem = {
      id,
      familyId: FAMILY_ID,
      title: input.title,
      startsAt: input.startsAt,
      endsAt: input.endsAt ?? null,
      allDay: input.allDay ?? false,
      participants: input.participants,
      recurrence: input.recurrence ?? null,
      reminderMinutes: input.reminderMinutes ?? [],
      planNote: input.planNote ?? "",
      memoryNote: input.memoryNote ?? "",
      cost: input.cost ?? null,
      tags: input.tags ?? [],
      place: input.place
        ? { id: this.nextId("pl"), eventId: id, ...input.place }
        : null,
      photos: [],
      reactions: [],
      createdBy: this.users[0].id,
      createdAt: new Date().toISOString(),
      phase: this.computePhase(input.startsAt),
      dateLabel: `${start.getMonth() + 1}月${start.getDate()}日`,
      timeLabel: input.allDay
        ? "終日"
        : `${String(start.getHours()).padStart(2, "0")}:${String(start.getMinutes()).padStart(2, "0")}`,
      wd: wdArr[start.getDay()],
      d: start.getDate(),
      julyDay:
        start.getFullYear() === 2026 && start.getMonth() === 6
          ? start.getDate()
          : undefined,
    };
    this.events.push(ev);
    this.persist();
    return structuredClone(ev);
  }

  async updateEvent(id: string, patch: Partial<EventInput>): Promise<EventItem> {
    const e = this.events.find((x) => x.id === id);
    if (!e) throw new Error(`event not found: ${id}`);
    Object.assign(e, {
      title: patch.title ?? e.title,
      startsAt: patch.startsAt ?? e.startsAt,
      endsAt: patch.endsAt !== undefined ? patch.endsAt : e.endsAt,
      allDay: patch.allDay ?? e.allDay,
      participants: patch.participants ?? e.participants,
      recurrence: patch.recurrence !== undefined ? patch.recurrence : e.recurrence,
      reminderMinutes: patch.reminderMinutes ?? e.reminderMinutes,
      planNote: patch.planNote !== undefined ? patch.planNote : e.planNote,
      memoryNote: patch.memoryNote !== undefined ? patch.memoryNote : e.memoryNote,
      cost: patch.cost !== undefined ? patch.cost : e.cost,
      tags: patch.tags ?? e.tags,
    });
    if (patch.place !== undefined) {
      e.place = patch.place
        ? { id: e.place?.id ?? this.nextId("pl"), eventId: e.id, ...patch.place }
        : null;
    }
    if (patch.startsAt) e.phase = this.computePhase(patch.startsAt);
    this.persist();
    return structuredClone(e);
  }

  async deleteEvent(id: string): Promise<void> {
    this.events = this.events.filter((x) => x.id !== id);
    this.persist();
  }

  async addReaction(
    eventId: string,
    reaction: { emoji?: string; comment?: string; by?: string }
  ): Promise<EventItem> {
    const e = this.events.find((x) => x.id === eventId);
    if (!e) throw new Error(`event not found: ${eventId}`);
    if (!reaction.emoji && !reaction.comment)
      throw new Error("emoji か comment のどちらかが必須です");
    e.reactions.push({
      id: this.nextId("re"),
      eventId,
      emoji: reaction.emoji,
      comment: reaction.comment,
      by: reaction.by ?? "あなた",
      createdAt: new Date().toISOString(),
    });
    this.persist();
    return structuredClone(e);
  }

  // ---- photos (R2 / local upload) ----

  async listPhotos(eventId: string): Promise<Photo[]> {
    const e = this.events.find((x) => x.id === eventId);
    return e ? structuredClone(e.photos) : [];
  }

  async addPhoto(
    eventId: string,
    photo: { storagePath: string; thumbnailPath?: string; takenAt?: string }
  ): Promise<EventItem> {
    const e = this.events.find((x) => x.id === eventId);
    if (!e) throw new Error(`event not found: ${eventId}`);
    if (!photo.storagePath) throw new Error("storagePath が必要です");
    // 新しい写真は先頭に (カバー = photos[0] が最新のアップロードになる)。
    e.photos.unshift({
      id: this.nextId("ph"),
      eventId,
      storagePath: photo.storagePath,
      thumbnailPath: photo.thumbnailPath,
      takenAt: photo.takenAt,
    });
    this.persist();
    return structuredClone(e);
  }

  async deletePhoto(eventId: string, photoId: string): Promise<EventItem> {
    const e = this.events.find((x) => x.id === eventId);
    if (!e) throw new Error(`event not found: ${eventId}`);
    e.photos = e.photos.filter((ph) => ph.id !== photoId);
    this.persist();
    return structuredClone(e);
  }

  async listWishlist(): Promise<WishlistItem[]> {
    return structuredClone(this.wishlist);
  }

  async createWishlistItem(
    input: Pick<WishlistItem, "name" | "url" | "note">
  ): Promise<WishlistItem> {
    const item: WishlistItem = {
      id: this.nextId("w"),
      familyId: FAMILY_ID,
      name: input.name,
      url: input.url,
      note: input.note,
      convertedEventId: null,
      createdAt: new Date().toISOString(),
    };
    this.wishlist.push(item);
    this.persist();
    return structuredClone(item);
  }

  async updateWishlistItem(
    id: string,
    patch: Partial<Pick<WishlistItem, "name" | "url" | "note">>
  ): Promise<WishlistItem> {
    const w = this.wishlist.find((x) => x.id === id);
    if (!w) throw new Error(`wishlist not found: ${id}`);
    Object.assign(w, patch);
    this.persist();
    return structuredClone(w);
  }

  async deleteWishlistItem(id: string): Promise<void> {
    this.wishlist = this.wishlist.filter((x) => x.id !== id);
    this.persist();
  }

  async convertWishlistToEvent(id: string, input: EventInput): Promise<EventItem> {
    const w = this.wishlist.find((x) => x.id === id);
    if (!w) throw new Error(`wishlist not found: ${id}`);
    const ev = await this.createEvent(input);
    w.convertedEventId = ev.id;
    this.persist();
    return ev;
  }

  async listTags(): Promise<Tag[]> {
    return structuredClone(this.tags);
  }

  async createTag(name: string): Promise<Tag> {
    const existing = this.tags.find((t) => t.name === name);
    if (existing) return structuredClone(existing);
    const tag: Tag = { id: this.nextId("tag"), familyId: FAMILY_ID, name };
    this.tags.push(tag);
    this.persist();
    return structuredClone(tag);
  }

  async listUsers(): Promise<AppUser[]> {
    return structuredClone(this.users);
  }

  async getCurrentUser(): Promise<AppUser> {
    // local バックエンドでは たろう でログイン済み扱い
    return structuredClone(this.users[0]);
  }

  async search(query: string, tag?: string): Promise<EventItem[]> {
    const q = query.trim().toLowerCase();
    const t = tag && tag !== "すべて" ? tag : undefined;
    return structuredClone(
      this.events.filter((e) => {
        const matchTag = !t || e.tags.includes(t);
        if (!matchTag) return false;
        if (!q) return true;
        const hay = [
          e.title,
          e.planNote ?? "",
          e.memoryNote ?? "",
          e.place?.name ?? "",
        ]
          .join("\n")
          .toLowerCase();
        return hay.includes(q);
      })
    );
  }

  // ---- push 購読 (Web Push / VAPID) ----

  async savePushSubscription(input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userId?: string;
  }): Promise<PushSubscriptionRecord> {
    // endpoint をキーに upsert (同一ブラウザの再購読で重複を作らない)。
    const existing = this.pushSubscriptions.find(
      (s) => s.endpoint === input.endpoint
    );
    if (existing) {
      existing.keys = input.keys;
      existing.userId = input.userId ?? existing.userId;
      this.persist();
      return structuredClone(existing);
    }
    const rec: PushSubscriptionRecord = {
      id: this.nextId("sub"),
      userId: input.userId ?? this.users[0].id,
      endpoint: input.endpoint,
      keys: input.keys,
      createdAt: new Date().toISOString(),
    };
    this.pushSubscriptions.push(rec);
    this.persist();
    return structuredClone(rec);
  }

  async deletePushSubscription(endpoint: string): Promise<void> {
    this.snap.pushSubscriptions = this.pushSubscriptions.filter(
      (s) => s.endpoint !== endpoint
    );
    this.persist();
  }

  async listPushSubscriptions(): Promise<PushSubscriptionRecord[]> {
    return structuredClone(this.pushSubscriptions);
  }
}

// dev サーバーの HMR で複数生成されないよう globalThis にキャッシュ。
// 初回に JSON をロード (無ければ seed で初期化して書き出す)。
const g = globalThis as unknown as { __hakoLocalStore?: LocalDataStore };
export function getLocalStore(): LocalDataStore {
  if (!g.__hakoLocalStore) {
    g.__hakoLocalStore = new LocalDataStore(loadSnapshot());
  }
  return g.__hakoLocalStore;
}
