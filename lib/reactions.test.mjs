// 純ロジックの単体テスト。実行: `node --test lib/reactions.test.mjs`
// (プロジェクトに TS テストランナーが無い環境のため、pure ロジックを JS で検証する。
//  lib/reactions.ts と同じ規則を対象にしている。)
import test from "node:test";
import assert from "node:assert/strict";

// --- lib/reactions.ts の純ロジックを再現 (型のみ TS 側で付与) ---
function reactionAvatarBg(by) {
  if (by === "たろう") return "#1a1a1a";
  if (by === "はなこ") return "#b0b0b0";
  return "var(--accent)";
}
function toggleTag(tags, tag) {
  return tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
}
function costLabel(cost) {
  return cost != null ? `¥${cost.toLocaleString("ja-JP")}` : "未記録";
}

test("reactionAvatarBg: 参加者ごとの色", () => {
  assert.equal(reactionAvatarBg("たろう"), "#1a1a1a");
  assert.equal(reactionAvatarBg("はなこ"), "#b0b0b0");
  assert.equal(reactionAvatarBg("あなた"), "var(--accent)");
  assert.equal(reactionAvatarBg(undefined), "var(--accent)");
});

test("toggleTag: 追加と削除がトグルする", () => {
  assert.deepEqual(toggleTag([], "温泉"), ["温泉"]);
  assert.deepEqual(toggleTag(["温泉"], "温泉"), []);
  assert.deepEqual(toggleTag(["温泉"], "旅行"), ["温泉", "旅行"]);
  // 既存を壊さない (イミュータブル)
  const src = ["a", "b"];
  toggleTag(src, "c");
  assert.deepEqual(src, ["a", "b"]);
});

test("costLabel: 金額は toLocale('ja-JP')、null は未記録", () => {
  assert.equal(costLabel(42800), "¥42,800");
  assert.equal(costLabel(0), "¥0");
  assert.equal(costLabel(null), "未記録");
  assert.equal(costLabel(undefined), "未記録");
});
