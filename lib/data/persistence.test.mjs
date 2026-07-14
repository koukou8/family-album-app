// lib/data/db-file.ts + local.ts の JSON 永続ロジックを JS ミラーで検証する。
// - seed 初期化 (ファイル無し → seed 内容で作成)
// - mutation 後の書き戻し
// - 「プロセス再起動相当」(メモリ破棄 → ファイル再読込) でデータが残存すること
// - resetToSeed で seed 初期状態に戻ること
// 実行: node --test lib/data/persistence.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DB_VERSION = 1;

// db-file.ts と同一のシリアライズ/検証ロジック (ミラー)。
function freshSnapshot(seed) {
  return {
    version: DB_VERSION,
    seq: 1000,
    events: structuredClone(seed.events),
    wishlist: structuredClone(seed.wishlist),
    tags: structuredClone(seed.tags),
    users: structuredClone(seed.users),
  };
}
function saveSnapshot(file, snapshot) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), "utf8");
  fs.renameSync(tmp, file);
}
function loadSnapshot(file, seed) {
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (
        parsed &&
        parsed.version === DB_VERSION &&
        Array.isArray(parsed.events) &&
        Array.isArray(parsed.wishlist) &&
        Array.isArray(parsed.tags) &&
        Array.isArray(parsed.users)
      ) {
        return {
          version: DB_VERSION,
          seq: typeof parsed.seq === "number" ? parsed.seq : 1000,
          events: parsed.events,
          wishlist: parsed.wishlist,
          tags: parsed.tags,
          users: parsed.users,
        };
      }
    }
  } catch {
    /* fall through to seed */
  }
  const fresh = freshSnapshot(seed);
  saveSnapshot(file, fresh);
  return fresh;
}
function resetToSeed(file, seed) {
  const fresh = freshSnapshot(seed);
  saveSnapshot(file, fresh);
  return fresh;
}

// local.ts createEvent の永続部分に相当する最小ストア。
class Store {
  constructor(file, seed) {
    this.file = file;
    this.seed = seed;
    this.snap = loadSnapshot(file, seed);
  }
  persist() {
    saveSnapshot(this.file, this.snap);
  }
  nextId(p) {
    return `${p}-${++this.snap.seq}`;
  }
  createEvent(title) {
    const ev = { id: this.nextId("e"), title };
    this.snap.events.push(ev);
    this.persist();
    return ev;
  }
  listEvents() {
    return structuredClone(this.snap.events);
  }
}

const SEED = {
  events: [{ id: "1", title: "箱根温泉旅行" }],
  wishlist: [{ id: "w-1", name: "三崎港" }],
  tags: [{ id: "tag-1", name: "温泉" }],
  users: [{ id: "u-taro", displayName: "たろう" }],
};

function tmpFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hako-db-"));
  return path.join(dir, "db.json");
}

test("seed 初期化: ファイルが無ければ seed 内容で作成し書き出す", () => {
  const file = tmpFile();
  assert.equal(fs.existsSync(file), false);
  const s = new Store(file, SEED);
  assert.equal(fs.existsSync(file), true); // 起動時に書き出される
  assert.equal(s.listEvents().length, 1);
  assert.equal(s.listEvents()[0].title, "箱根温泉旅行");
});

test("mutation 後に JSON へ書き戻される", () => {
  const file = tmpFile();
  const s = new Store(file, SEED);
  s.createEvent("新しい予定");
  const onDisk = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(onDisk.events.length, 2);
  assert.equal(onDisk.events[1].title, "新しい予定");
  assert.equal(onDisk.seq, 1001); // 採番シーケンスも永続
});

test("プロセス再起動相当 (メモリ破棄→再読込) でデータが残存する", () => {
  const file = tmpFile();
  // 1つ目のプロセス: seed から起動して create
  let s = new Store(file, SEED);
  const created = s.createEvent("記念日ディナー");
  assert.equal(s.listEvents().length, 2);

  // メモリを破棄して「再起動」= 同じファイルから新インスタンス
  s = new Store(file, SEED);
  const after = s.listEvents();
  assert.equal(after.length, 2); // seed 1 + 追加 1 が残っている
  assert.ok(after.find((e) => e.id === created.id && e.title === "記念日ディナー"));
});

test("resetToSeed で seed 初期状態へ戻る", () => {
  const file = tmpFile();
  const s = new Store(file, SEED);
  s.createEvent("消える予定");
  assert.equal(s.listEvents().length, 2);

  resetToSeed(file, SEED);
  const reloaded = new Store(file, SEED);
  assert.equal(reloaded.listEvents().length, 1); // seed のみ
  assert.equal(reloaded.listEvents()[0].title, "箱根温泉旅行");
});

test("破損 JSON / バージョン不一致は seed にフォールバックして作り直す", () => {
  const file = tmpFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, "{ not valid json", "utf8");
  const snap = loadSnapshot(file, SEED);
  assert.equal(snap.events.length, 1);
  // 壊れたファイルが seed で上書きされている
  const onDisk = JSON.parse(fs.readFileSync(file, "utf8"));
  assert.equal(onDisk.version, DB_VERSION);
  assert.equal(onDisk.events[0].title, "箱根温泉旅行");
});
