import { AlbumView } from "@/components/AlbumView";
import { getStore } from "@/lib/data";

// アルバム画面。past イベントをサーバー取得し、検索/タグ絞り込み/表示切替は AlbumView (client)。
export default async function AlbumPage() {
  const events = await getStore().listEvents();
  const pastEvents = events.filter((e) => e.phase === "past");
  return <AlbumView pastEvents={pastEvents} />;
}
