"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useState } from "react";
import type { EventItem } from "@/lib/data/types";

// フォームの初期状態: 新規作成時に日付だけ埋めたい場合 defaultDay を指定できる。
export interface FormState {
  mode: "create" | "edit";
  event?: EventItem; // edit 時の対象
  defaultDay?: number; // create 時に 2026年7月の初期日を埋める
}

interface DetailCtx {
  events: EventItem[];
  // ハコ詳細オーバーレイ
  detailId: string | null;
  current: EventItem | null;
  open: (id: string) => void;
  close: () => void;
  // 予定作成 / 編集フォーム
  form: FormState | null;
  openCreate: (defaultDay?: number) => void;
  openEdit: (event: EventItem) => void;
  closeForm: () => void;
  // サーバーアクション後の再取得
  refresh: () => void;
}

const Ctx = createContext<DetailCtx | null>(null);

export function DetailProvider({
  events,
  children,
}: {
  events: EventItem[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [detailId, setDetailId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState | null>(null);

  const current = useMemo(
    () => events.find((e) => e.id === detailId) ?? null,
    [events, detailId]
  );

  const value = useMemo<DetailCtx>(
    () => ({
      events,
      detailId,
      current,
      open: (id: string) => setDetailId(id),
      close: () => setDetailId(null),
      form,
      openCreate: (defaultDay?: number) =>
        setForm({ mode: "create", defaultDay }),
      openEdit: (event: EventItem) => setForm({ mode: "edit", event }),
      closeForm: () => setForm(null),
      refresh: () => router.refresh(),
    }),
    [events, detailId, current, form, router]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDetail(): DetailCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDetail must be used within DetailProvider");
  return c;
}
