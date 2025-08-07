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