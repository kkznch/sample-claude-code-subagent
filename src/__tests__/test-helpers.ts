/**
 * Test Helper Functions
 * 
 * Provides utilities for testing HTTP server functionality:
 * - Test server management (start/stop)
 * - HTTP request wrappers with type safety
 * - Test data generation
 * - Assertion helpers
 */

import type {
  Todo,
  CreateTodoRequest,
  UpdateTodoRequest,
  ApiResponse,
} from '../types.js';

import type { Server } from '../interfaces.js';

// ========================================
// Test Configuration
// ========================================

export const TEST_CONFIG = {
  PORT: 3101,
  BASE_URL: 'http://localhost:3101',
  TIMEOUT: 5000,
} as const;

// ========================================
// Test Server Management
// ========================================

/**
 * Test server instance holder
 */
let testServer: Server | null = null;

/**
 * Start test server on port 3101
 * Returns the server instance for cleanup
 */
export async function startTestServer(): Promise<Server> {
  if (testServer && testServer.isRunning()) {
    console.warn('Test server is already running');
    return testServer;
  }

  // Import server dynamically to avoid circular dependencies
  const { createServer } = await import('../server.js');
  
  testServer = createServer({
    port: TEST_CONFIG.PORT,
    host: 'localhost'
  });
  
  await testServer.start();
  
  // Wait a bit to ensure server is ready
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return testServer;
}

/**
 * Stop test server and cleanup
 */
export async function stopTestServer(): Promise<void> {
  if (testServer && testServer.isRunning()) {
    await testServer.stop();
    testServer = null;
  }
}

/**
 * Get current test server instance
 */
export function getTestServer(): Server | null {
  return testServer;
}

/**
 * Ensure test server is running
 * Throws error if server is not running
 */
export function ensureTestServerRunning(): void {
  if (!testServer || !testServer.isRunning()) {
    throw new Error('Test server is not running. Call startTestServer() first.');
  }
}

// ========================================
// HTTP Request Helpers
// ========================================

/**
 * HTTP request options
 */
export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'OPTIONS';
  headers?: Record<string, string>;
  body?: unknown;
  timeout?: number;
};

/**
 * Enhanced fetch wrapper for testing
 * Automatically adds base URL and proper headers
 */
export async function testFetch(
  endpoint: string,
  options: RequestOptions = {}
): Promise<Response> {
  ensureTestServerRunning();

  const {
    method = 'GET',
    headers = {},
    body,
    timeout = TEST_CONFIG.TIMEOUT
  } = options;

  const url = endpoint.startsWith('http') 
    ? endpoint 
    : `${TEST_CONFIG.BASE_URL}${endpoint}`;

  const requestInit: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...headers,
    },
  };

  if (body && method !== 'GET') {
    // If body is already a string (for testing malformed JSON), use as is
    requestInit.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  // Add timeout using AbortController
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...requestInit,
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`Request timeout after ${timeout}ms`);
    }
    throw error;
  }
}

/**
 * Fetch and parse JSON response
 */
export async function testFetchJson<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const response = await testFetch(endpoint, options);
  
  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`HTTP ${response.status}: ${errorText}`);
  }

  return response.json() as Promise<T>;
}

// ========================================
// API Request Helpers
// ========================================

/**
 * Get all todos
 */
export async function getTodos(): Promise<ApiResponse<Todo[]>> {
  return testFetchJson<ApiResponse<Todo[]>>('/api/todos');
}

/**
 * Get todo by ID
 */
export async function getTodoById(id: number): Promise<ApiResponse<Todo>> {
  return testFetchJson<ApiResponse<Todo>>(`/api/todos/${id}`);
}

/**
 * Create a new todo
 */
export async function createTodo(data: CreateTodoRequest): Promise<ApiResponse<Todo>> {
  return testFetchJson<ApiResponse<Todo>>('/api/todos', {
    method: 'POST',
    body: data,
  });
}

/**
 * Update a todo
 */
export async function updateTodo(
  id: number, 
  data: UpdateTodoRequest
): Promise<ApiResponse<Todo>> {
  return testFetchJson<ApiResponse<Todo>>(`/api/todos/${id}`, {
    method: 'PUT',
    body: data,
  });
}

/**
 * Delete a todo
 */
export async function deleteTodo(id: number): Promise<ApiResponse<{}>> {
  return testFetchJson<ApiResponse<{}>>(`/api/todos/${id}`, {
    method: 'DELETE',
  });
}

// ========================================
// Test Data Generators
// ========================================

/**
 * Generate test todo creation request
 */
export function createTestTodoRequest(overrides: Partial<CreateTodoRequest> = {}): CreateTodoRequest {
  return {
    title: 'Test Todo Item',
    ...overrides,
  };
}

/**
 * Generate test todo update request
 */
export function createTestUpdateRequest(overrides: Partial<UpdateTodoRequest> = {}): UpdateTodoRequest {
  return {
    title: 'Updated Test Todo',
    completed: true,
    ...overrides,
  };
}

/**
 * Generate multiple test todo requests
 */
export function generateTestTodos(count: number): CreateTodoRequest[] {
  return Array.from({ length: count }, (_, i) => ({
    title: `Test Todo ${i + 1}`,
  }));
}

/**
 * Create test todos in the system
 * Returns array of created todo IDs
 */
export async function seedTestTodos(count: number = 3): Promise<Todo[]> {
  const requests = generateTestTodos(count);
  const todos: Todo[] = [];
  
  for (const request of requests) {
    const response = await createTodo(request);
    if (response.success && response.data) {
      todos.push(response.data);
    }
  }
  
  return todos;
}

// ========================================
// Assertion Helpers
// ========================================

/**
 * Assert that response is successful
 */
export function assertSuccess<T>(response: ApiResponse<T>): asserts response is ApiResponse<T> & { success: true; data: T } {
  if (!response.success) {
    throw new Error(`Expected successful response, got: ${response.error || 'unknown error'}`);
  }
  if (!response.data) {
    throw new Error('Expected data in successful response');
  }
}

/**
 * Assert that response is an error
 */
export function assertError<T>(response: ApiResponse<T>): asserts response is ApiResponse<T> & { success: false; error: string } {
  if (response.success) {
    throw new Error('Expected error response, got success');
  }
  if (!response.error) {
    throw new Error('Expected error message in error response');
  }
}

/**
 * Assert HTTP response status
 */
export function assertStatus(response: Response, expectedStatus: number): void {
  if (response.status !== expectedStatus) {
    throw new Error(`Expected status ${expectedStatus}, got ${response.status}`);
  }
}

/**
 * Assert HTTP response is JSON
 */
export function assertJsonResponse(response: Response): void {
  const contentType = response.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error(`Expected JSON response, got content-type: ${contentType}`);
  }
}

/**
 * Assert todo object has required fields
 */
export function assertValidTodo(todo: any): asserts todo is Todo {
  if (!todo || typeof todo !== 'object') {
    throw new Error('Todo must be an object');
  }
  
  if (typeof todo.id !== 'number') {
    throw new Error('Todo must have numeric id');
  }
  
  if (typeof todo.title !== 'string' || todo.title.length === 0) {
    throw new Error('Todo must have non-empty title string');
  }
  
  if (typeof todo.completed !== 'boolean') {
    throw new Error('Todo must have boolean completed field');
  }
  
  if (!(todo.createdAt instanceof Date) && typeof todo.createdAt !== 'string') {
    throw new Error('Todo must have createdAt date');
  }
  
  if (!(todo.updatedAt instanceof Date) && typeof todo.updatedAt !== 'string') {
    throw new Error('Todo must have updatedAt date');
  }
}

// ========================================
// Cleanup Helpers
// ========================================

/**
 * Clear all todos from the system
 * Useful for test isolation
 */
export async function clearAllTodos(): Promise<void> {
  try {
    const response = await getTodos();
    if (response.success && response.data) {
      // Delete all todos one by one
      for (const todo of response.data) {
        await deleteTodo(todo.id);
      }
    }
  } catch (error) {
    console.warn('Failed to clear todos:', error);
  }
}

/**
 * Wait for a condition to be true
 * Useful for async operations in tests
 */
export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  timeout: number = 5000,
  interval: number = 100
): Promise<void> {
  const start = Date.now();
  
  while (Date.now() - start < timeout) {
    if (await condition()) {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, interval));
  }
  
  throw new Error(`Condition not met within ${timeout}ms`);
}

// ========================================
// Performance Helpers
// ========================================

/**
 * Measure execution time of an async function
 */
export async function measureTime<T>(fn: () => Promise<T>): Promise<{ result: T; timeMs: number }> {
  const start = performance.now();
  const result = await fn();
  const timeMs = performance.now() - start;
  
  return { result, timeMs };
}

/**
 * Assert that operation completes within time limit
 */
export async function assertWithinTimeLimit<T>(
  fn: () => Promise<T>,
  limitMs: number
): Promise<T> {
  const { result, timeMs } = await measureTime(fn);
  
  if (timeMs > limitMs) {
    throw new Error(`Operation took ${timeMs}ms, expected under ${limitMs}ms`);
  }
  
  return result;
}