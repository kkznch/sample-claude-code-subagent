TODOアプリ (バックエンド)
---

Bunの標準機能だけを使って、シンプルなTODOアプリのバックエンドを実装してください。
追加ライブラリやフレームワーク（Honoなど）は一切使わず、Bunの serve() 関数のみで構築してください。
さらに、そのAPIの動作を検証するためのテストも Bun標準の bun:test を使用して作成してください。

# ✅ 実装要件
- Bunの標準機能のみ（ライブラリ・フレームワークは禁止）
- serve() を用いて HTTP サーバーを構築
- メモリ上で TODO を管理（永続化不要）

# 📚 タスク構造
```
type Todo = {
  id: number;
  title: string;
  completed: boolean;
};
```

# 🔗 必須エンドポイント
- GET	/todos	全てのTODOを取得
- POST	/todos	新しいTODOを追加（bodyにtitle）
- PUT	/todos/:id	指定IDのTODOを更新（completed切替）
- DELETE	/todos/:id	指定IDのTODOを削除

# 🧪 テスト要件
- bun test コマンドで実行できる形式
- APIサーバーを起動し、各エンドポイントを fetch() 等で実際に叩く
- テスト項目：
  - タスクの追加
  - 取得
  - 完了切り替え
  - 削除

# 📂 ファイル構成（想定）
project-root/
├── src/server.ts         // APIサーバー本体
└── src/server.test.ts    // テストコード

- bun run dev でサーバー起動
- bun test でテスト実行
