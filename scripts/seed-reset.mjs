#!/usr/bin/env node
// local バックエンドの永続ファイル (/data/db.json) を seed 初期状態に戻す。
// Evaluator が検証データをリセットできるように用意。
// 実行: npm run seed:reset   (= node scripts/seed-reset.mjs)
//
// seed.ts (TypeScript) を Node から直接読めないため、seed 内容をこのスクリプトに
// ミラーせず、TS の seed をビルド無しで使うのは難しい。そこで JSON を「消す」ことで
// 次回のアプリ起動時に lib/data/db-file.ts の loadSnapshot() が seed から作り直す。
// これが最も seed の単一ソース (seed.ts) を尊重するリセット方法。

import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const dbFile = process.env.HAKO_DB_FILE
  ? path.resolve(process.env.HAKO_DB_FILE)
  : path.join(process.cwd(), "data", "db.json");

try {
  if (fs.existsSync(dbFile)) {
    fs.rmSync(dbFile);
    console.log(`[seed:reset] 削除しました: ${dbFile}`);
  } else {
    console.log(`[seed:reset] 既に存在しません: ${dbFile}`);
  }
  // 一時ファイルが残っていれば掃除
  const tmp = `${dbFile}.tmp`;
  if (fs.existsSync(tmp)) fs.rmSync(tmp);
  console.log(
    "[seed:reset] 次回のアプリ起動時に seed から /data/db.json を再生成します。"
  );
} catch (err) {
  console.error("[seed:reset] 失敗:", err);
  process.exit(1);
}
