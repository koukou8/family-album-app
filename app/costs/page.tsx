import { CostsView } from "@/components/CostsView";
import { getStore } from "@/lib/data";
import { summarizeCosts } from "@/lib/costs";

// 費用集計ページ。ホーム統計「今年の旅行・外食費」タップで到達する。
// past + cost ありのハコを年別・月別に集計 (純ロジックは lib/costs.ts)。
export default async function CostsPage() {
  const events = await getStore().listEvents();
  const summary = summarizeCosts(events);
  return <CostsView summary={summary} />;
}
