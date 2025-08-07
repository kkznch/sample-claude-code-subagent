/**
 * リクエスト計測ミドルウェアのテスト
 */
import { test, expect, beforeEach, afterEach } from "bun:test";
import { requestMiddleware, type RequestContext } from "../src/middleware";

// テスト用のログ出力をキャプチャ
let logOutput: string[] = [];
let originalWrite: typeof Bun.write;

beforeEach(() => {
  logOutput = [];
  originalWrite = Bun.write;
  
  // @ts-ignore
  Bun.write = async (writer: any, data: string | Buffer | Uint8Array) => {
    if (typeof data === 'string') {
      logOutput.push(data.trim());
    }
    return data.length;
  };
});

afterEach(() => {
  Bun.write = originalWrite;
});

test("middleware: 正常なリクエストの処理", async () => {
  const mockHandler = async (req: Request, context: RequestContext): Promise<Response> => {
    expect(context.method).toBe("GET");
    expect(context.path).toBe("/todos");
    expect(context.requestId).toBeDefined();
    expect(context.startTime).toBeGreaterThan(0);
    
    return Response.json({ message: "success" }, { status: 200 });
  };
  
  const req = new Request("http://localhost:3200/todos", { method: "GET" });
  const response = await requestMiddleware.execute(req, mockHandler);
  
  expect(response.status).toBe(200);
  const body = await response.json();
  expect(body.message).toBe("success");
  
  // ログが出力されていることを確認
  expect(logOutput.length).toBeGreaterThan(0);
  
  // リクエスト完了ログを探す
  const completionLog = logOutput.find(log => {
    try {
      const parsed = JSON.parse(log);
      return parsed.message === "GET /todos completed";
    } catch {
      return false;
    }
  });
  
  expect(completionLog).toBeDefined();
  if (completionLog) {
    const logEntry = JSON.parse(completionLog);
    expect(logEntry.level).toBe("info");
    expect(logEntry.statusCode).toBe(200);
    expect(logEntry.responseTime).toBeGreaterThan(0);
  }
});

test("middleware: エラーハンドリング", async () => {
  const mockHandler = async (): Promise<Response> => {
    throw new Error("Test handler error");
  };
  
  const req = new Request("http://localhost:3200/todos", { method: "POST" });
  const response = await requestMiddleware.execute(req, mockHandler);
  
  expect(response.status).toBe(500);
  const body = await response.json();
  expect(body.error).toBe("Internal server error");
  expect(body.requestId).toBeDefined();
  
  // エラーログを確認
  const errorLog = logOutput.find(log => {
    try {
      const parsed = JSON.parse(log);
      return parsed.level === "error" && parsed.message.includes("Request failed");
    } catch {
      return false;
    }
  });
  
  expect(errorLog).toBeDefined();
  if (errorLog) {
    const logEntry = JSON.parse(errorLog);
    expect(logEntry.error).toBe("Test handler error");
    expect(logEntry.method).toBe("POST");
    expect(logEntry.path).toBe("/todos");
  }
});

test("middleware: 遅いリクエストの警告", async () => {
  const mockHandler = async (req: Request, context: RequestContext): Promise<Response> => {
    // レスポンス時間を人工的に長くする
    await new Promise(resolve => setTimeout(resolve, 50));
    
    // startTimeを古い時刻に設定して遅いリクエストをシミュレート
    context.startTime = performance.now() - 1200; // 1.2秒前
    
    return Response.json({ message: "slow response" }, { status: 200 });
  };
  
  const req = new Request("http://localhost:3200/slow-endpoint", { method: "GET" });
  const response = await requestMiddleware.execute(req, mockHandler);
  
  expect(response.status).toBe(200);
  
  // 遅いリクエストの警告ログを確認
  const slowWarning = logOutput.find(log => {
    try {
      const parsed = JSON.parse(log);
      return parsed.level === "warn" && parsed.message.includes("Slow request detected");
    } catch {
      return false;
    }
  });
  
  expect(slowWarning).toBeDefined();
  if (slowWarning) {
    const logEntry = JSON.parse(slowWarning);
    expect(logEntry.metadata.threshold).toBe(1000);
    expect(logEntry.metadata.responseTime).toBeGreaterThan(1000);
  }
});

test("middleware: ログスキップ機能", async () => {
  // /healthエンドポイントはログがスキップされる設定
  const mockHandler = async (): Promise<Response> => {
    return Response.json({ status: "healthy" }, { status: 200 });
  };
  
  const req = new Request("http://localhost:3200/health", { method: "GET" });
  await requestMiddleware.execute(req, mockHandler);
  
  // /health のリクエスト完了ログは出力されないはず
  const healthCompletionLog = logOutput.find(log => {
    try {
      const parsed = JSON.parse(log);
      return parsed.message === "GET /health completed";
    } catch {
      return false;
    }
  });
  
  expect(healthCompletionLog).toBeUndefined();
});

test("middleware: 設定の更新", () => {
  const originalConfig = requestMiddleware.getConfig();
  
  requestMiddleware.updateConfig({
    slowRequestThreshold: 2000,
    enableDetailedLogging: false,
  });
  
  const updatedConfig = requestMiddleware.getConfig();
  expect(updatedConfig.slowRequestThreshold).toBe(2000);
  expect(updatedConfig.enableDetailedLogging).toBe(false);
  expect(updatedConfig.skipLogging).toEqual(originalConfig.skipLogging); // 変更されていない項目は保持
  
  // 元の設定に戻す
  requestMiddleware.updateConfig({
    slowRequestThreshold: 1000,
    enableDetailedLogging: true,
  });
});

test("middleware: 本番環境でのエラーレスポンス", async () => {
  // 本番環境をシミュレート
  const originalEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  
  try {
    const mockHandler = async (): Promise<Response> => {
      throw new Error("Sensitive error information");
    };
    
    const req = new Request("http://localhost:3200/todos", { method: "GET" });
    const response = await requestMiddleware.execute(req, mockHandler);
    
    expect(response.status).toBe(500);
    const body = await response.json();
    
    // 本番環境では詳細なエラー情報は含まれない
    expect(body.error).toBe("Internal server error");
    expect(body.requestId).toBeDefined();
    expect(body.message).toBeUndefined(); // 詳細メッセージなし
    expect(body.stack).toBeUndefined(); // スタックトレースなし
    
  } finally {
    // 環境変数を元に戻す
    process.env.NODE_ENV = originalEnv;
  }
});

test("middleware: リクエストIDがレスポンスヘッダーに含まれる", async () => {
  const mockHandler = async (): Promise<Response> => {
    throw new Error("Test error for header check");
  };
  
  const req = new Request("http://localhost:3200/todos", { method: "GET" });
  const response = await requestMiddleware.execute(req, mockHandler);
  
  expect(response.headers.get("X-Request-ID")).toBeDefined();
  expect(response.headers.get("X-Request-ID")).toMatch(/^[0-9a-f-]{36}$/i);
});