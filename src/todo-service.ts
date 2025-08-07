/**
 * TodoService Implementation
 * 
 * Business logic layer that coordinates between the presentation layer and data layer.
 * Implements the TodoService interface with comprehensive error handling,
 * validation, and API response formatting.
 * 
 * Features:
 * - Dependency injection with TodoRepository
 * - Input validation with clear error messages
 * - Consistent ApiResponse format for all operations
 * - Proper error handling and type safety
 * - Async/await pattern for future extensibility
 */

import type { TodoService } from './interfaces.js';
import type { TodoRepository } from './interfaces.js';
import type {
  Todo,
  CreateTodoRequest,
  UpdateTodoRequest,
  ApiResponse,
  TodoFilter,
  PaginationParams
} from './types.js';

/**
 * Service layer implementation for Todo business logic
 * 
 * This service acts as the business logic coordinator, handling:
 * - Input validation and sanitization
 * - Repository coordination
 * - Error handling and response formatting
 * - Business rules enforcement
 */
export class TodoServiceImpl implements TodoService {
  constructor(private readonly repository: TodoRepository) {}

  /**
   * Validates todo title according to business rules
   * @param title - The title to validate
   * @returns Validation error message if invalid, null if valid
   */
  private validateTitle(title: string): string | null {
    if (typeof title !== 'string') {
      return 'Title must be a string';
    }
    
    if (title.trim() === '') {
      return 'Title cannot be empty';
    }
    
    if (title.length > 200) {
      return 'Title cannot be longer than 200 characters';
    }
    
    return null;
  }

  /**
   * Creates a success API response
   * @param data - The data to include in the response
   * @param message - Optional success message
   * @returns ApiResponse with success=true
   */
  private createSuccessResponse<T>(data: T, message?: string): ApiResponse<T> {
    return {
      success: true,
      data,
      message
    };
  }

  /**
   * Creates an error API response
   * @param error - Error message
   * @param message - Optional additional message
   * @returns ApiResponse with success=false
   */
  private createErrorResponse<T>(error: string, message?: string): ApiResponse<T> {
    return {
      success: false,
      error,
      message
    };
  }

  /**
   * Get all todos
   */
  async getTodos(): Promise<ApiResponse<Todo[]>> {
    try {
      const todos = this.repository.getAll();
      return this.createSuccessResponse(todos);
    } catch (error) {
      return this.createErrorResponse('Failed to retrieve todos', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Get a specific todo by ID
   */
  async getTodoById(id: number): Promise<ApiResponse<Todo>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return this.createErrorResponse('Invalid todo ID. ID must be a positive integer');
      }

      const todo = this.repository.findById(id);
      if (!todo) {
        return this.createErrorResponse(`Todo with ID ${id} not found`);
      }

      return this.createSuccessResponse(todo);
    } catch (error) {
      return this.createErrorResponse('Failed to retrieve todo', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Create a new todo
   */
  async createTodo(request: CreateTodoRequest): Promise<ApiResponse<Todo>> {
    try {
      // Validate request structure
      if (!request || typeof request !== 'object') {
        return this.createErrorResponse('Invalid request format');
      }

      // Validate title
      const titleValidation = this.validateTitle(request.title);
      if (titleValidation) {
        return this.createErrorResponse(titleValidation);
      }

      // Create todo through repository
      const todo = this.repository.create({
        title: request.title.trim()
      });

      return this.createSuccessResponse(todo, 'Todo created successfully');
    } catch (error) {
      return this.createErrorResponse('Failed to create todo', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Update an existing todo
   */
  async updateTodo(id: number, request: UpdateTodoRequest): Promise<ApiResponse<Todo>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return this.createErrorResponse('Invalid todo ID. ID must be a positive integer');
      }

      // Validate request structure
      if (!request || typeof request !== 'object') {
        return this.createErrorResponse('Invalid request format');
      }

      // Check if todo exists
      if (!this.repository.exists(id)) {
        return this.createErrorResponse(`Todo with ID ${id} not found`);
      }

      // Validate title if provided
      if (request.title !== undefined) {
        const titleValidation = this.validateTitle(request.title);
        if (titleValidation) {
          return this.createErrorResponse(titleValidation);
        }
      }

      // Validate completed field if provided
      if (request.completed !== undefined && typeof request.completed !== 'boolean') {
        return this.createErrorResponse('Completed field must be a boolean');
      }

      // Prepare update input
      const updateInput: { title?: string; completed?: boolean } = {};
      if (request.title !== undefined) {
        updateInput.title = request.title.trim();
      }
      if (request.completed !== undefined) {
        updateInput.completed = request.completed;
      }

      // Update todo through repository
      const updatedTodo = this.repository.update(id, updateInput);
      if (!updatedTodo) {
        return this.createErrorResponse(`Todo with ID ${id} not found`);
      }

      return this.createSuccessResponse(updatedTodo, 'Todo updated successfully');
    } catch (error) {
      return this.createErrorResponse('Failed to update todo', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Delete a todo
   */
  async deleteTodo(id: number): Promise<ApiResponse<{}>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return this.createErrorResponse('Invalid todo ID. ID must be a positive integer');
      }

      // Check if todo exists
      if (!this.repository.exists(id)) {
        return this.createErrorResponse(`Todo with ID ${id} not found`);
      }

      // Delete todo through repository
      const deleted = this.repository.delete(id);
      if (!deleted) {
        return this.createErrorResponse(`Failed to delete todo with ID ${id}`);
      }

      return this.createSuccessResponse({}, 'Todo deleted successfully');
    } catch (error) {
      return this.createErrorResponse('Failed to delete todo', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Toggle todo completion status
   */
  async toggleTodo(id: number): Promise<ApiResponse<Todo>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return this.createErrorResponse('Invalid todo ID. ID must be a positive integer');
      }

      // Get current todo
      const currentTodo = this.repository.findById(id);
      if (!currentTodo) {
        return this.createErrorResponse(`Todo with ID ${id} not found`);
      }

      // Toggle completion status
      const updatedTodo = this.repository.update(id, {
        completed: !currentTodo.completed
      });

      if (!updatedTodo) {
        return this.createErrorResponse(`Failed to toggle todo with ID ${id}`);
      }

      const status = updatedTodo.completed ? 'completed' : 'pending';
      return this.createSuccessResponse(updatedTodo, `Todo marked as ${status}`);
    } catch (error) {
      return this.createErrorResponse('Failed to toggle todo', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Get filtered todos (for future extension)
   */
  async getFilteredTodos(filter: TodoFilter): Promise<ApiResponse<Todo[]>> {
    try {
      // Validate filter structure
      if (!filter || typeof filter !== 'object') {
        return this.createErrorResponse('Invalid filter format');
      }

      // Validate filter fields if provided
      if (filter.completed !== undefined && typeof filter.completed !== 'boolean') {
        return this.createErrorResponse('Filter completed field must be a boolean');
      }

      if (filter.title !== undefined && typeof filter.title !== 'string') {
        return this.createErrorResponse('Filter title field must be a string');
      }

      if (filter.createdAfter !== undefined && !(filter.createdAfter instanceof Date)) {
        return this.createErrorResponse('Filter createdAfter field must be a Date');
      }

      if (filter.createdBefore !== undefined && !(filter.createdBefore instanceof Date)) {
        return this.createErrorResponse('Filter createdBefore field must be a Date');
      }

      const todos = this.repository.getAll(filter);
      return this.createSuccessResponse(todos);
    } catch (error) {
      return this.createErrorResponse('Failed to retrieve filtered todos', error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Get paginated todos (for future extension)
   */
  async getPaginatedTodos(
    params: PaginationParams,
    filter?: TodoFilter
  ): Promise<ApiResponse<{
    todos: Todo[];
    total: number;
    page: number;
    hasMore: boolean;
  }>> {
    try {
      // Validate pagination parameters
      if (!params || typeof params !== 'object') {
        return this.createErrorResponse('Invalid pagination parameters');
      }

      if (!Number.isInteger(params.page) || params.page < 1) {
        return this.createErrorResponse('Page must be a positive integer');
      }

      if (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 100) {
        return this.createErrorResponse('Limit must be a positive integer between 1 and 100');
      }

      // Validate filter if provided
      if (filter) {
        if (typeof filter !== 'object') {
          return this.createErrorResponse('Invalid filter format');
        }

        if (filter.completed !== undefined && typeof filter.completed !== 'boolean') {
          return this.createErrorResponse('Filter completed field must be a boolean');
        }

        if (filter.title !== undefined && typeof filter.title !== 'string') {
          return this.createErrorResponse('Filter title field must be a string');
        }
      }

      const result = this.repository.getPaginated(params, filter);
      
      return this.createSuccessResponse({
        todos: result.todos,
        total: result.total,
        page: params.page,
        hasMore: result.hasMore
      });
    } catch (error) {
      return this.createErrorResponse('Failed to retrieve paginated todos', error instanceof Error ? error.message : 'Unknown error');
    }
  }
}

// Export the implementation
export default TodoServiceImpl;