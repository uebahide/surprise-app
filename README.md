# サプライズカレンダー

毎日ひとつ小さなドアを開けると、その日のサプライズギフトが出てくるカレンダー。
推しノート（uchinooshi-app）から切り出した独立アプリです。

- **贈る人**: 推しノートと同じアカウントでログイン → カレンダーを作り、日付ごとにギフト（メッセージ・ギフトカード・チケット）を入れる。準備画面はさらにパスワードでロック。
- **受け取る人**: 共有リンク `/c/<token>` を開くだけ（ログイン不要）。ドアはその日になるまで開けられず、まだ開けていないドアの中身はサーバーから一切渡されません。
- 開けたギフトは DB のトリガーで変更・削除できません。

## データベース

共有 Supabase プロジェクトの `surprise` スキーマを使います（定義は [uebahide/supabase-db](https://github.com/uebahide/supabase-db) の `supabase/migrations/*_surprise_init.sql`）。

- `surprise.calendars` / `surprise.gifts`（RLS で本人のみ）
- 受け取り側は `surprise.recipient_calendar(token)` / `surprise.open_gift(token, date)` の RPC 経由のみ

## セットアップ

1. supabase-db のマイグレーションをマージ（Check → deploy。本番反映済み）
2. Supabase Dashboard → Settings → API → **Exposed schemas** に `surprise` を追加
3. Vercel でこのリポジトリを Import し、環境変数を設定
   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`（推しノートと同じ値）
4. Supabase → Authentication → URL Configuration → Redirect URLs に `https://<ドメイン>/auth/callback` を追加

## QRチケット

ギフトに「🎟️ QRチケット」（肩もみ券など）を入れると、扉を開けたときに `surprise.tickets` に1枚発行され、受け取る人の「わたしのチケット」に QR 付きで入ります。
使うときは贈る人がその QR をスマホのカメラで読む → `/t/<code>`（ログイン必須）で「使用済みにする」。使用済みは受け取る人の一覧から消え、二度と使えません。一覧は `/tickets`。

## Claude から設定する（MCP・任意）

環境変数を追加すると `https://<ドメイン>/api/mcp/<MCP_SECRET>` が MCP サーバーになります。

| 変数 | 内容 |
| --- | --- |
| `MCP_SECRET` | 24文字以上のランダム文字列（URL の一部。漏らさない） |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase の service_role キー |
| `MCP_USER_ID` | 自分の auth ユーザー ID（このユーザーのカレンダーだけ操作） |

Claude の「設定 → コネクタ → カスタムコネクタを追加」に上の URL を登録。
ツール: `list_calendars` / `list_gifts` / `set_gifts` / `set_active` / `delete_gift` / `list_tickets` / `use_ticket`（開封済みは変更不可）。

日付ごとにオン・オフできます。オフの日は受け取る人のカレンダーに出ず、開けられません（中身は残ります）。

## 開発

```bash
cp .env.example .env.local   # 値を入れる
npm install
npm run dev
```
