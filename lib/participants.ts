import type { Participants } from "./data/types";

// 参加者フラグの色分け (docs/spec.md / mock_script.js の PC と一致)
//  both    (ふたり)   : accent #d2553b
//  me      (自分だけ) : #1a1a1a
//  partner (相手だけ) : #b0b0b0 (ラベルは #8a8a8a)
export interface ParticipantStyle {
  color: string; // ドット / 縦バー色
  label: string; // 表示ラベル
  labelColor: string; // ラベル文字色
}

export const PARTICIPANT_STYLES: Record<Participants, ParticipantStyle> = {
  both: { color: "var(--accent)", label: "ふたり", labelColor: "var(--accent)" },
  me: { color: "#1a1a1a", label: "自分だけ", labelColor: "#1a1a1a" },
  partner: { color: "#b0b0b0", label: "相手だけ", labelColor: "#8a8a8a" },
};

export function participantStyle(p: Participants): ParticipantStyle {
  return PARTICIPANT_STYLES[p];
}
