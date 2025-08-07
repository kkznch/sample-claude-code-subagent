/**
 * 構造化ログシステム
 * 
 * Bun.write()を活用してJSONフォーマットでログを出力
 * リクエストIDによる追跡、ログレベル分け、パフォーマンス監視をサポート
 */
import { randomUUID } from "crypto";

// ログレベル定義
export type LogLevel = "info" | "warn" | "error";

// ログエントリの基本構造
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  requestId?: string;
  method?: string;
  path?: string;
  statusCode?: number;
  responseTime?: number;
  error?: string;
  stack?: string;
  metadata?: Record<string, any>;
}

// パフォーマンス計測用のコンテキスト
export interface RequestContext {
  requestId: string;
  method: string;
  path: string;
  startTime: number;
}

class Logger {
  private isDevelopment = process.env.NODE_ENV !== "production";

  /**
   * リクエストIDを生成
   */
  generateRequestId(): string {
    return randomUUID();
  }

  /**
   * リクエストコンテキストを作成
   */
  createRequestContext(method: string, path: string): RequestContext {
    return {
      requestId: this.generateRequestId(),
      method,
      path,
      startTime: performance.now(),
    };
  }

  /**
   * 構造化ログを出力
   */
  private async log(entry: LogEntry): Promise<void> {
    const logLine = JSON.stringify({
      ...entry,
      timestamp: new Date().toISOString(),
    });

    // 開発環境では読みやすく、本番環境では効率的に
    if (this.isDevelopment) {
      // 開発環境：コンソールにも出力（色付き）
      const colors = {
        info: "\x1b[36m",    // シアン
        warn: "\x1b[33m",    // 黄色
        error: "\x1b[31m",   // 赤
        reset: "\x1b[0m"     // リセット
      };
      
      const color = colors[entry.level];
      console.log(`${color}[${entry.level.toUpperCase()}]${colors.reset} ${entry.message}`);
      
      // 詳細情報がある場合は追加表示
      if (entry.requestId) {
        console.log(`  Request ID: ${entry.requestId}`);
      }
      if (entry.responseTime) {
        console.log(`  Response Time: ${entry.responseTime.toFixed(2)}ms`);
      }
      if (entry.error && entry.stack) {
        console.log(`  Error: ${entry.error}`);
        console.log(`  Stack: ${entry.stack}`);
      }
    }

    // 構造化ログとしてファイル出力（将来的な外部ログ収集システムとの連携用）
    // 現在はstdoutに出力（Bunのログ収集に適合）
    await Bun.write(Bun.stdout, logLine + "\n");
  }

  /**
   * INFO レベルログ
   */
  async info(message: string, context?: Partial<RequestContext>, metadata?: Record<string, any>): Promise<void> {
    await this.log({
      level: "info",
      message,
      timestamp: new Date().toISOString(),
      requestId: context?.requestId,
      method: context?.method,
      path: context?.path,
      metadata,
    });
  }

  /**
   * WARN レベルログ
   */
  async warn(message: string, context?: Partial<RequestContext>, metadata?: Record<string, any>): Promise<void> {
    await this.log({
      level: "warn",
      message,
      timestamp: new Date().toISOString(),
      requestId: context?.requestId,
      method: context?.method,
      path: context?.path,
      metadata,
    });
  }

  /**
   * ERROR レベルログ
   */
  async error(message: string, error?: Error, context?: Partial<RequestContext>, metadata?: Record<string, any>): Promise<void> {
    await this.log({
      level: "error",
      message,
      timestamp: new Date().toISOString(),
      requestId: context?.requestId,
      method: context?.method,
      path: context?.path,
      error: error?.message,
      stack: error?.stack,
      metadata,
    });
  }

  /**
   * リクエスト完了ログ（レスポンス時間付き）
   */
  async requestComplete(context: RequestContext, statusCode: number, metadata?: Record<string, any>): Promise<void> {
    const responseTime = performance.now() - context.startTime;
    
    // レスポンス時間に基づいてログレベルを調整
    const level: LogLevel = responseTime > 1000 ? "warn" : "info";
    
    await this.log({
      level,
      message: `${context.method} ${context.path} completed`,
      timestamp: new Date().toISOString(),
      requestId: context.requestId,
      method: context.method,
      path: context.path,
      statusCode,
      responseTime,
      metadata,
    });
  }

  /**
   * システム起動ログ
   */
  async systemStart(port: number, metadata?: Record<string, any>): Promise<void> {
    await this.info(`🚀 Todo API サーバーが http://localhost:${port} で起動したわよ！`, undefined, {
      port,
      nodeEnv: process.env.NODE_ENV || "development",
      bunVersion: Bun.version,
      ...metadata,
    });
  }

  /**
   * ヘルスチェック情報
   */
  async healthCheck(status: "healthy" | "unhealthy", details?: Record<string, any>): Promise<void> {
    const level: LogLevel = status === "healthy" ? "info" : "error";
    await this.log({
      level,
      message: `Health check: ${status}`,
      timestamp: new Date().toISOString(),
      metadata: {
        status,
        memoryUsage: process.memoryUsage(),
        uptime: process.uptime(),
        ...details,
      },
    });
  }
}

// シングルトンインスタンス
export const logger = new Logger();

// 型のエクスポート
export type { RequestContext };