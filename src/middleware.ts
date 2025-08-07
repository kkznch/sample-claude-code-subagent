/**
 * リクエスト計測とログミドルウェア
 * 
 * 全てのHTTPリクエストの計測、ログ記録、エラーハンドリングを行う
 * Bunのfetch関数をラップして透過的に動作する
 */
import { logger, type RequestContext } from "./logger";

// レスポンスとコンテキストを含む結果型
export interface RequestResult {
  response: Response;
  context: RequestContext;
}

// ミドルウェア設定
export interface MiddlewareConfig {
  // ログを無効にするパス（例: /health）
  skipLogging?: string[];
  // 遅いリクエストの閾値（ミリ秒）
  slowRequestThreshold?: number;
  // 詳細ログを有効にするかどうか
  enableDetailedLogging?: boolean;
}

class RequestMiddleware {
  private config: MiddlewareConfig;

  constructor(config: MiddlewareConfig = {}) {
    this.config = {
      skipLogging: config.skipLogging || [],
      slowRequestThreshold: config.slowRequestThreshold || 1000,
      enableDetailedLogging: config.enableDetailedLogging ?? true,
    };
  }

  /**
   * リクエストを計測・ログ記録付きで実行する
   * @param req - HTTPリクエスト
   * @param handler - 実際のリクエストハンドラー
   */
  async execute(
    req: Request, 
    handler: (req: Request, context: RequestContext) => Promise<Response> | Response
  ): Promise<Response> {
    const url = new URL(req.url);
    const method = req.method;
    const path = url.pathname;

    // リクエストコンテキストを作成
    const context = logger.createRequestContext(method, path);

    // ログスキップ判定
    const shouldSkipLogging = this.config.skipLogging?.includes(path);

    try {
      // リクエスト開始ログ
      if (!shouldSkipLogging && this.config.enableDetailedLogging) {
        await logger.info(`${method} ${path} started`, context, {
          userAgent: req.headers.get("user-agent"),
          remoteAddress: this.getRemoteAddress(req),
          contentType: req.headers.get("content-type"),
        });
      }

      // 実際のハンドラーを実行
      const response = await handler(req, context);
      
      // レスポンス完了ログ
      if (!shouldSkipLogging) {
        const responseTime = performance.now() - context.startTime;
        
        // 遅いリクエストの警告
        if (responseTime > this.config.slowRequestThreshold!) {
          await logger.warn(
            `Slow request detected: ${method} ${path}`, 
            context,
            { 
              responseTime,
              threshold: this.config.slowRequestThreshold,
            }
          );
        }

        await logger.requestComplete(context, response.status, {
          contentLength: response.headers.get("content-length"),
          cacheControl: response.headers.get("cache-control"),
        });
      }

      return response;

    } catch (error) {
      // エラーログ記録
      const responseTime = performance.now() - context.startTime;
      
      await logger.error(
        `Request failed: ${method} ${path}`,
        error instanceof Error ? error : new Error(String(error)),
        context,
        {
          responseTime,
          userAgent: req.headers.get("user-agent"),
        }
      );

      // エラー応答を生成
      return this.createErrorResponse(error, context);
    }
  }

  /**
   * エラー応答を生成する
   */
  private createErrorResponse(error: unknown, context: RequestContext): Response {
    const headers = {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "X-Request-ID": context.requestId,
    };

    // 開発環境では詳細なエラー情報を返す
    const isDevelopment = process.env.NODE_ENV !== "production";
    
    if (isDevelopment && error instanceof Error) {
      return Response.json(
        {
          error: "Internal server error",
          message: error.message,
          requestId: context.requestId,
          stack: error.stack,
        },
        { status: 500, headers }
      );
    }

    // 本番環境では最小限のエラー情報
    return Response.json(
      {
        error: "Internal server error",
        requestId: context.requestId,
      },
      { status: 500, headers }
    );
  }

  /**
   * リモートアドレスを取得（プロキシ対応）
   */
  private getRemoteAddress(req: Request): string | undefined {
    // プロキシ経由の場合のヘッダーをチェック
    const forwardedFor = req.headers.get("x-forwarded-for");
    const realIp = req.headers.get("x-real-ip");
    
    if (forwardedFor) {
      return forwardedFor.split(",")[0].trim();
    }
    
    if (realIp) {
      return realIp;
    }

    // Bunの場合、直接的なリモートアドレス取得は制限される
    // 開発環境では localhost として扱う
    return "localhost";
  }

  /**
   * 設定を更新
   */
  updateConfig(newConfig: Partial<MiddlewareConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * 現在の設定を取得
   */
  getConfig(): MiddlewareConfig {
    return { ...this.config };
  }
}

// デフォルトミドルウェアインスタンス
export const requestMiddleware = new RequestMiddleware({
  skipLogging: ["/health"], // ヘルスチェックはログを抑制
  slowRequestThreshold: 1000, // 1秒以上で警告
  enableDetailedLogging: true,
});

// 型のエクスポート
export type { RequestContext };