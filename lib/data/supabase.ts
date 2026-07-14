import type { DataStore } from "./store";
import type {
  AppUser,
  EventInput,
  EventItem,
  Phase,
  Photo,
  Place,
  PushSubscriptionRecord,
  Reaction,
  Tag,
  WishlistItem,
} from "./types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAllowlist } from "@/lib/auth";

// supabase バックエンド。DataStore を Postgres クエリで満たす。
// 実接続は認証情報が揃った時に flip する設計 (DATA_BACKEND=supabase)。
// ハコ (= events) に photos / places / reactions / tags(event_tags) を join して 1 エンティティに整形する。
//
// 表示ヘルパー (phase/dateLabel/timeLabel/wd/d/julyDay) はスキーマに持たず、
// starts_at (+all_day) から算出する (docs/spec.md「データモデル」に準拠)。

const WD = ["日", "月", "火", "水", "木", "金", "土"];

// ---- DB row 型 (snake_case, select の join 形) ----

interface EventRow {
  id: string;
  family_id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  participants: "both" | "me" | "partner";
  recurrence: "weekly" | "monthly" | "yearly" | null;
  reminder_minutes: number[] | null;
  plan_note: string | null;
  memory_note: string | null;
  cost: number | null;
  created_by: string | null;
  created_at: string;
  places?: PlaceRow[] | null;
  photos?: PhotoRow[] | null;
  reactions?: ReactionRow[] | null;
  event_tags?: { tags: { name: string } | null }[] | null;
}
interface PlaceRow {
  id: string;
  event_id: string;
  name: string;
  url: string | null;
  lat: number | null;
  lng: number | null;
}
interface PhotoRow {
  id: string;
  event_id: string;
  storage_path: string;
  thumbnail_path: string | null;
  taken_at: string | null;
}
interface ReactionRow {
  id: string;
  event_id: string;
  emoji: string | null;
  comment: string | null;
  user_id: string | null;
  created_at: string;
  users?: { display_name: string } | null;
}
interface WishlistRow {
  id: string;
  family_id: string;
  name: string;
  url: string | null;
  note: string | null;
  converted_event_id: string | null;
  created_at: string;
}
interface TagRow {
  id: string;
  family_id: string;
  name: string;
}
interface UserRow {
  id: string;
  family_id: string;
  display_name: string;
  email: string;
  color: string;
}
interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  keys: { p256dh: string; auth: string };
  created_at: string;
}

// join select の共通カラム (events + 関連)。
const EVENT_SELECT = `
  id, family_id, title, starts_at, ends_at, all_day, participants,
  recurrence, reminder_minutes, plan_note, memory_note, cost, created_by, created_at,
  places ( id, event_id, name, url, lat, lng ),
  photos ( id, event_id, storage_path, thumbnail_path, taken_at ),
  reactions ( id, event_id, emoji, comment, user_id, created_at, users ( display_name ) ),
  event_tags ( tags ( name ) )
`;

// ---- row -> model 変換 ----

function toPlace(r: PlaceRow): Place {
  return {
    id: r.id,
    eventId: r.event_id,
    name: r.name,
    url: r.url ?? undefined,
    lat: r.lat ?? undefined,
    lng: r.lng ?? undefined,
  };
}
function toPhoto(r: PhotoRow): Photo {
  return {
    id: r.id,
    eventId: r.event_id,
    storagePath: r.storage_path ?? "",
    thumbnailPath: r.thumbnail_path ?? undefined,
    takenAt: r.taken_at ?? undefined,
  };
}
function toReaction(r: ReactionRow): Reaction {
  return {
    id: r.id,
    eventId: r.event_id,
    emoji: r.emoji ?? undefined,
    comment: r.comment ?? undefined,
    by: r.users?.display_name ?? "あなた",
    createdAt: r.created_at,
  };
}

// JST 壁時計で表示ヘルパーを算出 (実行環境 TZ 非依存)。
function jstParts(iso: string) {
  const t = new Date(iso);
  const j = new Date(t.getTime() + 9 * 3600 * 1000);
  return {
    y: j.getUTCFullYear(),
    mo: j.getUTCMonth() + 1,
    d: j.getUTCDate(),
    h: j.getUTCHours(),
    mi: j.getUTCMinutes(),
    wd: j.getUTCDay(),
  };
}

function computeDisplay(row: EventRow): {
  phase: Phase;
  dateLabel: string;
  timeLabel: string;
  wd: string;
  d: number;
  julyDay?: number;
} {
  const p = jstParts(row.starts_at);
  const phase: Phase =
    new Date(row.starts_at).getTime() < Date.now() ? "past" : "upcoming";
  const pad = (n: number) => String(n).padStart(2, "0");
  const timeLabel = row.all_day ? "終日" : `${pad(p.h)}:${pad(p.mi)}`;
  return {
    phase,
    dateLabel: `${p.mo}月${p.d}日`,
    timeLabel,
    wd: WD[p.wd],
    d: p.d,
    julyDay: p.y === 2026 && p.mo === 7 ? p.d : undefined,
  };
}

function toEvent(row: EventRow): EventItem {
  const tags = (row.event_tags ?? [])
    .map((et) => et.tags?.name)
    .filter((n): n is string => Boolean(n));
  const disp = computeDisplay(row);
  return {
    id: row.id,
    familyId: row.family_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    participants: row.participants,
    recurrence: row.recurrence,
    reminderMinutes: row.reminder_minutes ?? [],
    planNote: row.plan_note ?? "",
    memoryNote: row.memory_note ?? "",
    cost: row.cost,
    tags,
    place: row.places && row.places.length ? toPlace(row.places[0]) : null,
    photos: (row.photos ?? []).map(toPhoto),
    reactions: (row.reactions ?? []).map(toReaction),
    createdBy: row.created_by ?? "",
    createdAt: row.created_at,
    ...disp,
  };
}

function toWishlist(r: WishlistRow): WishlistItem {
  return {
    id: r.id,
    familyId: r.family_id,
    name: r.name,
    url: r.url ?? undefined,
    note: r.note ?? undefined,
    convertedEventId: r.converted_event_id,
    createdAt: r.created_at,
  };
}
function toTag(r: TagRow): Tag {
  return { id: r.id, familyId: r.family_id, name: r.name };
}
function toUser(r: UserRow): AppUser {
  return {
    id: r.id,
    displayName: r.display_name,
    email: r.email,
    color: r.color,
    initial: r.display_name.slice(0, 1),
  };
}
function toPushSubscription(r: PushSubscriptionRow): PushSubscriptionRecord {
  return {
    id: r.id,
    userId: r.user_id,
    endpoint: r.endpoint,
    keys: r.keys,
    createdAt: r.created_at,
  };
}

// EventInput -> events テーブルへの insert/update payload (snake_case)。
function eventPayload(input: Partial<EventInput>) {
  const p: Record<string, unknown> = {};
  if (input.title !== undefined) p.title = input.title;
  if (input.startsAt !== undefined) p.starts_at = input.startsAt;
  if (input.endsAt !== undefined) p.ends_at = input.endsAt;
  if (input.allDay !== undefined) p.all_day = input.allDay;
  if (input.participants !== undefined) p.participants = input.participants;
  if (input.recurrence !== undefined) p.recurrence = input.recurrence;
  if (input.reminderMinutes !== undefined) p.reminder_minutes = input.reminderMinutes;
  if (input.planNote !== undefined) p.plan_note = input.planNote;
  if (input.memoryNote !== undefined) p.memory_note = input.memoryNote;
  if (input.cost !== undefined) p.cost = input.cost;
  return p;
}

type SupabaseServer = Awaited<ReturnType<typeof createSupabaseServerClient>>;

class SupabaseDataStore implements DataStore {
  private async db(): Promise<SupabaseServer> {
    return createSupabaseServerClient();
  }

  // 現在ユーザーの family_id を取得 (RLS の family 分離に使う)。
  private async familyId(sb: SupabaseServer): Promise<string> {
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) throw new Error("未認証です");
    const { data, error } = await sb
      .from("users")
      .select("family_id")
      .eq("id", user.id)
      .single();
    if (error) throw error;
    return (data as { family_id: string }).family_id;
  }

  // タグ名配列を tags テーブルへ upsert し、event_tags を貼り直す。
  private async syncTags(
    sb: SupabaseServer,
    familyId: string,
    eventId: string,
    tagNames: string[]
  ): Promise<void> {
    // 既存 event_tags を全削除してから貼り直す (単純・冪等)。
    await sb.from("event_tags").delete().eq("event_id", eventId);
    if (!tagNames.length) return;
    const ids: string[] = [];
    for (const name of tagNames) {
      const { data: found } = await sb
        .from("tags")
        .select("id")
        .eq("family_id", familyId)
        .eq("name", name)
        .maybeSingle();
      if (found) {
        ids.push((found as { id: string }).id);
      } else {
        const { data: created, error } = await sb
          .from("tags")
          .insert({ family_id: familyId, name })
          .select("id")
          .single();
        if (error) throw error;
        ids.push((created as { id: string }).id);
      }
    }
    await sb
      .from("event_tags")
      .insert(ids.map((tag_id) => ({ event_id: eventId, tag_id })));
  }

  private async savePlace(
    sb: SupabaseServer,
    eventId: string,
    place: EventInput["place"] | undefined
  ): Promise<void> {
    if (place === undefined) return;
    await sb.from("places").delete().eq("event_id", eventId);
    if (place) {
      await sb.from("places").insert({
        event_id: eventId,
        name: place.name,
        url: place.url ?? null,
        lat: place.lat ?? null,
        lng: place.lng ?? null,
      });
    }
  }

  async listEvents(): Promise<EventItem[]> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("events")
      .select(EVENT_SELECT)
      .order("starts_at", { ascending: true });
    if (error) throw error;
    return ((data ?? []) as unknown as EventRow[]).map(toEvent);
  }

  async getEvent(id: string): Promise<EventItem | null> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("events")
      .select(EVENT_SELECT)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toEvent(data as unknown as EventRow) : null;
  }

  async createEvent(input: EventInput): Promise<EventItem> {
    const sb = await this.db();
    const familyId = await this.familyId(sb);
    const {
      data: { user },
    } = await sb.auth.getUser();
    const { data, error } = await sb
      .from("events")
      .insert({
        family_id: familyId,
        created_by: user?.id ?? null,
        all_day: input.allDay ?? false,
        recurrence: input.recurrence ?? null,
        reminder_minutes: input.reminderMinutes ?? [],
        plan_note: input.planNote ?? "",
        memory_note: input.memoryNote ?? "",
        cost: input.cost ?? null,
        ...eventPayload(input),
      })
      .select("id")
      .single();
    if (error) throw error;
    const eventId = (data as { id: string }).id;
    await this.savePlace(sb, eventId, input.place ?? null);
    await this.syncTags(sb, familyId, eventId, input.tags ?? []);
    const created = await this.getEvent(eventId);
    if (!created) throw new Error("作成した予定の取得に失敗しました");
    return created;
  }

  async updateEvent(id: string, patch: Partial<EventInput>): Promise<EventItem> {
    const sb = await this.db();
    const familyId = await this.familyId(sb);
    const payload = eventPayload(patch);
    if (Object.keys(payload).length) {
      const { error } = await sb.from("events").update(payload).eq("id", id);
      if (error) throw error;
    }
    if (patch.place !== undefined) await this.savePlace(sb, id, patch.place);
    if (patch.tags !== undefined) await this.syncTags(sb, familyId, id, patch.tags);
    const updated = await this.getEvent(id);
    if (!updated) throw new Error(`event not found: ${id}`);
    return updated;
  }

  async deleteEvent(id: string): Promise<void> {
    const sb = await this.db();
    // 子テーブルは ON DELETE CASCADE 前提だが、明示削除で冪等に。
    await sb.from("event_tags").delete().eq("event_id", id);
    await sb.from("places").delete().eq("event_id", id);
    await sb.from("photos").delete().eq("event_id", id);
    await sb.from("reactions").delete().eq("event_id", id);
    const { error } = await sb.from("events").delete().eq("id", id);
    if (error) throw error;
  }

  async addReaction(
    eventId: string,
    reaction: { emoji?: string; comment?: string; by?: string }
  ): Promise<EventItem> {
    if (!reaction.emoji && !reaction.comment)
      throw new Error("emoji か comment のどちらかが必須です");
    const sb = await this.db();
    const {
      data: { user },
    } = await sb.auth.getUser();
    const { error } = await sb.from("reactions").insert({
      event_id: eventId,
      user_id: user?.id ?? null,
      emoji: reaction.emoji ?? null,
      comment: reaction.comment ?? null,
    });
    if (error) throw error;
    const ev = await this.getEvent(eventId);
    if (!ev) throw new Error(`event not found: ${eventId}`);
    return ev;
  }

  // ---- photos (R2 / local upload) ----

  async listPhotos(eventId: string): Promise<Photo[]> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("photos")
      .select("id, event_id, storage_path, thumbnail_path, taken_at")
      .eq("event_id", eventId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return ((data ?? []) as PhotoRow[]).map(toPhoto);
  }

  async addPhoto(
    eventId: string,
    photo: { storagePath: string; thumbnailPath?: string; takenAt?: string }
  ): Promise<EventItem> {
    if (!photo.storagePath) throw new Error("storagePath が必要です");
    const sb = await this.db();
    const { error } = await sb.from("photos").insert({
      event_id: eventId,
      storage_path: photo.storagePath,
      thumbnail_path: photo.thumbnailPath ?? null,
      taken_at: photo.takenAt ?? null,
    });
    if (error) throw error;
    const ev = await this.getEvent(eventId);
    if (!ev) throw new Error(`event not found: ${eventId}`);
    return ev;
  }

  async deletePhoto(eventId: string, photoId: string): Promise<EventItem> {
    const sb = await this.db();
    const { error } = await sb
      .from("photos")
      .delete()
      .eq("id", photoId)
      .eq("event_id", eventId);
    if (error) throw error;
    const ev = await this.getEvent(eventId);
    if (!ev) throw new Error(`event not found: ${eventId}`);
    return ev;
  }

  async listWishlist(): Promise<WishlistItem[]> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("wishlist")
      .select("id, family_id, name, url, note, converted_event_id, created_at")
      .order("created_at", { ascending: true });
    if (error) throw error;
    return ((data ?? []) as WishlistRow[]).map(toWishlist);
  }

  async createWishlistItem(
    input: Pick<WishlistItem, "name" | "url" | "note">
  ): Promise<WishlistItem> {
    const sb = await this.db();
    const familyId = await this.familyId(sb);
    const { data, error } = await sb
      .from("wishlist")
      .insert({
        family_id: familyId,
        name: input.name,
        url: input.url ?? null,
        note: input.note ?? null,
      })
      .select("id, family_id, name, url, note, converted_event_id, created_at")
      .single();
    if (error) throw error;
    return toWishlist(data as WishlistRow);
  }

  async updateWishlistItem(
    id: string,
    patch: Partial<Pick<WishlistItem, "name" | "url" | "note">>
  ): Promise<WishlistItem> {
    const sb = await this.db();
    const payload: Record<string, unknown> = {};
    if (patch.name !== undefined) payload.name = patch.name;
    if (patch.url !== undefined) payload.url = patch.url ?? null;
    if (patch.note !== undefined) payload.note = patch.note ?? null;
    const { data, error } = await sb
      .from("wishlist")
      .update(payload)
      .eq("id", id)
      .select("id, family_id, name, url, note, converted_event_id, created_at")
      .single();
    if (error) throw error;
    return toWishlist(data as WishlistRow);
  }

  async deleteWishlistItem(id: string): Promise<void> {
    const sb = await this.db();
    const { error } = await sb.from("wishlist").delete().eq("id", id);
    if (error) throw error;
  }

  async convertWishlistToEvent(id: string, input: EventInput): Promise<EventItem> {
    const sb = await this.db();
    const ev = await this.createEvent(input);
    const { error } = await sb
      .from("wishlist")
      .update({ converted_event_id: ev.id })
      .eq("id", id);
    if (error) throw error;
    return ev;
  }

  async listTags(): Promise<Tag[]> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("tags")
      .select("id, family_id, name")
      .order("name", { ascending: true });
    if (error) throw error;
    return ((data ?? []) as TagRow[]).map(toTag);
  }

  async createTag(name: string): Promise<Tag> {
    const sb = await this.db();
    const familyId = await this.familyId(sb);
    const { data: found } = await sb
      .from("tags")
      .select("id, family_id, name")
      .eq("family_id", familyId)
      .eq("name", name)
      .maybeSingle();
    if (found) return toTag(found as TagRow);
    const { data, error } = await sb
      .from("tags")
      .insert({ family_id: familyId, name })
      .select("id, family_id, name")
      .single();
    if (error) throw error;
    return toTag(data as TagRow);
  }

  async listUsers(): Promise<AppUser[]> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("users")
      .select("id, family_id, display_name, email, color");
    if (error) throw error;
    return ((data ?? []) as UserRow[]).map(toUser);
  }

  async getCurrentUser(): Promise<AppUser> {
    const sb = await this.db();
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!user) throw new Error("未認証です");
    const { data, error } = await sb
      .from("users")
      .select("id, family_id, display_name, email, color")
      .eq("id", user.id)
      .single();
    if (error) throw error;
    const mapped = toUser(data as UserRow);
    // allowlist 外は弾く (二重チェック。認証段階でも検証)。
    if (!getAllowlist().includes(mapped.email)) {
      throw new Error("このアカウントは許可されていません");
    }
    return mapped;
  }

  async search(query: string, tag?: string): Promise<EventItem[]> {
    const sb = await this.db();
    const q = query.trim();
    const t = tag && tag !== "すべて" ? tag : undefined;

    let builder = sb.from("events").select(EVENT_SELECT);

    if (q) {
      // pg_trgm / ILIKE 部分一致 (title / plan_note / memory_note / places.name 横断)。
      const like = `%${q}%`;
      // places.name も含めるため、まず一致する event_id を places から引く。
      const { data: placeHits } = await sb
        .from("places")
        .select("event_id")
        .ilike("name", like);
      const placeEventIds = (placeHits ?? []).map(
        (r) => (r as { event_id: string }).event_id
      );
      const ors = [
        `title.ilike.${like}`,
        `plan_note.ilike.${like}`,
        `memory_note.ilike.${like}`,
      ];
      if (placeEventIds.length) {
        ors.push(`id.in.(${placeEventIds.join(",")})`);
      }
      builder = builder.or(ors.join(","));
    }

    const { data, error } = await builder.order("starts_at", {
      ascending: true,
    });
    if (error) throw error;
    let events = ((data ?? []) as unknown as EventRow[]).map(toEvent);
    if (t) events = events.filter((e) => e.tags.includes(t));
    return events;
  }

  // ---- push 購読 (Web Push / VAPID) ----

  async savePushSubscription(input: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    userId?: string;
  }): Promise<PushSubscriptionRecord> {
    const sb = await this.db();
    const {
      data: { user },
    } = await sb.auth.getUser();
    const userId = input.userId ?? user?.id ?? null;
    // endpoint 一意制約に合わせて upsert (再購読で重複を作らない)。
    const { data, error } = await sb
      .from("push_subscriptions")
      .upsert(
        {
          user_id: userId,
          endpoint: input.endpoint,
          keys: input.keys,
        },
        { onConflict: "endpoint" }
      )
      .select("id, user_id, endpoint, keys, created_at")
      .single();
    if (error) throw error;
    return toPushSubscription(data as PushSubscriptionRow);
  }

  async deletePushSubscription(endpoint: string): Promise<void> {
    const sb = await this.db();
    const { error } = await sb
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", endpoint);
    if (error) throw error;
  }

  async listPushSubscriptions(): Promise<PushSubscriptionRecord[]> {
    const sb = await this.db();
    const { data, error } = await sb
      .from("push_subscriptions")
      .select("id, user_id, endpoint, keys, created_at");
    if (error) throw error;
    return ((data ?? []) as PushSubscriptionRow[]).map(toPushSubscription);
  }
}

// supabase 実装のキャッシュ (per-request で cookie を読むためステートレスでよい)。
const g = globalThis as unknown as { __hakoSupabaseStore?: SupabaseDataStore };
export function getSupabaseStore(): SupabaseDataStore {
  if (!g.__hakoSupabaseStore) g.__hakoSupabaseStore = new SupabaseDataStore();
  return g.__hakoSupabaseStore;
}
