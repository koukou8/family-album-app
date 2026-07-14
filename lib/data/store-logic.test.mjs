// store の Sprint3 依存ロジック (addReaction 検証 / updateEvent の patch 意味論) を
// JS ミラーで検証する。実装は lib/data/local.ts に一致させている。
// 実行: `node --test lib/data/store-logic.test.mjs`
import test from "node:test";
import assert from "node:assert/strict";

// --- local.ts addReaction のバリデーション部分 ---
function validateReaction(reaction) {
  if (!reaction.emoji && !reaction.comment) {
    throw new Error("emoji か comment のどちらかが必須です");
  }
  return { emoji: reaction.emoji, comment: reaction.comment, by: reaction.by ?? "あなた" };
}

// --- local.ts updateEvent の patch 適用 (Sprint3 で使う項目) ---
function applyPatch(e, patch) {
  return {
    ...e,
    planNote: patch.planNote !== undefined ? patch.planNote : e.planNote,
    memoryNote: patch.memoryNote !== undefined ? patch.memoryNote : e.memoryNote,
    cost: patch.cost !== undefined ? patch.cost : e.cost,
    tags: patch.tags ?? e.tags,
  };
}

test("addReaction: emoji のみ可 / by 既定は あなた", () => {
  const r = validateReaction({ emoji: "❤️" });
  assert.equal(r.emoji, "❤️");
  assert.equal(r.by, "あなた");
});

test("addReaction: comment のみでも可", () => {
  const r = validateReaction({ comment: "いいね" });
  assert.equal(r.comment, "いいね");
});

test("addReaction: emoji も comment も無いと例外", () => {
  assert.throws(() => validateReaction({}), /どちらかが必須/);
  assert.throws(() => validateReaction({ emoji: "", comment: "" }), /どちらかが必須/);
});

test("updateEvent: メモ/費用/タグの部分更新", () => {
  const base = { planNote: "旧計画", memoryNote: "旧思い出", cost: 100, tags: ["温泉"] };
  // 費用を null(未記録)へ、タグ差し替え、思い出メモ更新
  const next = applyPatch(base, { memoryNote: "新思い出", cost: null, tags: ["旅行", "夏"] });
  assert.equal(next.planNote, "旧計画"); // 未指定は保持
  assert.equal(next.memoryNote, "新思い出");
  assert.equal(next.cost, null);
  assert.deepEqual(next.tags, ["旅行", "夏"]);
});

test("updateEvent: cost=0 は未記録扱いにせず 0 として保持", () => {
  const next = applyPatch({ cost: 500 }, { cost: 0 });
  assert.equal(next.cost, 0);
});
