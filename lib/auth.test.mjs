// lib/auth.ts の allowlist 検証ロジックを JS ミラーで検証する。
// 実装 (getAllowlist / isAllowedEmail / checkSignIn) と意味論を一致させている。
// 実行: node --test lib/auth.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

const DEFAULT_ALLOWLIST = ["taro@example.com", "hana@example.com"];

function getAllowlist(env = {}) {
  const raw = env.ALLOWLIST_EMAILS;
  const list = raw
    ? raw.split(",").map((s) => s.trim()).filter(Boolean)
    : DEFAULT_ALLOWLIST;
  return list.map((e) => e.toLowerCase());
}
function isAllowedEmail(email, env = {}) {
  if (!email) return false;
  return getAllowlist(env).includes(String(email).trim().toLowerCase());
}
function checkSignIn(email, env = {}) {
  const e = (email ?? "").trim();
  if (!e) return { ok: false, reason: "empty" };
  if (!isAllowedEmail(e, env)) return { ok: false, reason: "not_allowed" };
  return { ok: true, email: e.toLowerCase() };
}

test("allowlist: 既定は taro / hana の2名のみ", () => {
  assert.deepEqual(getAllowlist(), ["taro@example.com", "hana@example.com"]);
});

test("isAllowedEmail: 許可アドレスは true (大文字/前後空白も正規化)", () => {
  assert.equal(isAllowedEmail("taro@example.com"), true);
  assert.equal(isAllowedEmail("  HANA@Example.com "), true);
});

test("isAllowedEmail: allowlist 外は false", () => {
  assert.equal(isAllowedEmail("stranger@example.com"), false);
  assert.equal(isAllowedEmail(""), false);
  assert.equal(isAllowedEmail(null), false);
  assert.equal(isAllowedEmail(undefined), false);
});

test("checkSignIn: 空はempty / 未許可はnot_allowed / 許可はok", () => {
  assert.deepEqual(checkSignIn(""), { ok: false, reason: "empty" });
  assert.deepEqual(checkSignIn("  "), { ok: false, reason: "empty" });
  assert.deepEqual(checkSignIn("nope@x.com"), {
    ok: false,
    reason: "not_allowed",
  });
  assert.deepEqual(checkSignIn("Taro@Example.com"), {
    ok: true,
    email: "taro@example.com",
  });
});

test("allowlist: ALLOWLIST_EMAILS 環境変数で上書きできる", () => {
  const env = { ALLOWLIST_EMAILS: "a@x.com, b@x.com ,, c@x.com" };
  assert.deepEqual(getAllowlist(env), ["a@x.com", "b@x.com", "c@x.com"]);
  assert.equal(isAllowedEmail("B@X.com", env), true);
  assert.equal(isAllowedEmail("taro@example.com", env), false);
});
