import type { Reaction } from "./data/types";

// リアクション吹き出しの表示用に整形する (mock_script.js の detailReactions に一致)。
//  アバター背景: by==='たろう'→#1a1a1a / 'はなこ'→#b0b0b0 / その他→accent
//  イニシャル : by の先頭1文字 (無ければ 'あ')
export interface ReactionView {
  id: string;
  emoji: string;
  comment: string;
  hasComment: boolean;
  initial: string;
  avatarBg: string;
}

export function reactionAvatarBg(by?: string): string {
  if (by === "たろう") return "#1a1a1a";
  if (by === "はなこ") return "#b0b0b0";
  return "var(--accent)";
}

export function toReactionView(r: Reaction): ReactionView {
  const comment = r.comment ?? "";
  return {
    id: r.id,
    emoji: r.emoji ?? "",
    comment,
    hasComment: comment.length > 0,
    initial: (r.by || "あ")[0],
    avatarBg: reactionAvatarBg(r.by),
  };
}

// タグのトグル (存在すれば外す / 無ければ追加)。編集導線で使用。
export function toggleTag(tags: string[], tag: string): string[] {
  return tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
}
