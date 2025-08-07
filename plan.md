# TODOアプリ バックエンド実装プラン

## 概要
BunのServe機能およびCLI機能のみを使用して、シンプルなTODOアプリのバックエンドAPIを実装する。外部ライブラリ・フレームワークは一切使用せず、Bunの標準機能のみで構築する。

## 各エージェントからの主要提案

### General-Purpose Agent の提案
- **ファイル構成の改善**: 責務分離による設計
- **エラーハンドリング統一**: 共通エラーレスポンス形式の採用
- **開発体験向上**: ホットリロード対応、ログ整備
- **テスト戦略拡張**: ユニットテストと統合テストの組み合わせ

### T-wada (テスト専門家) の提案
- **テスト層の拡充**: 単体テスト層の追加
- **テスト実行順序**: メモリ状態管理によるテスト独立性確保
- **異常系テストの重要性**: 404, 400, 405, 415エラーケース
- **テストファーストアプローチ**: TDD推奨

### Backend Expert の提案
- **アーキテクチャパターン**: Repository Pattern、Service Layer
- **Higher-Order Functions**: ミドルウェア代替実装
- **セキュリティ対策**: CORS、Input Sanitization、Content-Type検証
- **型安全設計**: TypeScriptを最大限活用

## 最終的なファイル構成

```
project-root/
├── src/
│   ├── server.ts              // メインサーバー（Bun.serve実装）
│   ├── router.ts              // ルーティング処理
│   ├── todo-service.ts        // TODOビジネスロジック（Repository Pattern）
│   ├── todo-repository.ts     // データアクセス層（メモリ管理）
│   ├── types.ts               // 共通型定義
│   ├── utils/
│   │   ├── validation.ts      // バリデーション関数
│   │   ├── error-handler.ts   // エラーハンドリング
│   │   └── response.ts        // レスポンス統一
│   └── __tests__/
│       ├── server.test.ts          // 統合テスト（APIエンドポイント）
│       ├── todo-service.test.ts    // サービス層ユニットテスト
│       ├── todo-repository.test.ts // リポジトリ層ユニットテスト
│       └── test-helpers.ts         // テストヘルパー関数
├── package.json
└── tsconfig.json
```

## 型定義

```typescript
// 基本Todo型
type Todo = {
  id: number;
  title: string;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
};

// API統一レスポンス型
type ApiResponse<T> = {
  success: true;
  data: T;
} | {
  success: false;
  error: string;
  code: number;
};

// バリデーション用型
type CreateTodoRequest = {
  title: string;
};

type UpdateTodoRequest = {
  completed?: boolean;
  title?: string;
};
```

## APIエンドポイント設計

| Method | Endpoint | Description | Request Body | Response |
|--------|----------|-------------|--------------|----------|
| GET | `/todos` | 全TODO取得 | - | `ApiResponse<Todo[]>` |
| POST | `/todos` | TODO作成 | `CreateTodoRequest` | `ApiResponse<Todo>` |
| PUT | `/todos/:id` | TODO更新 | `UpdateTodoRequest` | `ApiResponse<Todo>` |
| DELETE | `/todos/:id` | TODO削除 | - | `ApiResponse<{}>` |

## 実装アーキテクチャ

### 1. Repository Pattern
```typescript
interface TodoRepository {
  getAll(): Todo[];
  findById(id: number): Todo | null;
  create(title: string): Todo;
  update(id: number, updates: Partial<Todo>): Todo | null;
  delete(id: number): boolean;
}
```

### 2. Service Layer
```typescript
class TodoService {
  constructor(private repository: TodoRepository) {}
  
  // ビジネスロジック実装
  async createTodo(request: CreateTodoRequest): Promise<ApiResponse<Todo>>;
  async getTodos(): Promise<ApiResponse<Todo[]>>;
  async updateTodo(id: number, request: UpdateTodoRequest): Promise<ApiResponse<Todo>>;
  async deleteTodo(id: number): Promise<ApiResponse<{}>>;
}
```

### 3. ルーティング層
```typescript
// Higher-Order Functions でミドルウェア実装
const withCors = (handler: Function) => (req: Request) => { /* CORS処理 */ };
const withValidation = (schema: any, handler: Function) => (req: Request) => { /* バリデーション */ };
const withErrorHandling = (handler: Function) => (req: Request) => { /* エラーハンドリング */ };
```

## テスト戦略

### テスト分類
1. **ユニットテスト**: TodoService、TodoRepository の各機能
2. **統合テスト**: HTTP API エンドポイント
3. **エラーケーステスト**: 異常系処理の検証

### テストケース
#### 正常系
- TODO作成、取得、更新、削除の基本動作
- 空リストの処理
- 複数TODOの操作

#### 異常系
- 存在しないIDでのPUT/DELETE → 404
- 不正なJSONでのPOST → 400
- 必須フィールドなしのリクエスト → 400
- 無効なHTTPメソッド → 405
- 不正なContent-Type → 415

### テスト実行方針
- テスト毎にメモリ状態をリセット
- サーバーの適切な起動・終了管理
- テストヘルパー関数による共通処理抽象化

## セキュリティ対策

1. **CORS設定**: 適切なオリジン制限
2. **Input Sanitization**: XSS対策
3. **Content-Type検証**: POST/PUT時の検証
4. **Rate Limiting**: 簡易実装
5. **HTTPSの前提**: 本番環境での前提

## 開発・実行コマンド

```json
{
  "scripts": {
    "dev": "bun --watch src/server.ts",
    "test": "bun test",
    "test:watch": "bun test --watch",
    "build": "bun build src/server.ts --outdir ./dist",
    "start": "bun src/server.ts"
  }
}
```

## 実装順序

1. **型定義とインターfaces** (`types.ts`)
2. **Repository層実装** (`todo-repository.ts`)
3. **Service層実装** (`todo-service.ts`) 
4. **ユニットテスト作成** (`*.test.ts`)
5. **ルーティング・サーバー実装** (`router.ts`, `server.ts`)
6. **統合テスト作成** (`server.test.ts`)
7. **エラーハンドリング・バリデーション** (`utils/*`)
8. **全テスト実行・デバッグ**

## 将来の拡張可能性

- データベース対応（Repository実装を変更するだけ）
- 認証機能追加（Higher-Order Functions で対応）
- ファイルアップロード機能
- WebSocket通信対応（Bun標準機能）

このプランは、各エージェントの専門知識を統合し、保守性・テスト容易性・拡張性を考慮した設計となっています。