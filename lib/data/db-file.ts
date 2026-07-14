import fs from "node:fs";
import path from "node:path";
import type {
  AppUser,
  EventItem,
  PushSubscriptionRecord,
  Tag,
  WishlistItem,
} from "./types";
import {
  SEED_EVENTS,
  SEED_TAGS,
  SEED_USERS,
  SEED_WISHLIST,
} from "./seed";

// local バックエンドの永続ファイル入出力。
// /data/db.json に events/wishlist/tags/users + 採番シーケンスを保存する。
// (.gitignore の `/data/*.json` により VCS には入らない。2人利用なので同期 fs で十分。)

export interface DbSnapshot {
  version: number;
  seq: number;
  events: EventItem[];
  wishlist: WishlistItem[];
  tags: Tag[];
  users: AppUser[];
  pushSubscriptions: PushSubscriptionRecord[];
}

// version は据え置き (1)。pushSubscriptions は後方互換のため、
// 既存 db.json に無ければ空配列で補う (バージョンを上げて既存データを捨てない)。
export const DB_VERSION = 1;

// 環境変数で保存先を差し替え可能 (テストで一時ファイルを使うため)。既定は <cwd>/data/db.json。
export function dbFilePath(): string {
  if (process.env.HAKO_DB_FILE) return process.env.HAKO_DB_FILE;
  return path.join(process.cwd(), "data", "db.json");
}

// seed から初期スナップショットを生成する (毎回まっさらな deep copy)。
export function freshSnapshot(): DbSnapshot {
  return {
    version: DB_VERSION,
    seq: 1000,
    events: structuredClone(SEED_EVENTS),
    wishlist: structuredClone(SEED_WISHLIST),
    tags: structuredClone(SEED_TAGS),
    users: structuredClone(SEED_USERS),
    pushSubscriptions: [],
  };
}

// ファイルが読めればその内容を、無ければ seed 初期状態を返す。
// 破損/バージョン不一致時は seed にフォールバックして書き直す。
export function loadSnapshot(): DbSnapshot {
  const file = dbFilePath();
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, "utf8");
      const parsed = JSON.parse(raw) as Partial<DbSnapshot>;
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
          // 後方互換: 旧 db.json に無ければ空配列。
          pushSubscriptions: Array.isArray(parsed.pushSubscriptions)
            ? parsed.pushSubscriptions
            : [],
        };
      }
    }
  } catch {
    // 破損時は seed で作り直す (下でシード書き出し)。
  }
  const fresh = freshSnapshot();
  saveSnapshot(fresh);
  return fresh;
}

// スナップショットを JSON ファイルへ書き出す (ディレクトリが無ければ作成)。
export function saveSnapshot(snapshot: DbSnapshot): void {
  const file = dbFilePath();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    // アトミックに近い書き込み: 一時ファイルへ書いて rename。
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), "utf8");
    fs.renameSync(tmp, file);
  } catch {
    // 読み取り専用 FS 等では書き込み不能。その場合はメモリのみで継続する
    // (少なくとも当該プロセス内では整合が保たれる)。
  }
}

// seed 内容でファイルを上書きする (npm run seed:reset から利用)。
export function resetToSeed(): DbSnapshot {
  const fresh = freshSnapshot();
  saveSnapshot(fresh);
  return fresh;
}
