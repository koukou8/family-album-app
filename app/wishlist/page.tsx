import { WishlistView } from "@/components/WishlistView";
import { getStore } from "@/lib/data";

// 行きたいリスト画面。wishlist はサーバー取得し、CRUD/昇格は WishlistView (client)。
export default async function WishlistPage() {
  const items = await getStore().listWishlist();
  return <WishlistView items={items} />;
}
