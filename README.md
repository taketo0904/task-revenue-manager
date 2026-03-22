# Task Revenue Manager

プロジェクト・タスク・売上を一元管理するWebアプリケーション。

## 機能

- **プロジェクト管理**: 権限管理(Admin/Manager/Member)、メンバー招待
- **タスク管理**: カンバンボード、リストビュー、階層タスク
- **議事録→タスク変換**: 議事録をアップロードし、AIでタスク提案を生成
- **売上管理**: タスク完了時の自動売上記録、月次ダッシュボード
- **見積書・請求書**: PDF生成、見積→請求変換、消費税10%対応
- **Slack連携**: 2アカウント対応、メッセージ保存・タスク紐付け

## 技術スタック

- Frontend: React + TypeScript (Vite)
- Backend: Express.js + TypeScript
- Database: Supabase (PostgreSQL)
- Auth: Supabase Auth

## セットアップ

### 1. Supabase

1. [Supabase](https://supabase.com)でプロジェクトを作成
2. `supabase/schema.sql`をSQL Editorで実行
3. Authentication設定でEmail/Password認証を有効化

### 2. 環境変数

```bash
cp .env.example .env
# .envにSupabaseのURLとキーを設定
```

### 3. インストール & 起動

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001

## ライセンス

MIT
