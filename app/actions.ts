"use server";

import { revalidatePath } from "next/cache";
import { getStore } from "@/lib/data";
import type { EventInput, WishlistItem } from "@/lib/data/types";

// 予定 (= ハコ) の CRUD サーバーアクション。
// local バックエンドはサーバープロセス内メモリの singleton なので、
// 変更後は revalidatePath で全画面のサーバー再取得を促す。
// 呼び出し側は結果を受け取った後に router.refresh() を呼ぶ。

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createEventAction(input: EventInput) {
  const ev = await getStore().createEvent(input);
  revalidateAll();
  return ev;
}

export async function updateEventAction(
  id: string,
  patch: Partial<EventInput>
) {
  const ev = await getStore().updateEvent(id, patch);
  revalidateAll();
  return ev;
}

export async function deleteEventAction(id: string) {
  await getStore().deleteEvent(id);
  revalidateAll();
}

// リアクション追加。emoji か comment のどちらか必須 (store 側でも検証)。
export async function addReactionAction(
  eventId: string,
  reaction: { emoji?: string; comment?: string; by?: string }
) {
  const ev = await getStore().addReaction(eventId, reaction);
  revalidateAll();
  return ev;
}

// ---- 行きたいリスト (wishlist) ----

export async function createWishlistItemAction(
  input: Pick<WishlistItem, "name" | "url" | "note">
) {
  const item = await getStore().createWishlistItem(input);
  revalidateAll();
  return item;
}

export async function updateWishlistItemAction(
  id: string,
  patch: Partial<Pick<WishlistItem, "name" | "url" | "note">>
) {
  const item = await getStore().updateWishlistItem(id, patch);
  revalidateAll();
  return item;
}

export async function deleteWishlistItemAction(id: string) {
  await getStore().deleteWishlistItem(id);
  revalidateAll();
}

// 行きたい場所を予定(=ハコ)に昇格する。convertedEventId を紐付ける。
export async function convertWishlistToEventAction(
  id: string,
  input: EventInput
) {
  const ev = await getStore().convertWishlistToEvent(id, input);
  revalidateAll();
  return ev;
}
