# Task Revenue Manager

プロジェクト・タスク・売上を一元管理するWebアプリケーション。
**すべて無料プランで運用可能です。**

## 機能

- **プロジェクト管理**: 権限管理(Admin/Manager/Member)、メンバー招待
- **タスク管理**: カンバンボード、リストビュー、階層タスク
- **議事録→タスク変換**: 議事録をアップロードし、AIでタスク提案を生成
- **売上管理**: タスク完了時の自動売上記録、月次ダッシュボード
- **見積書・請求書**: 見積→請求変換、消費税10%対応
- **Slack連携**: 2アカウント対応、メッセージ保存・タスク紐付け

## 技術スタック

| レイヤー | 技術 | 無料プラン |
|---------|------|-----------|
| Frontend | React + TypeScript (Vite) | Vercel Free |
| Backend | Express.js + TypeScript | Render Free |
| Database | Supabase (PostgreSQL) | Supabase Free (500MB) |
| Auth | Supabase Auth | Supabase Free (50K MAU) |

## 無料デプロイ手順

### Step 1: Supabase (データベース + 認証)

1. [supabase.com](https://supabase.com) でアカウント作成
2. 「New Project」でプロジェクトを作成
3. SQL Editor で `supabase/schema.sql` の内容を貼り付けて実行
4. Settings > API から以下をメモ:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**
   - **service_role key** (秘密鍵、バックエンドのみで使用)
5. Authentication > Providers で「Email」を有効化
6. (任意) Google OAuth を設定する場合は Google Cloud Console でクライアントIDを取得

### Step 2: Backend → Render (無料)

1. [render.com](https://render.com) でアカウント作成
2. 「New Web Service」→ GitHub リポジトリを接続
3. 設定:
   - **Name**: `task-revenue-manager-api`
   - **Root Directory**: `server`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Plan**: **Free**
4. Environment Variables を設定:
   - `SUPABASE_URL` = Step 1 の Project URL
   - `SUPABASE_ANON_KEY` = Step 1 の anon key
   - `SUPABASE_SERVICE_ROLE_KEY` = Step 1 の service_role key
   - `CLIENT_URL` = (Step 3 完了後に Vercel の URL を設定)
   - `NODE_ENV` = `production`
5. デプロイ完了後、URLをメモ (例: `https://task-revenue-manager-api.onrender.com`)

> **注意**: Render Free プランは15分間アクセスがないとスリープします。
> 初回アクセス時に30秒ほど起動時間がかかります。

### Step 3: Frontend → Vercel (無料)

1. [vercel.com](https://vercel.com) でアカウント作成
2. 「New Project」→ GitHub リポジトリを接続
3. 設定:
   - **Root Directory**: `client`
   - **Framework Preset**: Vite
4. Environment Variables を設定:
   - `VITE_SUPABASE_URL` = Step 1 の Project URL
   - `VITE_SUPABASE_ANON_KEY` = Step 1 の anon key
   - `VITE_API_URL` = Step 2 の Render URL + `/api` (例: `https://task-revenue-manager-api.onrender.com/api`)
5. デプロイ

### Step 4: Render の CLIENT_URL を更新

1. Render のダッシュボードに戻る
2. Environment Variables で `CLIENT_URL` を Vercel の URL に設定 (例: `https://task-revenue-manager.vercel.app`)
3. 自動で再デプロイされます

## ローカル開発

```bash
# 1. リポジトリをクローン
git clone https://github.com/taketo0904/task-revenue-manager.git
cd task-revenue-manager

# 2. 環境変数を設定
cp .env.example .env
# .env にSupabaseのURL・キーを設定

# 3. 依存関係インストール
npm install

# 4. 開発サーバー起動 (フロント + バックエンド同時)
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001

## 無料プランの制限

| サービス | 制限 |
|---------|------|
| Supabase | DB 500MB、帯域 5GB/月、50K MAU、Edge Functions 50万回/月 |
| Render | 750時間/月、15分スリープ、512MB RAM |
| Vercel | 帯域 100GB/月、100回デプロイ/日、サーバーレス実行10秒 |

小〜中規模チーム (10人以下) での利用には十分な容量です。

## ライセンス

MIT
