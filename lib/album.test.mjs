// アルバムの純フィルタロジック (検索 + タグ絞り込み AND) と wishlist convert 意味論を
// JS ミラーで検証する。実装は lib/album.ts / lib/data/local.ts に一致させている。
// 実行: `node --test lib/album.test.mjs`
import test from "node:test";
import assert from "node:assert/strict";

// --- lib/album.ts の純ロジックを再現 ---
function matchesAlbumQuery(e, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [e.title, e.planNote ?? "", e.memoryNote ?? "", e.place?.name ?? ""]
    .join("\n")
    .toLowerCase();
  return hay.includes(q);
}
function matchesAlbumTag(e, tag) {
  if (!tag || tag === "すべて") return true;
  return e.tags.includes(tag);
}
function filterAlbum(events, query, tag) {
  return events.filter(
    (e) => matchesAlbumTag(e, tag) && matchesAlbumQuery(e, query)
  );
}
const PRESETS = [
  { x: "28%", y: "34%" },
  { x: "68%", y: "58%" },
  { x: "46%", y: "72%" },
  { x: "78%", y: "30%" },
];
function albumPinPosition(index) {
  const preset = PRESETS[index];
  if (preset) return preset;
  const cols = [22, 50, 78];
  const rows = [22, 46, 70, 88];
  const col = cols[index % cols.length];
  const row = rows[Math.floor(index / cols.length) % rows.length];
  return { x: `${col}%`, y: `${row}%` };
}

// past イベント (mock 準拠の抜粋)
const PAST = [
  { id: "1", title: "箱根温泉旅行", planNote: "新宿からロマンスカーで。", memoryNote: "露天風呂が最高。", place: { name: "天成園（箱根湯本）" }, tags: ["温泉", "旅行"] },
  { id: "3", title: "名古屋へ帰省", planNote: "のぞみで名古屋へ。", memoryNote: "庭のバラが満開。", place: { name: "名古屋（実家）" }, tags: ["帰省"] },
  { id: "5", title: "江ノ島デート", planNote: "", memoryNote: "しらす丼を食べた。", place: { name: "江ノ島" }, tags: ["デート", "海"] },
  { id: "6", title: "武蔵家の家系ラーメン", planNote: "", memoryNote: "こってりで替え玉必須。", place: { name: "武蔵家（吉祥寺）" }, tags: ["ラーメン"] },
  { id: "9", title: "隅田川花火大会", planNote: "", memoryNote: "浴衣で行った。", place: { name: "隅田川" }, tags: ["夏"] },
  { id: "10", title: "秩父でいちご狩り", planNote: "", memoryNote: "あまおうが甘くて最高。", place: { name: "秩父 観光農園" }, tags: ["おでかけ"] },
];

test("filterAlbum: 空クエリ + すべて は全 past を返す", () => {
  const r = filterAlbum(PAST, "", "すべて");
  assert.equal(r.length, 6);
});

test("filterAlbum: タイトル部分一致 (ラーメン)", () => {
  const r = filterAlbum(PAST, "ラーメン", "すべて");
  assert.deepEqual(r.map((e) => e.id), ["6"]);
});

test("filterAlbum: 場所名で一致 (箱根)", () => {
  const r = filterAlbum(PAST, "箱根", "すべて");
  assert.deepEqual(r.map((e) => e.id), ["1"]);
});

test("filterAlbum: 思い出メモで一致 (露天)", () => {
  const r = filterAlbum(PAST, "露天", "すべて");
  assert.deepEqual(r.map((e) => e.id), ["1"]);
});

test("filterAlbum: 計画メモで一致 (のぞみ)", () => {
  const r = filterAlbum(PAST, "のぞみ", "すべて");
  assert.deepEqual(r.map((e) => e.id), ["3"]);
});

test("filterAlbum: タグ絞り込み (温泉)", () => {
  const r = filterAlbum(PAST, "", "温泉");
  assert.deepEqual(r.map((e) => e.id), ["1"]);
});

test("filterAlbum: 検索 と タグ は AND", () => {
  // タグ「夏」かつ「花火」→ 隅田川花火大会のみ
  assert.deepEqual(filterAlbum(PAST, "花火", "夏").map((e) => e.id), ["9"]);
  // タグ「温泉」かつ「ラーメン」→ 一致なし
  assert.deepEqual(filterAlbum(PAST, "ラーメン", "温泉"), []);
});

test("filterAlbum: 大文字小文字を無視 (英字 OK)", () => {
  const data = [{ id: "x", title: "Cafe LATTE", planNote: "", memoryNote: "", place: { name: "" }, tags: [] }];
  assert.equal(filterAlbum(data, "latte", "すべて").length, 1);
});

test("albumPinPosition: 先頭4件は mock 座標", () => {
  assert.deepEqual(albumPinPosition(0), { x: "28%", y: "34%" });
  assert.deepEqual(albumPinPosition(3), { x: "78%", y: "30%" });
});

test("albumPinPosition: 5件目以降も決定的に座標を返す", () => {
  const p4 = albumPinPosition(4);
  assert.match(p4.x, /%$/);
  assert.match(p4.y, /%$/);
  // 決定的 (同 index は同座標)
  assert.deepEqual(albumPinPosition(4), p4);
});

// --- Sprint 6: Leaflet 実地図用 albumMapPins の意味論 ---
// place が lat/lng を持つイベントのみを {id,lat,lng,title} のピンにする。
function albumMapPins(events) {
  const pins = [];
  for (const e of events) {
    const p = e.place;
    if (p && typeof p.lat === "number" && typeof p.lng === "number") {
      pins.push({ id: e.id, lat: p.lat, lng: p.lng, title: e.title });
    }
  }
  return pins;
}

test("albumMapPins: lat/lng を持つ place だけがピンになる", () => {
  const events = [
    { id: "1", title: "箱根温泉旅行", place: { name: "天成園", lat: 35.2325, lng: 139.1069 } },
    { id: "4", title: "歯科検診", place: null }, // 場所なし → 除外
    { id: "x", title: "場所名のみ", place: { name: "名称のみ" } }, // 座標なし → 除外
  ];
  const pins = albumMapPins(events);
  assert.deepEqual(pins.map((p) => p.id), ["1"]);
  assert.deepEqual(pins[0], { id: "1", lat: 35.2325, lng: 139.1069, title: "箱根温泉旅行" });
});

test("albumMapPins: 座標を持つ past 全件がピンになる (seed 相当)", () => {
  const events = [
    { id: "1", title: "箱根温泉旅行", place: { name: "天成園", lat: 35.2325, lng: 139.1069 } },
    { id: "3", title: "名古屋へ帰省", place: { name: "名古屋", lat: 35.1815, lng: 136.9066 } },
    { id: "5", title: "江ノ島デート", place: { name: "江ノ島", lat: 35.2996, lng: 139.4801 } },
    { id: "6", title: "武蔵家", place: { name: "武蔵家", lat: 35.7038, lng: 139.5797 } },
    { id: "9", title: "隅田川花火大会", place: { name: "隅田川", lat: 35.7101, lng: 139.8017 } },
    { id: "10", title: "秩父でいちご狩り", place: { name: "秩父", lat: 35.9917, lng: 139.0857 } },
  ];
  const pins = albumMapPins(events);
  assert.equal(pins.length, 6);
  // 緯度経度が数値で保持されている
  assert.ok(pins.every((p) => typeof p.lat === "number" && typeof p.lng === "number"));
});

// --- lib/data/local.ts convertWishlistToEvent の意味論 ---
// wishlist を予定に昇格 → 新規 event を作り、wish.convertedEventId に紐付ける。
function convertWishlistToEvent(wishlist, id, newEventId) {
  const w = wishlist.find((x) => x.id === id);
  if (!w) throw new Error("wishlist not found");
  w.convertedEventId = newEventId;
  return newEventId;
}

test("convertWishlistToEvent: convertedEventId を紐付ける", () => {
  const wl = [{ id: "w-1", name: "界 箱根", convertedEventId: null }];
  convertWishlistToEvent(wl, "w-1", "e-1001");
  assert.equal(wl[0].convertedEventId, "e-1001");
});

test("convertWishlistToEvent: 未知 id は例外", () => {
  assert.throws(() => convertWishlistToEvent([], "nope", "e-1"), /not found/);
});
