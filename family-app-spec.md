# 家族アプリ(仮)仕様書

- 作成日: 2026-07-06
- ステータス: ドラフト v0.2(旧v2機能をすべて初回リリースに統合)

---

## 1. 概要

夫婦2人だけで使うクローズドなWebアプリ。
「スケジュール共有」と「イベントの思い出記録」を1つのアプリで完結させる。

### コンセプト

**予定と思い出(ハコ)を別物にせず、同一エンティティのライフサイクルとして扱う。**

```
予定を作成 ──→ 当日までは「計画置き場」 ──→ 終了後は「思い出置き場」
              (行き方・予約リンク・持ち物)   (写真・感想・かかった費用)
```

- 予定を作った時点でハコが存在するため、「イベント後にハコを作る」という手動ステップが不要になり、記録が継続しやすい
- 予定なしの突発的な出来事用に「あとからハコだけ作る」導線も用意する

---

## 2. ユーザー・利用形態

| 項目 | 内容 |
|---|---|
| 想定ユーザー | 夫婦2人のみ |
| アクセス制御 | メールアドレスのallowlist(2アドレスのみ許可) |
| 招待フロー・権限管理 | 不要(実装しない) |
| 将来拡張 | テーブルに `family_id` を持たせておき、親族への開放余地だけ残す |
| 利用端末 | スマホブラウザ中心(PWAとしてホーム画面に追加) |

---

## 3. 機能要件(すべて初回リリースに含める)

### 3.1 カレンダー
- 予定のCRUD(タイトル・開始/終了日時・終日フラグ)
- **参加者フラグ**: 「ふたり」「自分だけ」「相手だけ」の3択。カレンダー上で色分け表示
- 月表示をメインに、ホーム画面で「今日・今週」の予定を一覧表示
- **繰り返し予定**: 毎週・毎月・毎年に対応。誕生日・結婚記念日は「毎年繰り返しの終日予定」として登録
- **予定リマインド**: 前日夜・当日朝などにWeb Pushで通知(タイミングは予定ごとに設定可)

### 3.2 ハコ(イベント記録)
- 予定(参加者=ふたり)に自動的に紐づく。単独作成も可能
- 開催前: 計画メモ(行き方・予約リンク・持ち物など自由記述)、場所情報
- 終了後: 写真アップロード、思い出メモ(感想)
- ハコ詳細画面は開催前=計画タブ、終了後=思い出タブをデフォルト表示
- **費用メモ**: ハコごとにかかった金額を記録。月間・年間の旅行/外食費を振り返れる簡易集計ビュー
- **リアクション・コメント**: スタンプ的リアクション(絵文字)とひとことコメントを相互に付けられる
- **タグ**: ハコにタグ付け(例: ラーメン、温泉、帰省)

### 3.3 行きたいところリスト
- 「いつか行きたい店・場所」のストック(名前・URL・メモ)
- 日程が決まったらワンタップでカレンダー予定(=ハコ)に昇格

### 3.4 検索・アルバム
- キーワード検索(タイトル・計画/思い出メモ・場所名を横断)
- タグによる絞り込み
- **地図表示**: 過去のハコを地図上にピン表示。ピンからハコ詳細へ遷移

### 3.5 振り返り・通知
- **「◯年前の今日」**: 過去の同日のハコをホームにカード表示 + Push通知で再浮上
- **Web Push通知**: 予定リマインド / 「◯年前の今日」の2種類(毎朝の定時バッチで判定・送信)

### 3.6 PWA
- ホーム画面追加対応(manifest / Service Worker)
- オフライン時の最低限の表示(閲覧キャッシュ)
- ※iOS SafariのWeb Pushは「ホーム画面に追加」した場合のみ動作(iOS 16.4+)。オンボーディングでホーム画面追加を促す導線を入れる

### 3.7 実装フェーズの目安

リリースは一括でも、開発は依存関係の少ない順にフェーズ分けを推奨:

1. **フェーズ1(土台)**: カレンダー・ハコ・行きたいリスト・PWA
2. **フェーズ2(記録の充実)**: 検索/タグ・費用メモ・リアクション/コメント
3. **フェーズ3(通知・地図)**: Web Push・繰り返し予定・「◯年前の今日」・地図表示

---

## 4. 画面構成(6画面)

| 画面 | 内容 |
|---|---|
| ホーム | 今日・今週の予定 + 直近の思い出 + 「◯年前の今日」カード |
| カレンダー | 月表示。参加者フラグで色分け。日タップで予定作成。繰り返し予定対応 |
| ハコ詳細 | 計画タブ / 思い出タブ。写真・メモ・場所・費用・タグ・リアクション/コメント |
| 行きたいリスト | ストック一覧。予定への昇格ボタン |
| アルバム | 過去のハコ一覧。検索バー・タグ絞り込み・「グリッド/マップ」表示切替 |
| 設定 | Push通知の許可・リマインドのデフォルトタイミング・タグ管理 |

---

## 5. データモデル

```sql
-- 将来の拡張用(MVPでは1レコードのみ)
families (
  id uuid primary key,
  name text
)

users (
  id uuid primary key,          -- Supabase Auth の user id
  family_id uuid references families(id),
  display_name text,
  color text                    -- カレンダー色分け用
)

-- 予定 = ハコ(同一エンティティ)
events (
  id uuid primary key,
  family_id uuid references families(id),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean default false,
  participants text not null,   -- 'both' | 'me' | 'partner'
  recurrence text,              -- 繰り返し: 'weekly' | 'monthly' | 'yearly' | null
  reminder_minutes integer[],   -- リマインド(開始何分前に通知するか。複数可)
  plan_note text,               -- 計画メモ(行き方・予約リンク等)
  memory_note text,             -- 思い出メモ(感想)
  cost integer,                 -- かかった費用(円)
  created_by uuid references users(id),
  created_at timestamptz default now()
)

photos (
  id uuid primary key,
  event_id uuid references events(id),
  storage_path text not null,   -- R2 / Supabase Storage のパス
  thumbnail_path text,
  taken_at timestamptz,
  created_at timestamptz default now()
)

places (
  id uuid primary key,
  event_id uuid references events(id),
  name text not null,
  url text,                     -- Google Maps / 食べログ等
  lat double precision,
  lng double precision
)

wishlist (
  id uuid primary key,
  family_id uuid references families(id),
  name text not null,
  url text,
  note text,
  converted_event_id uuid references events(id),  -- 昇格済みなら参照
  created_at timestamptz default now()
)

reactions (
  id uuid primary key,
  event_id uuid references events(id),
  user_id uuid references users(id),
  emoji text,                   -- スタンプ(絵文字)
  comment text,                 -- ひとことコメント(emojiとどちらか必須)
  created_at timestamptz default now()
)

tags (
  id uuid primary key,
  family_id uuid references families(id),
  name text not null
)

event_tags (
  event_id uuid references events(id),
  tag_id uuid references tags(id),
  primary key (event_id, tag_id)
)

push_subscriptions (
  id uuid primary key,
  user_id uuid references users(id),
  endpoint text not null,
  keys jsonb not null,          -- p256dh / auth
  created_at timestamptz default now()
)
```

- ハコを別テーブルにせず `events` に集約(plan_note / memory_note / photos / places / reactions / tags をぶら下げる)
- 全テーブルに `family_id` ベースのRLSを適用
- 「◯年前の今日」はスキーマ追加不要(過去の同日の `events` をクエリで抽出)
- キーワード検索はPostgresの `pg_trgm` + ILIKE による部分一致で実装(日本語の形態素解析ベースFTSは大掛かりなので採用しない)

---

## 6. 技術スタック

| レイヤ | 採用技術 | 備考 |
|---|---|---|
| フロント | Next.js(App Router) | PWA対応 |
| 認証 | Supabase Auth | メールallowlist(2アドレス) |
| DB | Supabase(PostgreSQL) | RLSでfamily_id分離 |
| 画像ストレージ | Cloudflare R2 | egress無料。Supabase Storageも代替候補 |
| ホスティング | Vercel または Cloudflare(OpenNext) | 無料枠内で運用 |
| 通知 | Web Push(VAPID)+ 定時バッチ | Vercel Cron / Cloudflare Cron Triggersで毎朝実行(リマインド・◯年前の今日) |
| 地図 | Leaflet + OpenStreetMap | 無料で完結。Google Maps埋め込みも代替候補 |
| 検索 | PostgreSQL `pg_trgm` | 日本語の部分一致検索 |

### 画像まわりの方針
- アップロード時にクライアント側でリサイズ(長辺2000px程度)
- サムネイル生成(一覧表示用、長辺400px程度)
- オリジナルは保存しない or 別バケットに退避(コスト次第)

---

## 7. 認証・セキュリティ

- Supabase Authでログイン。allowlistにない場合はサインアップ不可
- 全テーブルRLS有効。`family_id` が自分の所属familyと一致する行のみ読み書き可
- 画像は署名付きURLで配信(公開バケットにしない)

---

## 8. 非機能要件

- スマホファーストUI(PC表示は最低限)
- 無料枠内での運用を前提にコスト設計(最大コスト要因は画像ストレージ)
- 2人利用なのでパフォーマンス要件は緩いが、アルバムの写真一覧は遅延読み込み必須

---

## 9. 未決事項・今後の検討

- [ ] アプリ名
- [ ] ホスティング先の確定(Vercel vs Cloudflare)
- [ ] 画像オリジナル保存の要否
- [ ] 「相手だけ」の予定を相手が編集できるか(編集権限の扱い)
- [ ] リマインドのデフォルトタイミング(前日21時 / 当日8時 など)
- [ ] 地図ライブラリの確定(Leaflet+OSM vs Google Maps)
- [ ] 費用集計ビューの粒度(月別のみ / 年別・タグ別も出すか)
