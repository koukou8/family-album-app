# Sprint 6 評価結果

**判定:** 合格
**評価日:** 2026-07-09
**評価対象:** Sprint 6 - 地図（Leaflet + OpenStreetMap）
**評価方法:** `npm run build` + `npm test` + preview 実操作(OSMタイル/ピン/遷移をブラウザで確認)

## スコア

| 基準 | スコア | 閾値 | 判定 |
|------|--------|------|------|
| 機能完全性 | 5/5 | 4 | PASS |
| 動作安定性 | 5/5 | 4 | PASS |
| UI/UX品質 | 5/5 | 3 | PASS |
| エラーハンドリング | 4/5 | 3 | PASS |
| 回帰なし | 5/5 | 5 | PASS |

## テスト結果詳細

### 合格した項目
- **アルバム マップ(実地図化)**: `/album`→マップで **Leaflet + OSM タイルが実ロード**(6/6 tile complete・naturalWidth>0)。past 6件の **accent 雫カスタムマーカー(divIcon)** + タイトルラベル。`© OpenStreetMap contributors` 帰属表記。ズームコントロール。fitBounds で全ピン(名古屋〜東京)が収まる広域表示。
- **ピンタップ→遷移**: 箱根温泉旅行のピンをタップ → ハコ詳細が open(露天風呂メモ表示)。
- **ハコ詳細 計画タブの場所地図(実地図化)**: zoom14 の精細 OSM 地図(箱根町・国道1号・須雲川等の地名)+ 天成園（箱根湯本）の accent ピン + 帰属表記 + placeName/食べログリンク。
- **SSR回避**: `dynamic(() => import("./LeafletMap"), { ssr:false })` により `/album` は Static prerender のまま(ビルドで Leaflet SSR エラーなし)。デフォルトマーカーPNG不使用(divIcon)で画像404なし。
- `npm run build` 成功(local/supabase 両方)。`npm test` 32件 pass(既存30 + albumMapPins 2)。コンソールエラーなし。回帰なし(グリッド/検索/タグ/他画面健在)。

### 不合格の項目
- なし。

## バグ一覧
| # | 重要度 | 内容 | 再現手順 |
|---|--------|------|----------|
| - | - | なし | - |

## メモ
- アルバムマップは名古屋(136.9)〜東京(139.x)を含む fitBounds のため広域=低ズームで、タイルは淡色に見える(正常)。ハコ詳細の zoom14 小地図で精細描画を確認済み。将来、日本国内に絞る/クラスタリング等の改善余地あり(スコープ外)。
- タイルは実行時に `*.tile.openstreetmap.org` から取得(next.config 許可済み)。オフライン時のタイルキャッシュは Sprint 8(PWA)で検討。

## Generator への指示
- 合格。Sprint 7(Web Push + リマインド + 「◯年前の今日」)へ進んでよい。「◯年前の今日」はホームのハードコード ID を starts_at ベースの動的判定に置換すること。
