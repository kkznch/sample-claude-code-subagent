import { TodoStore } from "./todo-store";
import type { Todo } from "./types";

// グローバルTodoStoreインスタンス
const todoStore = new TodoStore();

/**
 * GET /todos ハンドラー
 * TodoStoreからすべてのTodoを取得してJSONで返す
 */
const handleGetTodos = (): Response => {
  try {
    const todos: Todo[] = todoStore.getAll();
    return Response.json(todos, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*", // CORS対応
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  } catch (error) {
    console.error("Error in handleGetTodos:", error);
    return Response.json(
      { error: "Internal server error" },
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
};

/**
 * OPTIONS ハンドラー（CORS preflight対応）
 */
const handleOptions = (): Response => {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
};

// Bun.serve()でHTTPサーバーを起動
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3200;
const server = Bun.serve({
  port: PORT,
  routes: {
    "/todos": {
      GET: handleGetTodos,
      OPTIONS: handleOptions,
    },
  },
  // 404ハンドリング
  fetch(req) {
    return Response.json(
      { error: `Not found: ${new URL(req.url).pathname}` },
      {
        status: 404,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  },
});

console.log(`🚀 Todo API サーバーが http://localhost:${server.port} で起動したわよ！`);
console.log(`📋 使用可能なエンドポイント:`);
console.log(`  GET http://localhost:${server.port}/todos - 全てのTodoを取得`);
console.log(`💡 テスト用に初期データを追加するのもいいかもしれないわね...`);

// テスト用にサーバーとTodoStoreをexport
export { server, todoStore };