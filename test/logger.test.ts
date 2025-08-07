/**
 * 構造化ログシステムのテスト
 */
import { test, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { logger, type LogLevel, type RequestContext } from "../src/logger";

// テスト用のログ出力をキャプチャ
let logOutput: string[] = [];
let originalWrite: typeof Bun.write;

beforeEach(() => {
  // ログ出力をキャプチャするためのモック
  logOutput = [];
  originalWrite = Bun.write;
  
  // Bun.stdout.writeをモック
  // @ts-ignore
  Bun.write = async (writer: any, data: string | Buffer | Uint8Array) => {
    if (typeof data === 'string') {
      logOutput.push(data.trim());
    }
    return data.length;
  };
});

afterEach(() => {
  // モックを元に戻す
  Bun.write = originalWrite;
});

test("logger: generateRequestId - ユニークなIDを生成", () => {
  const id1 = logger.generateRequestId();
  const id2 = logger.generateRequestId();
  
  expect(id1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  expect(id1).not.toBe(id2);
});

test("logger: createRequestContext - 正しいコンテキストを作成", () => {
  const startTime = performance.now();
  const context = logger.createRequestContext("GET", "/todos");
  const endTime = performance.now();
  
  expect(context.method).toBe("GET");
  expect(context.path).toBe("/todos");
  expect(context.requestId).toMatch(/^[0-9a-f-]{36}$/i);
  expect(context.startTime).toBeGreaterThanOrEqual(startTime);
  expect(context.startTime).toBeLessThanOrEqual(endTime);
});

test("logger: info - INFOログを正しく出力", async () => {
  const context: RequestContext = {
    requestId: "test-123",
    method: "GET",
    path: "/todos",
    startTime: performance.now(),
  };
  
  await logger.info("Test info message", context, { extra: "data" });
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("info");
  expect(logEntry.message).toBe("Test info message");
  expect(logEntry.requestId).toBe("test-123");
  expect(logEntry.method).toBe("GET");
  expect(logEntry.path).toBe("/todos");
  expect(logEntry.metadata).toEqual({ extra: "data" });
  expect(logEntry.timestamp).toBeDefined();
});

test("logger: warn - WARNログを正しく出力", async () => {
  await logger.warn("Test warning", undefined, { issue: "minor" });
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("warn");
  expect(logEntry.message).toBe("Test warning");
  expect(logEntry.metadata).toEqual({ issue: "minor" });
});

test("logger: error - ERRORログを正しく出力", async () => {
  const testError = new Error("Test error message");
  testError.stack = "Error: Test error message\\n    at test";
  
  const context: RequestContext = {
    requestId: "error-123",
    method: "POST",
    path: "/todos",
    startTime: performance.now(),
  };
  
  await logger.error("Failed operation", testError, context);
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("error");
  expect(logEntry.message).toBe("Failed operation");
  expect(logEntry.error).toBe("Test error message");
  expect(logEntry.stack).toBe("Error: Test error message\\n    at test");
  expect(logEntry.requestId).toBe("error-123");
});

test("logger: requestComplete - リクエスト完了ログを出力", async () => {
  const context: RequestContext = {
    requestId: "req-123",
    method: "PUT",
    path: "/todos/1",
    startTime: performance.now() - 500, // 500ms前に開始
  };
  
  await logger.requestComplete(context, 200, { todoId: 1 });
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("info"); // 500ms < 1000ms なのでinfo
  expect(logEntry.message).toBe("PUT /todos/1 completed");
  expect(logEntry.statusCode).toBe(200);
  expect(logEntry.responseTime).toBeGreaterThan(400);
  expect(logEntry.responseTime).toBeLessThan(600);
  expect(logEntry.metadata).toEqual({ todoId: 1 });
});

test("logger: requestComplete - 遅いリクエストは警告レベル", async () => {
  const context: RequestContext = {
    requestId: "slow-req",
    method: "GET",
    path: "/todos",
    startTime: performance.now() - 1500, // 1.5秒前に開始
  };
  
  await logger.requestComplete(context, 200);
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("warn"); // 1500ms > 1000ms なのでwarn
  expect(logEntry.responseTime).toBeGreaterThan(1400);
});

test("logger: systemStart - システム起動ログを出力", async () => {
  await logger.systemStart(3200, { version: "1.0.0" });
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("info");
  expect(logEntry.message).toBe("🚀 Todo API サーバーが http://localhost:3200 で起動したわよ！");
  expect(logEntry.metadata.port).toBe(3200);
  expect(logEntry.metadata.version).toBe("1.0.0");
  expect(logEntry.metadata.bunVersion).toBeDefined();
});

test("logger: healthCheck - ヘルシー状態のログ", async () => {
  await logger.healthCheck("healthy", { uptime: 3600 });
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("info");
  expect(logEntry.message).toBe("Health check: healthy");
  expect(logEntry.metadata.status).toBe("healthy");
  expect(logEntry.metadata.uptime).toBe(3600);
  expect(logEntry.metadata.memoryUsage).toBeDefined();
});

test("logger: healthCheck - 異常状態のログ", async () => {
  await logger.healthCheck("unhealthy", { reason: "database connection failed" });
  
  expect(logOutput).toHaveLength(1);
  const logEntry = JSON.parse(logOutput[0]);
  
  expect(logEntry.level).toBe("error");
  expect(logEntry.message).toBe("Health check: unhealthy");
  expect(logEntry.metadata.status).toBe("unhealthy");
  expect(logEntry.metadata.reason).toBe("database connection failed");
});