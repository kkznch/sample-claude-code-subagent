/**
 * HTTP Server Implementation with Bun.serve()
 * 
 * Provides:
 * - RESTful API endpoints for TODO operations
 * - JSON request/response handling
 * - Error handling with appropriate HTTP status codes
 * - CORS support for frontend development
 * - Port configuration (3100 for production, 3101 for testing)
 */

import type { Server, TodoService } from './interfaces.js';
import type { Todo, CreateTodoRequest, UpdateTodoRequest, ApiResponse } from './types.js';
import { TodoServiceImpl } from './todo-service.js';
import { InMemoryTodoRepository } from './repositories/in-memory-todo-repository.js';

// ========================================
// Server Configuration
// ========================================

export interface ServerConfig {
  port: number;
  host?: string;
  development?: boolean;
}

const DEFAULT_CONFIG: ServerConfig = {
  port: 3100,
  host: 'localhost',
  development: false,
};

// ========================================
// Middleware Functions (Higher-Order Functions)
// ========================================

/**
 * CORS middleware wrapper
 */
const withCors = (handler: (req: Request) => Promise<Response>) => {
  return async (req: Request): Promise<Response> => {
    // Handle preflight requests
    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: 200,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Accept',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    const response = await handler(req);
    
    // Add CORS headers to all responses
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Accept');
    
    return response;
  };
};

/**
 * JSON response helper
 */
const createJsonResponse = (data: unknown, status: number = 200): Response => {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
};

/**
 * Error response helper
 */
const createErrorResponse = (message: string, status: number): Response => {
  const errorResponse: ApiResponse<never> = {
    success: false,
    error: message,
  };
  return createJsonResponse(errorResponse, status);
};

/**
 * Success response helper
 */
const createSuccessResponse = <T>(data: T, status: number = 200): Response => {
  const successResponse: ApiResponse<T> = {
    success: true,
    data,
  };
  return createJsonResponse(successResponse, status);
};

// ========================================
// URL Parameter Extraction
// ========================================

/**
 * Extract ID parameter from URL path
 */
const extractIdFromUrl = (url: string): number | null => {
  // Support both /todos/:id and /api/todos/:id
  const match = url.match(/\/(?:api\/)?todos\/(\d+)/);
  if (!match) return null;
  
  const id = parseInt(match[1], 10);
  return isNaN(id) ? null : id;
};

/**
 * Check if URL matches a pattern
 */
const matchesPath = (url: string, pattern: string): boolean => {
  if (pattern.includes(':id')) {
    // Support both /todos/:id and /api/todos/:id patterns - match any ID format
    const escapedPattern = pattern
      .replace('/todos/:id', '\\/(?:api\\/)?todos\\/([^/]+)')
      .replace(':id', '[^/]+');
    const regex = new RegExp('^' + escapedPattern + '$');
    return regex.test(url);
  }
  
  // Support both /todos and /api/todos
  if (pattern === '/todos') {
    return url === '/todos' || url === '/api/todos';
  }
  
  return url === pattern;
};

// ========================================
// Request Body Parsing
// ========================================

/**
 * Parse JSON request body safely
 */
const parseJsonBody = async (request: Request): Promise<unknown> => {
  try {
    const text = await request.text();
    if (!text.trim()) {
      return {};
    }
    return JSON.parse(text);
  } catch (error) {
    throw new Error('Invalid JSON');
  }
};

/**
 * Validate create todo request
 */
const validateCreateTodoRequest = (body: unknown): CreateTodoRequest => {
  if (!body || typeof body !== 'object') {
    throw new Error('Request body must be an object');
  }
  
  const obj = body as Record<string, unknown>;
  
  if (!obj.title || typeof obj.title !== 'string') {
    throw new Error('title is required and must be a string');
  }
  
  if (obj.title.trim() === '') {
    throw new Error('title cannot be empty');
  }
  
  return {
    title: obj.title.trim(),
  };
};

/**
 * Validate update todo request
 */
const validateUpdateTodoRequest = (body: unknown): UpdateTodoRequest => {
  if (!body || typeof body !== 'object') {
    throw new Error('Request body must be an object');
  }
  
  const obj = body as Record<string, unknown>;
  const updateRequest: UpdateTodoRequest = {};
  
  if (obj.title !== undefined) {
    if (typeof obj.title !== 'string') {
      throw new Error('title must be a string');
    }
    updateRequest.title = obj.title.trim();
  }
  
  if (obj.completed !== undefined) {
    if (typeof obj.completed !== 'boolean') {
      throw new Error('completed must be a boolean');
    }
    updateRequest.completed = obj.completed;
  }
  
  return updateRequest;
};

// ========================================
// Route Handlers
// ========================================

/**
 * Create route handler with TodoService dependency
 */
const createRouteHandler = (todoService: TodoService) => {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method;
    
    try {
      // GET /todos or /api/todos - Get all todos
      if (method === 'GET' && matchesPath(pathname, '/todos')) {
        const response = await todoService.getTodos();
        return createSuccessResponse(response.data, 200);
      }
      
      // POST /todos or /api/todos - Create new todo
      if (method === 'POST' && matchesPath(pathname, '/todos')) {
        const body = await parseJsonBody(request);
        const createRequest = validateCreateTodoRequest(body);
        const response = await todoService.createTodo(createRequest);
        
        if (!response.success) {
          return createErrorResponse(response.error || 'Failed to create todo', 400);
        }
        
        return createSuccessResponse(response.data, 201);
      }
      
      // PUT /todos/:id or /api/todos/:id - Update todo
      if (method === 'PUT' && matchesPath(pathname, '/todos/:id')) {
        const id = extractIdFromUrl(pathname);
        
        if (id === null) {
          return createErrorResponse('Invalid todo ID format', 400);
        }
        
        const body = await parseJsonBody(request);
        const updateRequest = validateUpdateTodoRequest(body);
        const response = await todoService.updateTodo(id, updateRequest);
        
        if (!response.success) {
          if (response.error?.includes('not found')) {
            return createErrorResponse('Todo not found', 404);
          }
          return createErrorResponse(response.error || 'Failed to update todo', 400);
        }
        
        return createSuccessResponse(response.data, 200);
      }
      
      // DELETE /todos/:id or /api/todos/:id - Delete todo
      if (method === 'DELETE' && matchesPath(pathname, '/todos/:id')) {
        const id = extractIdFromUrl(pathname);
        
        if (id === null) {
          return createErrorResponse('Invalid todo ID format', 400);
        }
        
        const response = await todoService.deleteTodo(id);
        
        if (!response.success) {
          if (response.error?.includes('not found')) {
            return createErrorResponse('Todo not found', 404);
          }
          return createErrorResponse(response.error || 'Failed to delete todo', 400);
        }
        
        return createSuccessResponse(response.data, 200);
      }
      
      // Handle unsupported methods on valid paths
      if (matchesPath(pathname, '/todos') || matchesPath(pathname, '/todos/:id')) {
        return createErrorResponse('Method not allowed', 405);
      }
      
      // Handle 404 - Not Found
      return createErrorResponse('Not found', 404);
      
    } catch (error) {
      console.error('Request handler error:', error);
      
      if (error instanceof Error) {
        if (error.message.includes('Invalid JSON')) {
          return createErrorResponse('Invalid JSON', 400);
        }
        if (error.message.includes('title') || error.message.includes('completed') || error.message.includes('Request body must be an object')) {
          return createErrorResponse(error.message, 400);
        }
      }
      
      return createErrorResponse('Internal server error', 500);
    }
  };
};

// ========================================
// Server Implementation
// ========================================

/**
 * HTTP Server implementation using Bun.serve()
 */
class BunServer implements Server {
  private server: ReturnType<typeof Bun.serve> | null = null;
  private config: ServerConfig;
  private todoService: TodoService;
  
  constructor(config: ServerConfig, todoService: TodoService) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.todoService = todoService;
  }
  
  async start(): Promise<void> {
    if (this.server) {
      throw new Error('Server is already running');
    }
    
    const routeHandler = createRouteHandler(this.todoService);
    const corsHandler = withCors(routeHandler);
    
    this.server = Bun.serve({
      port: this.config.port,
      hostname: this.config.host,
      
      async fetch(request: Request): Promise<Response> {
        return corsHandler(request);
      },
      
      // Development mode settings
      development: this.config.development,
    });
    
    console.log(`Server started on http://${this.config.host}:${this.config.port}`);
  }
  
  async stop(): Promise<void> {
    if (this.server) {
      this.server.stop();
      this.server = null;
      console.log('Server stopped');
    }
  }
  
  getPort(): number {
    return this.config.port;
  }
  
  isRunning(): boolean {
    return this.server !== null;
  }
}

// ========================================
// Factory Functions
// ========================================

/**
 * Create server instance with dependencies
 */
export function createServer(config: ServerConfig): Server {
  // Create dependencies
  const repository = new InMemoryTodoRepository();
  const todoService = new TodoServiceImpl(repository);
  
  return new BunServer(config, todoService);
}

/**
 * Create and start development server
 */
export async function startDevelopmentServer(port: number = 3100): Promise<Server> {
  const server = createServer({
    port,
    host: 'localhost',
    development: true,
  });
  
  await server.start();
  return server;
}

// ========================================
// Main Entry Point
// ========================================

/**
 * Start server if this file is run directly
 */
if (import.meta.main) {
  const port = parseInt(process.env.PORT || '3100', 10);
  
  try {
    const server = await startDevelopmentServer(port);
    
    // Graceful shutdown handling
    const cleanup = async () => {
      console.log('Received shutdown signal, stopping server...');
      await server.stop();
      process.exit(0);
    };
    
    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}