"use client";

import type { EventItem } from "@/lib/data/types";
import { DetailProvider } from "./DetailContext";
import { DetailOverlay } from "./DetailOverlay";
import { EventForm } from "./EventForm";
import { Fab } from "./Fab";
import { ServiceWorkerRegistrar } from "./ServiceWorkerRegistrar";
import { TabBar } from "./TabBar";

// 全画面共通のモバイルシェル。タブバー / FAB / ハコ詳細オーバーレイを内包する。
// events はレイアウト(サーバー)から渡され、詳細オーバーレイの参照に使う。
export function AppShell({
  events,
  children,
}: {
  events: EventItem[];
  children: React.ReactNode;
}) {
  return (
    <DetailProvider events={events}>
      <div className="app-shell">
        <div className="scroll-area">{children}</div>
        <TabBar />
        <Fab />
        <DetailOverlay />
        <EventForm />
      </div>
      <ServiceWorkerRegistrar />
    </DetailProvider>
  );
}
