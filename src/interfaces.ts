/**
 * Interface definitions for TODO application
 * 
 * This file defines the contracts between different layers of the application,
 * following Repository Pattern and Service Layer architecture.
 * Ensures clear separation of concerns and testability.
 */

import type {
  Todo,
  TodoCreationInput,
  TodoUpdateInput,
  CreateTodoRequest,
  UpdateTodoRequest,
  ApiResponse,
  Result,
  TodoError,
  RequestContext,
  TodoFilter,
  PaginationParams,
  HttpMethod,
} from './types.js';

// ========================================
// Repository Layer Interfaces
// ========================================

/**
 * Repository interface for Todo data access
 * Handles all data persistence operations with memory storage
 */
export interface TodoRepository {
  /**
   * Retrieve all todos, optionally with filtering
   */
  getAll(filter?: TodoFilter): Todo[];

  /**
   * Find a todo by its ID
   * @param id - The todo ID to search for
   * @returns Todo if found, null otherwise
   */
  findById(id: number): Todo | null;

  /**
   * Create a new todo
   * @param input - Todo creation data
   * @returns Newly created todo with generated ID and timestamps
   */
  create(input: TodoCreationInput): Todo;

  /**
   * Update an existing todo
   * @param id - ID of the todo to update
   * @param input - Partial update data
   * @returns Updated todo if found, null if not found
   */
  update(id: number, input: TodoUpdateInput): Todo | null;

  /**
   * Delete a todo by ID
   * @param id - ID of the todo to delete
   * @returns true if deleted, false if not found
   */
  delete(id: number): boolean;

  /**
   * Get total count of todos (for pagination)
   */
  count(filter?: TodoFilter): number;

  /**
   * Clear all todos (useful for testing)
   */
  clear(): void;

  /**
   * Check if a todo exists by ID
   */
  exists(id: number): boolean;

  /**
   * Get paginated todos
   */
  getPaginated(params: PaginationParams, filter?: TodoFilter): {
    todos: Todo[];
    total: number;
    hasMore: boolean;
  };
}

// ========================================
// Service Layer Interfaces
// ========================================

/**
 * Service interface for Todo business logic
 * Handles application logic and coordinates with repository
 */
export interface TodoService {
  /**
   * Get all todos
   */
  getTodos(): Promise<ApiResponse<Todo[]>>;

  /**
   * Get a specific todo by ID
   */
  getTodoById(id: number): Promise<ApiResponse<Todo>>;

  /**
   * Create a new todo
   */
  createTodo(request: CreateTodoRequest): Promise<ApiResponse<Todo>>;

  /**
   * Update an existing todo
   */
  updateTodo(id: number, request: UpdateTodoRequest): Promise<ApiResponse<Todo>>;

  /**
   * Delete a todo
   */
  deleteTodo(id: number): Promise<ApiResponse<{}>>;

  /**
   * Toggle todo completion status
   */
  toggleTodo(id: number): Promise<ApiResponse<Todo>>;

  /**
   * Get filtered todos (for future extension)
   */
  getFilteredTodos(filter: TodoFilter): Promise<ApiResponse<Todo[]>>;

  /**
   * Get paginated todos (for future extension)
   */
  getPaginatedTodos(params: PaginationParams, filter?: TodoFilter): Promise<ApiResponse<{
    todos: Todo[];
    total: number;
    page: number;
    hasMore: boolean;
  }>>;
}

// ========================================
// HTTP Handler Types
// ========================================

/**
 * Standard request handler type for HTTP endpoints
 */
export type RequestHandler = (request: Request, context: RequestContext) => Promise<Response> | Response;

/**
 * Async request handler variant
 */
export type AsyncRequestHandler = (request: Request, context: RequestContext) => Promise<Response>;

/**
 * Handler with route parameters
 */
export type ParameterizedRequestHandler<T extends Record<string, string> = Record<string, string>> = (
  request: Request,
  context: RequestContext & { params: T }
) => Promise<Response> | Response;

/**
 * Route definition type
 */
export type RouteDefinition = {
  method: HttpMethod;
  path: string;
  handler: RequestHandler;
  middlewares?: MiddlewareFunction[];
};

// ========================================
// Middleware Types (Higher-Order Functions)
// ========================================

/**
 * Middleware function type - wraps request handlers
 */
export type MiddlewareFunction = (handler: RequestHandler) => RequestHandler;

/**
 * CORS middleware configuration
 */
export type CorsMiddlewareConfig = {
  origins: string[];
  methods: HttpMethod[];
  headers: string[];
  credentials?: boolean;
};

/**
 * Rate limiting middleware configuration
 */
export type RateLimitMiddlewareConfig = {
  maxRequests: number;
  windowMs: number;
  message?: string;
  skipSuccessfulRequests?: boolean;
};

/**
 * Validation middleware configuration
 */
export type ValidationMiddlewareConfig<T> = {
  schema: (value: unknown) => value is T;
  errorMessage?: string;
  validateQuery?: boolean;
  validateBody?: boolean;
};

/**
 * Error handling middleware configuration
 */
export type ErrorHandlingMiddlewareConfig = {
  logErrors?: boolean;
  includeStack?: boolean;
  customErrorMessages?: Record<string, string>;
};

// ========================================
// Validation Interfaces
// ========================================

/**
 * Generic validator interface
 */
export interface Validator<T> {
  validate(value: unknown): Result<T, ValidationError>;
  isValid(value: unknown): value is T;
}

/**
 * Validation error with field information
 */
export type ValidationError = {
  field: string;
  message: string;
  value?: unknown;
};

/**
 * Request validator interface
 */
export interface RequestValidator {
  validateCreateTodoRequest(value: unknown): Result<CreateTodoRequest, ValidationError>;
  validateUpdateTodoRequest(value: unknown): Result<UpdateTodoRequest, ValidationError>;
  validateId(value: unknown): Result<number, ValidationError>;
}

// ========================================
// Error Handler Interfaces
// ========================================

/**
 * Error handler interface for consistent error processing
 */
export interface ErrorHandler {
  handleTodoError(error: TodoError): Response;
  handleValidationError(error: ValidationError): Response;
  handleUnknownError(error: unknown): Response;
  createErrorResponse(message: string, statusCode: number, details?: unknown): Response;
}

// ========================================
// Logger Interface
// ========================================

/**
 * Logger interface for structured logging
 */
export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, error?: unknown, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

// ========================================
// Router Interface
// ========================================

/**
 * Router interface for handling HTTP routing
 */
export interface Router {
  get(path: string, handler: RequestHandler, ...middlewares: MiddlewareFunction[]): void;
  post(path: string, handler: RequestHandler, ...middlewares: MiddlewareFunction[]): void;
  put(path: string, handler: RequestHandler, ...middlewares: MiddlewareFunction[]): void;
  delete(path: string, handler: RequestHandler, ...middlewares: MiddlewareFunction[]): void;
  options(path: string, handler: RequestHandler, ...middlewares: MiddlewareFunction[]): void;
  handle(request: Request): Promise<Response>;
  addMiddleware(middleware: MiddlewareFunction): void;
}

// ========================================
// Server Interface
// ========================================

/**
 * Server interface for HTTP server management
 */
export interface Server {
  start(): Promise<void>;
  stop(): Promise<void>;
  getPort(): number;
  isRunning(): boolean;
}

// ========================================
// Dependency Injection Container Interface
// ========================================

/**
 * Simple dependency injection container interface
 */
export interface Container {
  register<T>(token: string, factory: () => T): void;
  registerSingleton<T>(token: string, factory: () => T): void;
  resolve<T>(token: string): T;
  has(token: string): boolean;
}

// ========================================
// Configuration Interface
// ========================================

/**
 * Application configuration interface
 */
export interface AppConfig {
  server: {
    port: number;
    host: string;
  };
  cors: CorsMiddlewareConfig;
  rateLimit: RateLimitMiddlewareConfig;
  logging: {
    level: 'debug' | 'info' | 'warn' | 'error';
    format: 'json' | 'text';
  };
}

// ========================================
// Utility Type Exports
// ========================================

/**
 * Extract parameters from a path pattern
 * Example: ExtractParams<"/todos/:id"> = { id: string }
 */
export type ExtractParams<T extends string> = T extends `${infer _Start}:${infer Param}/${infer Rest}`
  ? { [K in Param]: string } & ExtractParams<`/${Rest}`>
  : T extends `${infer _Start}:${infer Param}`
  ? { [K in Param]: string }
  : {};

/**
 * Handler with extracted route parameters
 */
export type TypedRequestHandler<T extends string> = (
  request: Request,
  context: RequestContext & { params: ExtractParams<T> }
) => Promise<Response> | Response;