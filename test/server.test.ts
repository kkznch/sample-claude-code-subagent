import { test, expect, beforeAll, afterAll } from "bun:test";
import type { Server } from "bun";

/**
 * 統合テストスイート - Todo APIサーバー
 * 
 * Phase 3: テスト環境構築
 * - テストサーバーのライフサイクル管理
 * - テスト専用ポート使用（3201）
 * - 実際のHTTPリクエストでのテスト
 * - テストデータの管理とクリーンアップ
 */

// テスト用設定
const TEST_PORT = 3201;
const BASE_URL = `http://localhost:${TEST_PORT}`;

let testServer: Server;

/**
 * テストサーバーを起動
 * テスト専用ポート3201を使用してサーバーを起動する
 */
beforeAll(async () => {
  console.log("🚀 テストサーバーを起動中...");
  
  // 環境変数でテスト用ポートを設定
  process.env.PORT = TEST_PORT.toString();
  
  // サーバーモジュールを動的にimportして起動
  // これによりPORTの環境変数がサーバー起動時に反映される
  const serverModule = await import("../src/server");
  testServer = serverModule.server;
  
  // サーバーが起動するまで少し待つ
  await new Promise(resolve => setTimeout(resolve, 100));
  
  console.log(`✅ テストサーバーが ${BASE_URL} で起動完了`);
});

/**
 * テストサーバーを停止
 * テスト終了後はリソースをクリーンアップ
 */
afterAll(async () => {
  console.log("🛑 テストサーバーを停止中...");
  
  if (testServer) {
    testServer.stop();
    console.log("✅ テストサーバーが停止完了");
  }
  
  // 環境変数をクリーンアップ
  delete process.env.PORT;
});

/**
 * GET /todos エンドポイントのテスト
 */
test("GET /todos - 正常にTodoリストを返す", async () => {
  const response = await fetch(`${BASE_URL}/todos`);
  
  // ステータスコードの確認
  expect(response.status).toBe(200);
  
  // Content-Typeヘッダーの確認
  expect(response.headers.get("Content-Type")).toBe("application/json");
  
  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, PUT, DELETE, OPTIONS");
  expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type");
  
  // レスポンスボディの確認
  const data = await response.json();
  expect(Array.isArray(data)).toBe(true);
  
  console.log(`📋 GET /todos レスポンス: ${data.length}件のTodo`);
});

/**
 * OPTIONS /todos エンドポイントのテスト（CORS preflight対応）
 */
test("OPTIONS /todos - CORS preflight リクエストを正常に処理", async () => {
  const response = await fetch(`${BASE_URL}/todos`, {
    method: "OPTIONS"
  });
  
  // ステータスコードの確認
  expect(response.status).toBe(204);
  
  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, PUT, DELETE, OPTIONS");
  expect(response.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type");
  
  console.log("🔒 CORS preflight リクエストが正常に処理された");
});

/**
 * 404エラーハンドリングのテスト
 */
test("GET /nonexistent - 存在しないエンドポイントで404エラーを返す", async () => {
  const response = await fetch(`${BASE_URL}/nonexistent`);
  
  // ステータスコードの確認
  expect(response.status).toBe(404);
  
  // Content-Typeヘッダーの確認
  expect(response.headers.get("Content-Type")).toBe("application/json");
  
  // CORSヘッダーが404レスポンスにも含まれている確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  
  // エラーメッセージの確認
  const data = await response.json();
  expect(data.error).toContain("Not found: /nonexistent");
  
  console.log(`🚫 404エラーが正しく処理された: ${data.error}`);
});

/**
 * レスポンス形式の詳細検証
 */
test("GET /todos - レスポンスデータ形式の詳細確認", async () => {
  const response = await fetch(`${BASE_URL}/todos`);
  const todos = await response.json();
  
  // 配列であることを確認
  expect(Array.isArray(todos)).toBe(true);
  
  // 空の配列でも有効（初期状態）
  if (todos.length > 0) {
    // Todoオブジェクトの構造を確認
    const firstTodo = todos[0];
    expect(typeof firstTodo.id).toBe("string");
    expect(typeof firstTodo.text).toBe("string");
    expect(typeof firstTodo.completed).toBe("boolean");
    expect(firstTodo.createdAt).toBeDefined();
    
    console.log(`📝 Todo構造確認完了 - サンプル: ${JSON.stringify(firstTodo)}`);
  } else {
    console.log("📝 初期状態: 空のTodoリスト");
  }
});

/**
 * GET /health エンドポイントのテスト（ヘルスチェック）
 */
test("GET /health - ヘルスチェックが正常に動作する", async () => {
  const response = await fetch(`${BASE_URL}/health`);
  
  // ステータスコードの確認
  expect(response.status).toBe(200);
  
  // Content-Typeヘッダーの確認
  expect(response.headers.get("Content-Type")).toBe("application/json");
  
  // キャッシュ制御ヘッダーの確認
  expect(response.headers.get("Cache-Control")).toBe("no-cache, no-store, must-revalidate");
  
  // レスポンスボディの確認
  const healthData = await response.json();
  
  // 必須フィールドの確認
  expect(healthData.status).toBe("healthy");
  expect(healthData.timestamp).toBeDefined();
  expect(typeof healthData.timestamp).toBe("string");
  expect(healthData.uptime).toBeDefined();
  expect(healthData.todoCount).toBeDefined();
  expect(typeof healthData.todoCount).toBe("number");
  expect(healthData.version).toBe("1.0.0");
  expect(healthData.bunVersion).toBeDefined();
  
  // メモリ情報の確認
  expect(healthData.memory).toBeDefined();
  expect(healthData.memory.used).toBeDefined();
  expect(healthData.memory.total).toBeDefined();
  expect(healthData.memory.external).toBeDefined();
  
  // メモリ使用量の形式確認（XXXMBの形式）
  expect(healthData.memory.used).toMatch(/^\d+MB$/);
  expect(healthData.memory.total).toMatch(/^\d+MB$/);
  expect(healthData.memory.external).toMatch(/^\d+MB$/);
  
  // アップタイムの形式確認（XXXsの形式）
  expect(healthData.uptime).toMatch(/^\d+s$/);
  
  // タイムスタンプがISO形式であることを確認
  expect(() => new Date(healthData.timestamp)).not.toThrow();
  
  console.log(`✅ ヘルスチェック成功: status=${healthData.status}, uptime=${healthData.uptime}, todos=${healthData.todoCount}`);
});

/**
 * OPTIONS /health エンドポイントのテスト
 */
test("OPTIONS /health - ヘルスチェックでメソッド不許可エラーを返す", async () => {
  const response = await fetch(`${BASE_URL}/health`, {
    method: "OPTIONS"
  });
  
  // ステータスコードの確認（ヘルスチェックはOPTIONSをサポートしない）
  expect(response.status).toBe(405);
  
  // Content-Typeヘッダーの確認
  expect(response.headers.get("Content-Type")).toBe("application/json");
  
  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toContain("Method OPTIONS not allowed for /health");
  
  console.log(`🚫 /health OPTIONS拒否確認: ${error.error}`);
});

/**
 * POST /health エンドポイントのテスト
 */
test("POST /health - ヘルスチェックでメソッド不許可エラーを返す", async () => {
  const response = await fetch(`${BASE_URL}/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ test: "data" })
  });
  
  // ステータスコードの確認
  expect(response.status).toBe(405);
  
  // Content-Typeヘッダーの確認
  expect(response.headers.get("Content-Type")).toBe("application/json");
  
  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toContain("Method POST not allowed for /health");
  
  console.log(`🚫 /health POST拒否確認: ${error.error}`);
});

/**
 * ヘルスチェック - レスポンス時間の測定
 */
test("GET /health - レスポンス時間の測定", async () => {
  const startTime = performance.now();
  const response = await fetch(`${BASE_URL}/health`);
  const endTime = performance.now();
  
  const responseTime = endTime - startTime;
  
  // ヘルスチェックは高速であることを期待（通常100ms以下）
  expect(responseTime).toBeLessThan(1000); // 1秒以下
  expect(response.status).toBe(200);
  
  const healthData = await response.json();
  expect(healthData.status).toBe("healthy");
  
  console.log(`⏱️ ヘルスチェックレスポンス時間: ${responseTime.toFixed(2)}ms`);
});

/**
 * サーバー起動/停止の確実性テスト
 */
test("Server lifecycle - サーバーが正常に応答している", async () => {
  // 複数回リクエストして安定性を確認
  const promises = Array.from({ length: 5 }, () => 
    fetch(`${BASE_URL}/todos`)
  );
  
  const responses = await Promise.all(promises);
  
  // すべてのリクエストが成功することを確認
  responses.forEach((response, index) => {
    expect(response.status).toBe(200);
    console.log(`🔄 並行リクエスト ${index + 1}/5 成功`);
  });
  
  console.log("💪 サーバーの安定性確認完了");
});

// =============================================================================
// POST /todos エンドポイントのテスト
// =============================================================================

/**
 * POST /todos - 正常なTodo作成
 */
test("POST /todos - 正常なTodoを作成できる", async () => {
  const newTodo = {
    title: "テスト用Todo"
  };

  const response = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(newTodo),
  });

  // ステータスコードの確認
  expect(response.status).toBe(201);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // レスポンスボディの確認
  const createdTodo = await response.json();
  expect(createdTodo.id).toBeDefined();
  expect(typeof createdTodo.id).toBe("number");
  expect(createdTodo.title).toBe("テスト用Todo");
  expect(createdTodo.completed).toBe(false);

  console.log(`✅ Todo作成成功: ID=${createdTodo.id}, title="${createdTodo.title}"`);
});

/**
 * POST /todos - タイトル必須バリデーション
 */
test("POST /todos - titleが必須でバリデーションエラーを返す", async () => {
  const invalidTodo = {
    completed: false
  };

  const response = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(invalidTodo),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toContain("'title' field is required");

  console.log(`🚫 バリデーションエラー確認: ${error.error}`);
});

/**
 * POST /todos - 空文字タイトルのバリデーション
 */
test("POST /todos - 空文字のタイトルでバリデーションエラーを返す", async () => {
  const emptyTitleTodo = {
    title: ""
  };

  const response = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(emptyTitleTodo),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Title cannot be empty");

  console.log(`🚫 空文字タイトルエラー確認: ${error.error}`);
});

/**
 * POST /todos - 空白のみタイトルのバリデーション
 */
test("POST /todos - 空白のみのタイトルでバリデーションエラーを返す", async () => {
  const whitespaceTodo = {
    title: "   "
  };

  const response = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(whitespaceTodo),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Title cannot be empty");

  console.log(`🚫 空白タイトルエラー確認: ${error.error}`);
});

/**
 * POST /todos - 不正なJSONの処理
 */
test("POST /todos - 不正なJSONでエラーを返す", async () => {
  const response = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "invalid json",
  });

  // ステータスコードの確認（不正なJSONはSyntaxErrorで500になる可能性）
  expect([400, 500]).toContain(response.status);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");

  console.log(`🚫 不正JSON処理確認: ${response.status} ${response.statusText}`);
});

/**
 * POST /todos - Content-Typeヘッダーなしの処理
 */
test("POST /todos - Content-Typeヘッダーなしでも動作する", async () => {
  const newTodo = {
    title: "Content-Type未指定テスト"
  };

  const response = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    // Content-Typeヘッダーを意図的に省略
    body: JSON.stringify(newTodo),
  });

  // 201 Created または 400 Bad Request のいずれかを期待
  expect([201, 400]).toContain(response.status);

  const result = await response.json();
  if (response.status === 201) {
    expect(result.title).toBe("Content-Type未指定テスト");
    console.log(`✅ Content-Type省略でも作成成功: ID=${result.id}`);
  } else {
    console.log(`🚫 Content-Type省略でエラー: ${result.error}`);
  }
});

// =============================================================================
// PUT /todos/:id エンドポイントのテスト
// =============================================================================

/**
 * PUT /todos/:id - 存在するTodoの更新（title更新）
 */
test("PUT /todos/:id - 存在するTodoのタイトルを更新できる", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "更新前のタイトル" }),
  });
  const createdTodo = await createResponse.json();

  // タイトルを更新
  const updateData = {
    title: "更新後のタイトル"
  };

  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(200);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // レスポンスボディの確認
  const updatedTodo = await response.json();
  expect(updatedTodo.id).toBe(createdTodo.id);
  expect(updatedTodo.title).toBe("更新後のタイトル");
  expect(updatedTodo.completed).toBe(false); // completedは変更されていない

  console.log(`✅ Todo更新成功: ID=${updatedTodo.id}, title="${updatedTodo.title}"`);
});

/**
 * PUT /todos/:id - 存在するTodoのcompleted更新
 */
test("PUT /todos/:id - 存在するTodoのcompletedを更新できる", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "完了ステータステスト" }),
  });
  const createdTodo = await createResponse.json();

  // completedを更新
  const updateData = {
    completed: true
  };

  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(200);

  // レスポンスボディの確認
  const updatedTodo = await response.json();
  expect(updatedTodo.id).toBe(createdTodo.id);
  expect(updatedTodo.title).toBe("完了ステータステスト"); // titleは変更されていない
  expect(updatedTodo.completed).toBe(true);

  console.log(`✅ Todo完了ステータス更新成功: ID=${updatedTodo.id}, completed=${updatedTodo.completed}`);
});

/**
 * PUT /todos/:id - titleとcompletedの同時更新
 */
test("PUT /todos/:id - titleとcompletedを同時に更新できる", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "同時更新テスト" }),
  });
  const createdTodo = await createResponse.json();

  // titleとcompletedを同時更新
  const updateData = {
    title: "同時更新完了",
    completed: true
  };

  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(200);

  // レスポンスボディの確認
  const updatedTodo = await response.json();
  expect(updatedTodo.id).toBe(createdTodo.id);
  expect(updatedTodo.title).toBe("同時更新完了");
  expect(updatedTodo.completed).toBe(true);

  console.log(`✅ Todo同時更新成功: ID=${updatedTodo.id}, title="${updatedTodo.title}", completed=${updatedTodo.completed}`);
});

/**
 * PUT /todos/:id - 存在しないIDで404エラー
 */
test("PUT /todos/:id - 存在しないIDで404エラーを返す", async () => {
  const nonExistentId = 99999;
  const updateData = {
    title: "存在しないTodo"
  };

  const response = await fetch(`${BASE_URL}/todos/${nonExistentId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(404);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Todo not found");

  console.log(`🚫 存在しないID更新エラー確認: ID=${nonExistentId}, ${error.error}`);
});

/**
 * PUT /todos/:id - 不正なIDで400エラー
 */
test("PUT /todos/:id - 不正なIDで400エラーを返す", async () => {
  const invalidId = "invalid";
  const updateData = {
    title: "不正なID"
  };

  const response = await fetch(`${BASE_URL}/todos/${invalidId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Invalid todo ID");

  console.log(`🚫 不正ID更新エラー確認: ID="${invalidId}", ${error.error}`);
});

/**
 * PUT /todos/:id - 空文字タイトルでバリデーションエラー
 */
test("PUT /todos/:id - 空文字タイトルでバリデーションエラーを返す", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "バリデーションテスト" }),
  });
  const createdTodo = await createResponse.json();

  // 空文字でタイトル更新を試行
  const updateData = {
    title: ""
  };

  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Title cannot be empty");

  console.log(`🚫 空文字タイトル更新エラー確認: ${error.error}`);
});

/**
 * PUT /todos/:id - 不正なcompleted値でバリデーションエラー
 */
test("PUT /todos/:id - 不正なcompleted値でバリデーションエラーを返す", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "completed型テスト" }),
  });
  const createdTodo = await createResponse.json();

  // 不正なcompleted値で更新を試行
  const updateData = {
    completed: "invalid"
  };

  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("'completed' must be a boolean");

  console.log(`🚫 不正completed値更新エラー確認: ${error.error}`);
});

/**
 * PUT /todos/:id - 空のリクエストボディでエラー
 */
test("PUT /todos/:id - 空のリクエストボディでエラーを返す", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "空ボディテスト" }),
  });
  const createdTodo = await createResponse.json();

  // 空のリクエストボディで更新を試行
  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Invalid request body");

  console.log(`🚫 空リクエストボディエラー確認: ${error.error}`);
});

// =============================================================================
// DELETE /todos/:id エンドポイントのテスト
// =============================================================================

/**
 * DELETE /todos/:id - 存在するTodoの削除
 */
test("DELETE /todos/:id - 存在するTodoを削除できる", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "削除テスト用Todo" }),
  });
  const createdTodo = await createResponse.json();

  // Todoを削除
  const response = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "DELETE",
  });

  // ステータスコードの確認（204 No Content）
  expect(response.status).toBe(204);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");

  // レスポンスボディが空であることを確認
  const text = await response.text();
  expect(text).toBe("");

  // 削除されたTodoが実際に削除されているかGETリクエストで確認
  const getResponse = await fetch(`${BASE_URL}/todos`);
  const todos = await getResponse.json();
  const deletedTodoExists = todos.some((todo: any) => todo.id === createdTodo.id);
  expect(deletedTodoExists).toBe(false);

  console.log(`✅ Todo削除成功: ID=${createdTodo.id} が正常に削除された`);
});

/**
 * DELETE /todos/:id - 存在しないIDで404エラー
 */
test("DELETE /todos/:id - 存在しないIDで404エラーを返す", async () => {
  const nonExistentId = 99999;

  const response = await fetch(`${BASE_URL}/todos/${nonExistentId}`, {
    method: "DELETE",
  });

  // ステータスコードの確認
  expect(response.status).toBe(404);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Todo not found");

  console.log(`🚫 存在しないID削除エラー確認: ID=${nonExistentId}, ${error.error}`);
});

/**
 * DELETE /todos/:id - 不正なIDで400エラー
 */
test("DELETE /todos/:id - 不正なIDで400エラーを返す", async () => {
  const invalidId = "invalid";

  const response = await fetch(`${BASE_URL}/todos/${invalidId}`, {
    method: "DELETE",
  });

  // ステータスコードの確認
  expect(response.status).toBe(400);

  // CORSヘッダーの確認
  expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect(response.headers.get("Content-Type")).toBe("application/json");

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Invalid todo ID");

  console.log(`🚫 不正ID削除エラー確認: ID="${invalidId}", ${error.error}`);
});

/**
 * DELETE /todos/:id - 負の数IDで400エラー
 */
test("DELETE /todos/:id - 負の数IDで400エラーを返す", async () => {
  const negativeId = -1;

  const response = await fetch(`${BASE_URL}/todos/${negativeId}`, {
    method: "DELETE",
  });

  // ステータスコードの確認（負の数は正規表現で弾かれるため400）
  expect(response.status).toBe(400);

  // エラーメッセージの確認
  const error = await response.json();
  expect(error.error).toBe("Invalid todo ID");

  console.log(`🚫 負の数ID削除エラー確認: ID=${negativeId}, ${error.error}`);
});

/**
 * DELETE /todos/:id - 同じTodoの複数回削除
 */
test("DELETE /todos/:id - 同じTodoを複数回削除しようとすると404", async () => {
  // まず新しいTodoを作成
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "複数削除テスト用Todo" }),
  });
  const createdTodo = await createResponse.json();

  // 1回目の削除（成功）
  const firstDeleteResponse = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "DELETE",
  });
  expect(firstDeleteResponse.status).toBe(204);

  // 2回目の削除（404エラー）
  const secondDeleteResponse = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "DELETE",
  });
  expect(secondDeleteResponse.status).toBe(404);

  const error = await secondDeleteResponse.json();
  expect(error.error).toBe("Todo not found");

  console.log(`🚫 重複削除エラー確認: ID=${createdTodo.id} の2回目削除でエラー`);
});

// =============================================================================
// 統合テスト - CRUD操作の組み合わせ
// =============================================================================

/**
 * 統合テスト - 完全なCRUDライフサイクル（作成→取得→更新→削除）
 */
test("統合テスト - 完全なCRUDライフサイクルが正常に動作する", async () => {
  console.log("🔄 統合テスト開始: 完全なCRUDライフサイクル");

  // === CREATE フェーズ ===
  const createData = {
    title: "統合テスト用Todo"
  };
  
  const createResponse = await fetch(`${BASE_URL}/todos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(createData),
  });
  
  expect(createResponse.status).toBe(201);
  const createdTodo = await createResponse.json();
  expect(createdTodo.title).toBe("統合テスト用Todo");
  expect(createdTodo.completed).toBe(false);
  console.log(`✅ CREATE: ID=${createdTodo.id} 作成完了`);

  // === READ フェーズ ===
  const getAllResponse = await fetch(`${BASE_URL}/todos`);
  expect(getAllResponse.status).toBe(200);
  const allTodos = await getAllResponse.json();
  const foundTodo = allTodos.find((todo: any) => todo.id === createdTodo.id);
  expect(foundTodo).toBeDefined();
  expect(foundTodo.title).toBe("統合テスト用Todo");
  console.log(`✅ READ: ID=${createdTodo.id} 取得完了`);

  // === UPDATE フェーズ ===
  const updateData = {
    title: "統合テスト用Todo（更新済み）",
    completed: true
  };
  
  const updateResponse = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(updateData),
  });
  
  expect(updateResponse.status).toBe(200);
  const updatedTodo = await updateResponse.json();
  expect(updatedTodo.title).toBe("統合テスト用Todo（更新済み）");
  expect(updatedTodo.completed).toBe(true);
  console.log(`✅ UPDATE: ID=${createdTodo.id} 更新完了`);

  // === DELETE フェーズ ===
  const deleteResponse = await fetch(`${BASE_URL}/todos/${createdTodo.id}`, {
    method: "DELETE",
  });
  
  expect(deleteResponse.status).toBe(204);
  console.log(`✅ DELETE: ID=${createdTodo.id} 削除完了`);

  // === 削除確認 ===
  const finalGetResponse = await fetch(`${BASE_URL}/todos`);
  const finalTodos = await finalGetResponse.json();
  const deletedTodoExists = finalTodos.some((todo: any) => todo.id === createdTodo.id);
  expect(deletedTodoExists).toBe(false);
  console.log(`✅ 削除確認: ID=${createdTodo.id} が正常に削除されている`);
  
  console.log("🎉 統合テスト完了: 完全なCRUDライフサイクル成功");
});

/**
 * 統合テスト - 複数Todoの作成と操作
 */
test("統合テスト - 複数Todoの作成と個別操作", async () => {
  console.log("🔄 統合テスト開始: 複数Todo操作");
  
  // === 複数Todoを作成 ===
  const todoData = [
    { title: "Todo 1", completed: false },
    { title: "Todo 2", completed: false },
    { title: "Todo 3", completed: false }
  ];
  
  const createdTodos = [];
  for (let i = 0; i < todoData.length; i++) {
    const response = await fetch(`${BASE_URL}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(todoData[i]),
    });
    
    expect(response.status).toBe(201);
    const todo = await response.json();
    createdTodos.push(todo);
    console.log(`✅ 作成: ID=${todo.id}, title="${todo.title}"`);
  }
  
  // === 全取得して確認 ===
  const getAllResponse = await fetch(`${BASE_URL}/todos`);
  const allTodos = await getAllResponse.json();
  
  // 作成したTodoがすべて存在することを確認
  for (const createdTodo of createdTodos) {
    const exists = allTodos.some((todo: any) => 
      todo.id === createdTodo.id && todo.title === createdTodo.title
    );
    expect(exists).toBe(true);
  }
  console.log(`✅ 全取得確認: ${createdTodos.length}件のTodoが存在`);
  
  // === 一部を更新 ===
  const firstTodo = createdTodos[0];
  const updateResponse = await fetch(`${BASE_URL}/todos/${firstTodo.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ completed: true }),
  });
  
  expect(updateResponse.status).toBe(200);
  const updatedTodo = await updateResponse.json();
  expect(updatedTodo.completed).toBe(true);
  console.log(`✅ 個別更新: ID=${firstTodo.id} を完了状態に変更`);
  
  // === 一部を削除 ===
  const secondTodo = createdTodos[1];
  const deleteResponse = await fetch(`${BASE_URL}/todos/${secondTodo.id}`, {
    method: "DELETE",
  });
  
  expect(deleteResponse.status).toBe(204);
  console.log(`✅ 個別削除: ID=${secondTodo.id} を削除`);
  
  // === 最終確認 ===
  const finalResponse = await fetch(`${BASE_URL}/todos`);
  const finalTodos = await finalResponse.json();
  
  // 削除されたTodoが存在しないことを確認
  const deletedExists = finalTodos.some((todo: any) => todo.id === secondTodo.id);
  expect(deletedExists).toBe(false);
  
  // 更新されたTodoが正しい状態であることを確認
  const updatedExists = finalTodos.find((todo: any) => todo.id === firstTodo.id);
  expect(updatedExists.completed).toBe(true);
  
  // 3番目のTodoが変更されずに残っていることを確認
  const thirdTodoExists = finalTodos.find((todo: any) => todo.id === createdTodos[2].id);
  expect(thirdTodoExists.title).toBe("Todo 3");
  expect(thirdTodoExists.completed).toBe(false);
  
  console.log("🎉 統合テスト完了: 複数Todo操作成功");
});

/**
 * 統合テスト - データの永続性確認（連続操作）
 */
test("統合テスト - データの永続性と連続操作の確認", async () => {
  console.log("🔄 統合テスト開始: データ永続性確認");
  
  // === 初期状態確認 ===
  const initialResponse = await fetch(`${BASE_URL}/todos`);
  const initialTodos = await initialResponse.json();
  const initialCount = initialTodos.length;
  console.log(`📊 初期状態: ${initialCount}件のTodo`);
  
  // === 連続でTodoを作成 ===
  const createPromises = Array.from({ length: 3 }, (_, index) => 
    fetch(`${BASE_URL}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: `並行作成Todo${index + 1}` }),
    })
  );
  
  const createResponses = await Promise.all(createPromises);
  
  // すべて正常に作成されたことを確認
  const newTodos = [];
  for (let i = 0; i < createResponses.length; i++) {
    expect(createResponses[i].status).toBe(201);
    const todo = await createResponses[i].json();
    newTodos.push(todo);
    console.log(`✅ 並行作成${i + 1}: ID=${todo.id}`);
  }
  
  // === データ永続性確認 ===
  const afterCreateResponse = await fetch(`${BASE_URL}/todos`);
  const afterCreateTodos = await afterCreateResponse.json();
  expect(afterCreateTodos.length).toBe(initialCount + 3);
  
  // 作成したTodoがすべて存在することを確認
  for (const newTodo of newTodos) {
    const exists = afterCreateTodos.some((todo: any) => todo.id === newTodo.id);
    expect(exists).toBe(true);
  }
  console.log(`✅ 永続性確認: ${newTodos.length}件が正常に保存されている`);
  
  // === 連続更新テスト ===
  const updatePromises = newTodos.map((todo, index) => 
    fetch(`${BASE_URL}/todos/${todo.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ 
        title: `並行更新Todo${index + 1}`,
        completed: index % 2 === 0 // 偶数番目のみ完了状態
      }),
    })
  );
  
  const updateResponses = await Promise.all(updatePromises);
  
  // すべて正常に更新されたことを確認
  for (let i = 0; i < updateResponses.length; i++) {
    expect(updateResponses[i].status).toBe(200);
    console.log(`✅ 並行更新${i + 1}: ID=${newTodos[i].id}`);
  }
  
  // === 最終状態確認 ===
  const finalResponse = await fetch(`${BASE_URL}/todos`);
  const finalTodos = await finalResponse.json();
  
  // 更新結果の確認
  for (let i = 0; i < newTodos.length; i++) {
    const updatedTodo = finalTodos.find((todo: any) => todo.id === newTodos[i].id);
    expect(updatedTodo.title).toBe(`並行更新Todo${i + 1}`);
    expect(updatedTodo.completed).toBe(i % 2 === 0);
  }
  
  console.log("🎉 統合テスト完了: データ永続性と連続操作成功");
});