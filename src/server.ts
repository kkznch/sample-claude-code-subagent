import { TodoStore } from "./todo-store";
import type { Todo, CreateTodoRequest, UpdateTodoRequest } from "./types";
import { logger } from "./logger";
import { requestMiddleware, type RequestContext } from "./middleware";

// グローバルTodoStoreインスタンス
const todoStore = new TodoStore();

/**
 * 共通のCORSヘッダーを生成する
 */
const getCorsHeaders = (): Record<string, string> => ({
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
});

/**
 * URLパラメータからIDを安全に解析する
 * @param pathname - URLパス名（例: "/todos/123"）
 * @returns 解析されたID、または無効な場合はundefined
 */
const parseIdFromPath = (pathname: string): number | undefined => {
  const match = pathname.match(/^\/todos\/(\d+)$/);
  if (!match || !match[1]) return undefined;
  
  const id = parseInt(match[1], 10);
  return isNaN(id) ? undefined : id;
};

/**
 * GET /todos ハンドラー
 * TodoStoreからすべてのTodoを取得してJSONで返す
 */
const handleGetTodos = async (context?: RequestContext): Promise<Response> => {
  try {
    const todos: Todo[] = todoStore.getAll();
    return Response.json(todos, {
      status: 200,
      headers: getCorsHeaders(),
    });
  } catch (error) {
    await logger.error("Error in handleGetTodos", error instanceof Error ? error : new Error(String(error)), context);
    return Response.json(
      { error: "Internal server error" },
      {
        status: 500,
        headers: getCorsHeaders(),
      }
    );
  }
};

/**
 * POST /todos ハンドラー
 * 新しいTodoを作成してJSONで返す
 */
const handlePostTodos = async (req: Request, context?: RequestContext): Promise<Response> => {
  try {
    // リクエストボディをJSONとして解析
    const body = await req.json();
    
    // CreateTodoRequestの型チェック（簡易版）
    if (!body || typeof body !== 'object' || typeof (body as any).title !== 'string') {
      return Response.json(
        { error: "Invalid request body. 'title' field is required and must be a string." },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }

    const createRequest: CreateTodoRequest = { title: (body as { title: string }).title };
    const newTodo = todoStore.create(createRequest);
    
    return Response.json(newTodo, {
      status: 201,
      headers: getCorsHeaders(),
    });
  } catch (error) {
    // TodoStore.createからのバリデーションエラーをキャッチ
    if (error instanceof Error && error.message === "Title cannot be empty") {
      await logger.warn("Todo creation failed: Title cannot be empty", context, { body: await req.json().catch(() => ({})) });
      return Response.json(
        { error: "Title cannot be empty" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }
    
    await logger.error("Error in handlePostTodos", error instanceof Error ? error : new Error(String(error)), context);
    return Response.json(
      { error: "Internal server error" },
      {
        status: 500,
        headers: getCorsHeaders(),
      }
    );
  }
};

/**
 * PUT /todos/:id ハンドラー
 * 指定されたIDのTodoを更新してJSONで返す
 */
const handlePutTodo = async (req: Request, context?: RequestContext): Promise<Response> => {
  try {
    // URLからIDを解析
    const url = new URL(req.url);
    const id = parseIdFromPath(url.pathname);
    
    if (id === undefined) {
      return Response.json(
        { error: "Invalid todo ID" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }

    // リクエストボディをJSONとして解析
    const body = await req.json();
    
    // UpdateTodoRequestの型チェック（簡易版）
    if (!body || typeof body !== 'object') {
      return Response.json(
        { error: "Invalid request body" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }

    // オプションフィールドのバリデーション
    const updates: UpdateTodoRequest = {};
    const hasTitle = 'title' in body;
    const hasCompleted = 'completed' in body;
    
    // 少なくとも1つのフィールドが必要
    if (!hasTitle && !hasCompleted) {
      return Response.json(
        { error: "Invalid request body" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }
    
    if (hasTitle) {
      if (typeof body.title !== 'string') {
        return Response.json(
          { error: "'title' must be a string" },
          {
            status: 400,
            headers: getCorsHeaders(),
          }
        );
      }
      updates.title = body.title;
    }
    if (hasCompleted) {
      if (typeof body.completed !== 'boolean') {
        return Response.json(
          { error: "'completed' must be a boolean" },
          {
            status: 400,
            headers: getCorsHeaders(),
          }
        );
      }
      updates.completed = body.completed;
    }

    const updatedTodo = todoStore.update(id, updates);
    
    if (!updatedTodo) {
      return Response.json(
        { error: "Todo not found" },
        {
          status: 404,
          headers: getCorsHeaders(),
        }
      );
    }
    
    return Response.json(updatedTodo, {
      status: 200,
      headers: getCorsHeaders(),
    });
  } catch (error) {
    // TodoStore.updateからのバリデーションエラーをキャッチ
    if (error instanceof Error && error.message === "Title cannot be empty") {
      await logger.warn("Todo update failed: Title cannot be empty", context, { todoId: parseIdFromPath(new URL(req.url).pathname) });
      return Response.json(
        { error: "Title cannot be empty" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }
    
    await logger.error("Error in handlePutTodo", error instanceof Error ? error : new Error(String(error)), context);
    return Response.json(
      { error: "Internal server error" },
      {
        status: 500,
        headers: getCorsHeaders(),
      }
    );
  }
};

/**
 * DELETE /todos/:id ハンドラー
 * 指定されたIDのTodoを削除する
 */
const handleDeleteTodo = async (req: Request, context?: RequestContext): Promise<Response> => {
  try {
    // URLからIDを解析
    const url = new URL(req.url);
    const id = parseIdFromPath(url.pathname);
    
    if (id === undefined) {
      return Response.json(
        { error: "Invalid todo ID" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }

    const deleted = todoStore.delete(id);
    
    if (!deleted) {
      return Response.json(
        { error: "Todo not found" },
        {
          status: 404,
          headers: getCorsHeaders(),
        }
      );
    }
    
    // 204 No Content - 削除成功時は内容なしで返す
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(),
    });
  } catch (error) {
    await logger.error("Error in handleDeleteTodo", error instanceof Error ? error : new Error(String(error)), context);
    return Response.json(
      { error: "Internal server error" },
      {
        status: 500,
        headers: getCorsHeaders(),
      }
    );
  }
};

/**
 * GET /health ハンドラー
 * システムヘルスチェック情報を返す
 */
const handleHealthCheck = async (context?: RequestContext): Promise<Response> => {
  try {
    const memoryUsage = process.memoryUsage();
    const uptime = process.uptime();
    const todoCount = todoStore.getAll().length;
    
    const healthData = {
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptime: `${Math.floor(uptime)}s`,
      memory: {
        used: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
        total: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
        external: `${Math.round(memoryUsage.external / 1024 / 1024)}MB`,
      },
      todoCount,
      version: "1.0.0",
      bunVersion: Bun.version,
    };

    // ヘルスチェックログ（詳細ログが有効な場合のみ）
    if (process.env.HEALTH_CHECK_LOGGING === "true") {
      await logger.healthCheck("healthy", healthData);
    }

    return Response.json(healthData, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (error) {
    await logger.error("Health check failed", error instanceof Error ? error : new Error(String(error)), context);
    await logger.healthCheck("unhealthy", { error: error instanceof Error ? error.message : String(error) });
    
    return Response.json(
      {
        status: "unhealthy",
        timestamp: new Date().toISOString(),
        error: "Health check failed",
      },
      {
        status: 503,
        headers: {
          "Content-Type": "application/json",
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

// メインのリクエストハンドラー（ミドルウェア適用前）
const handleRequest = async (req: Request, context: RequestContext): Promise<Response> => {
  const url = new URL(req.url);
  const method = req.method;
  const pathname = url.pathname;

  // CORS preflight リクエスト処理（特定エンドポイント以外）
  if (method === "OPTIONS") {
    // /healthエンドポイントはOPTIONSをサポートしない
    if (pathname === "/health") {
      return Response.json(
        { error: `Method ${method} not allowed for /health` },
        {
          status: 405,
          headers: getCorsHeaders(),
        }
      );
    }
    return handleOptions();
  }

  // ヘルスチェックエンドポイント
  if (pathname === "/health") {
    if (method === "GET") {
      return await handleHealthCheck(context);
    } else {
      return Response.json(
        { error: `Method ${method} not allowed for /health` },
        {
          status: 405,
          headers: getCorsHeaders(),
        }
      );
    }
  }

  // /todos エンドポイント
  if (pathname === "/todos") {
    switch (method) {
      case "GET":
        return await handleGetTodos(context);
      case "POST":
        return await handlePostTodos(req, context);
      default:
        return Response.json(
          { error: `Method ${method} not allowed for /todos` },
          {
            status: 405,
            headers: getCorsHeaders(),
          }
        );
    }
  }

  // /todos/:id エンドポイント（パラメータ付き）
  // 先に /todos/xxx パターンかチェック
  if (pathname.startsWith('/todos/')) {
    const idPart = pathname.substring('/todos/'.length);
    
    // 不正なIDパターンを先にチェック（400エラー）
    if (!idPart || !/^\d+$/.test(idPart)) {
      return Response.json(
        { error: "Invalid todo ID" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }
    
    const id = parseInt(idPart, 10);
    if (isNaN(id) || id <= 0) {
      return Response.json(
        { error: "Invalid todo ID" },
        {
          status: 400,
          headers: getCorsHeaders(),
        }
      );
    }
    
    // 有効なIDなら各メソッドを処理
    switch (method) {
      case "PUT":
        return await handlePutTodo(req, context);
      case "DELETE":
        return await handleDeleteTodo(req, context);
      default:
        return Response.json(
          { error: `Method ${method} not allowed for /todos/:id` },
          {
            status: 405,
            headers: getCorsHeaders(),
          }
        );
    }
  }

  // 404 Not Found
  return Response.json(
    { error: `Not found: ${pathname}` },
    {
      status: 404,
      headers: getCorsHeaders(),
    }
  );
};

// Bun.serve()でHTTPサーバーを起動
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3200;
const server = Bun.serve({
  port: PORT,
  // fetch関数で全てのリクエストをミドルウェア経由でルーティング
  fetch: async (req) => {
    return await requestMiddleware.execute(req, handleRequest);
  },
});

// システム起動ログ
await logger.systemStart(server.port, {
  endpoints: [
    "GET /todos - 全てのTodoを取得",
    "POST /todos - 新しいTodoを作成",
    "PUT /todos/:id - Todoを更新",
    "DELETE /todos/:id - Todoを削除",
    "GET /health - ヘルスチェック",
  ],
  phase: "Phase 4 - 品質強化完了",
});

// 開発環境では追加でコンソール表示
if (process.env.NODE_ENV !== "production") {
  console.log(`📋 使用可能なエンドポイント:`);
  console.log(`  GET    http://localhost:${server.port}/todos      - 全てのTodoを取得`);
  console.log(`  POST   http://localhost:${server.port}/todos      - 新しいTodoを作成`);
  console.log(`  PUT    http://localhost:${server.port}/todos/:id  - Todoを更新`);
  console.log(`  DELETE http://localhost:${server.port}/todos/:id  - Todoを削除`);
  console.log(`  GET    http://localhost:${server.port}/health     - ヘルスチェック`);
  console.log(`✨ Phase 4 完了！品質強化とモニタリング機能が使用可能よ。`);
}

// テスト用にサーバーとTodoStoreをexport
export { server, todoStore };