/**
 * TODOアプリの基本型定義
 * 型安全性を最重要視し、明示的な型定義を行う
 */

// TODO項目のステータス
export type TodoStatus = "pending" | "in_progress" | "completed";

// TODO項目の優先度
export type TodoPriority = "low" | "medium" | "high";

// ユーザーID型 (UUID想定)
export type UserId = string;

// TODO項目ID型 (UUID想定)  
export type TodoId = string;

// タイムスタンプ型
export type Timestamp = string; // ISO 8601形式

// APIレスポンスの基本型
export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

// APIエラー型
export type ApiError = {
  code: string;
  message: string;
  details?: unknown;
};

// ページネーション型
export type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

// ソート方向
export type SortOrder = "asc" | "desc";

// 検索・フィルター用の基本型
export type FilterOptions = {
  status?: TodoStatus;
  priority?: TodoPriority;
  userId?: UserId;
  search?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
};

// TODO項目の基本型
export type Todo = {
  id: number;
  title: string;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
};

// TODO作成リクエスト型
export type CreateTodoRequest = {
  title: string;
};

// TODO更新リクエスト型
export type UpdateTodoRequest = {
  completed?: boolean;
  title?: string;
};

// TODO作成入力型（内部処理用）
export type TodoCreationInput = {
  title: string;
};

// TODO更新入力型（内部処理用）
export type TodoUpdateInput = {
  title?: string;
  completed?: boolean;
};

// Result型（関数型プログラミング風エラーハンドリング）
export type Result<T, E = Error> = 
  | { success: true; data: T }
  | { success: false; error: E };

// TODOエラー型
export type TodoError = {
  type: 'NOT_FOUND' | 'INVALID_INPUT' | 'DUPLICATE' | 'INTERNAL_ERROR';
  message: string;
  details?: unknown;
};

// リクエストコンテキスト型
export type RequestContext = {
  requestId: string;
  timestamp: Date;
  userAgent?: string;
  ip?: string;
};

// TODOフィルター型
export type TodoFilter = {
  completed?: boolean;
  title?: string;
  createdAfter?: Date;
  createdBefore?: Date;
};

// ページネーションパラメータ型
export type PaginationParams = {
  page: number;
  limit: number;
  offset?: number;
};

// HTTPメソッド型
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS' | 'HEAD';