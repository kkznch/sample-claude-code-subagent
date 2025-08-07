/**
 * TodoService TDD Test Suite
 * 
 * Comprehensive test suite for Todo service layer implementing TDD principles.
 * Tests business logic, validation, error handling, and ApiResponse formatting.
 * Includes both mocked repository tests and integration tests.
 */

import { test, expect, describe, beforeEach, mock } from 'bun:test';
import type { TodoService, TodoRepository } from '../interfaces.js';
import type { 
  Todo, 
  CreateTodoRequest, 
  UpdateTodoRequest, 
  ApiResponse, 
  TodoFilter, 
  PaginationParams 
} from '../types.js';
import { MemoryTodoRepository } from '../todo-repository.js';

// Mock repository class for isolated service testing
class MockTodoRepository implements TodoRepository {
  getAll = mock(() => [] as Todo[]);
  findById = mock(() => null as Todo | null);
  create = mock(() => ({} as Todo));
  update = mock(() => null as Todo | null);
  delete = mock(() => false);
  count = mock(() => 0);
  clear = mock(() => void 0);
  exists = mock(() => false);
  getPaginated = mock(() => ({
    todos: [] as Todo[],
    total: 0,
    hasMore: false
  }));
}

// Service implementation to test (will be implemented during TDD)
class TodoServiceImpl implements TodoService {
  constructor(private repository: TodoRepository) {}

  async getTodos(): Promise<ApiResponse<Todo[]>> {
    try {
      const todos = this.repository.getAll();
      return {
        success: true,
        data: todos,
        message: 'Todos retrieved successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to retrieve todos'
      };
    }
  }

  async getTodoById(id: number): Promise<ApiResponse<Todo>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return {
          success: false,
          error: 'Invalid ID: must be a positive integer'
        };
      }

      const todo = this.repository.findById(id);
      if (!todo) {
        return {
          success: false,
          error: `Todo with ID ${id} not found`
        };
      }

      return {
        success: true,
        data: todo,
        message: 'Todo retrieved successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to retrieve todo'
      };
    }
  }

  async createTodo(request: CreateTodoRequest): Promise<ApiResponse<Todo>> {
    try {
      // Validate request
      const validation = this.validateCreateTodoRequest(request);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error
        };
      }

      const todo = this.repository.create({ title: request.title });
      return {
        success: true,
        data: todo,
        message: 'Todo created successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create todo'
      };
    }
  }

  async updateTodo(id: number, request: UpdateTodoRequest): Promise<ApiResponse<Todo>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return {
          success: false,
          error: 'Invalid ID: must be a positive integer'
        };
      }

      // Validate request
      const validation = this.validateUpdateTodoRequest(request);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error
        };
      }

      // Check if todo exists
      if (!this.repository.exists(id)) {
        return {
          success: false,
          error: `Todo with ID ${id} not found`
        };
      }

      const updatedTodo = this.repository.update(id, {
        title: request.title,
        completed: request.completed
      });

      if (!updatedTodo) {
        return {
          success: false,
          error: `Failed to update todo with ID ${id}`
        };
      }

      return {
        success: true,
        data: updatedTodo,
        message: 'Todo updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update todo'
      };
    }
  }

  async deleteTodo(id: number): Promise<ApiResponse<{}>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return {
          success: false,
          error: 'Invalid ID: must be a positive integer'
        };
      }

      // Check if todo exists
      if (!this.repository.exists(id)) {
        return {
          success: false,
          error: `Todo with ID ${id} not found`
        };
      }

      const deleted = this.repository.delete(id);
      if (!deleted) {
        return {
          success: false,
          error: `Failed to delete todo with ID ${id}`
        };
      }

      return {
        success: true,
        data: {},
        message: 'Todo deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete todo'
      };
    }
  }

  async toggleTodo(id: number): Promise<ApiResponse<Todo>> {
    try {
      // Validate ID
      if (!Number.isInteger(id) || id <= 0) {
        return {
          success: false,
          error: 'Invalid ID: must be a positive integer'
        };
      }

      // Get current todo to toggle its completed status
      const currentTodo = this.repository.findById(id);
      if (!currentTodo) {
        return {
          success: false,
          error: `Todo with ID ${id} not found`
        };
      }

      const updatedTodo = this.repository.update(id, {
        completed: !currentTodo.completed
      });

      if (!updatedTodo) {
        return {
          success: false,
          error: `Failed to toggle todo with ID ${id}`
        };
      }

      return {
        success: true,
        data: updatedTodo,
        message: `Todo ${updatedTodo.completed ? 'completed' : 'reopened'} successfully`
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to toggle todo'
      };
    }
  }

  async getFilteredTodos(filter: TodoFilter): Promise<ApiResponse<Todo[]>> {
    try {
      const todos = this.repository.getAll(filter);
      return {
        success: true,
        data: todos,
        message: 'Filtered todos retrieved successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to retrieve filtered todos'
      };
    }
  }

  async getPaginatedTodos(params: PaginationParams, filter?: TodoFilter): Promise<ApiResponse<{
    todos: Todo[];
    total: number;
    page: number;
    hasMore: boolean;
  }>> {
    try {
      // Validate pagination parameters
      if (!Number.isInteger(params.page) || params.page < 1) {
        return {
          success: false,
          error: 'Invalid page: must be a positive integer'
        };
      }

      if (!Number.isInteger(params.limit) || params.limit < 1 || params.limit > 100) {
        return {
          success: false,
          error: 'Invalid limit: must be between 1 and 100'
        };
      }

      const result = this.repository.getPaginated(params, filter);
      
      return {
        success: true,
        data: {
          todos: result.todos,
          total: result.total,
          page: params.page,
          hasMore: result.hasMore
        },
        message: 'Paginated todos retrieved successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to retrieve paginated todos'
      };
    }
  }

  // Private validation methods
  private validateCreateTodoRequest(request: CreateTodoRequest): { success: true } | { success: false; error: string } {
    if (!request || typeof request !== 'object') {
      return { success: false, error: 'Invalid request: must be an object' };
    }

    if (typeof request.title !== 'string') {
      return { success: false, error: 'Invalid title: must be a string' };
    }

    if (request.title.trim() === '') {
      return { success: false, error: 'Title cannot be empty' };
    }

    if (request.title.length > 200) {
      return { success: false, error: 'Title cannot be longer than 200 characters' };
    }

    return { success: true };
  }

  private validateUpdateTodoRequest(request: UpdateTodoRequest): { success: true } | { success: false; error: string } {
    if (!request || typeof request !== 'object') {
      return { success: false, error: 'Invalid request: must be an object' };
    }

    // At least one field must be provided
    if (request.title === undefined && request.completed === undefined) {
      return { success: false, error: 'At least one field (title or completed) must be provided' };
    }

    // Validate title if provided
    if (request.title !== undefined) {
      if (typeof request.title !== 'string') {
        return { success: false, error: 'Invalid title: must be a string' };
      }

      if (request.title.trim() === '') {
        return { success: false, error: 'Title cannot be empty' };
      }

      if (request.title.length > 200) {
        return { success: false, error: 'Title cannot be longer than 200 characters' };
      }
    }

    // Validate completed if provided
    if (request.completed !== undefined && typeof request.completed !== 'boolean') {
      return { success: false, error: 'Invalid completed: must be a boolean' };
    }

    return { success: true };
  }
}

describe('TodoService', () => {
  describe('Unit Tests (Mocked Repository)', () => {
    let mockRepository: MockTodoRepository;
    let service: TodoService;

    beforeEach(() => {
      mockRepository = new MockTodoRepository();
      service = new TodoServiceImpl(mockRepository);
    });

    describe('getTodos()', () => {
      test('should return success response with todos from repository', async () => {
        const mockTodos: Todo[] = [
          {
            id: 1,
            title: 'Test Todo',
            completed: false,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ];
        mockRepository.getAll.mockReturnValue(mockTodos);

        const result = await service.getTodos();

        expect(result.success).toBe(true);
        expect(result.data).toEqual(mockTodos);
        expect(result.message).toBe('Todos retrieved successfully');
        expect(mockRepository.getAll).toHaveBeenCalledTimes(1);
      });

      test('should return error response when repository throws', async () => {
        mockRepository.getAll.mockImplementation(() => {
          throw new Error('Repository error');
        });

        const result = await service.getTodos();

        expect(result.success).toBe(false);
        expect(result.error).toBe('Repository error');
        expect(result.data).toBeUndefined();
      });

      test('should return empty array when no todos exist', async () => {
        mockRepository.getAll.mockReturnValue([]);

        const result = await service.getTodos();

        expect(result.success).toBe(true);
        expect(result.data).toEqual([]);
      });
    });

    describe('getTodoById()', () => {
      test('should return todo when found', async () => {
        const mockTodo: Todo = {
          id: 1,
          title: 'Test Todo',
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        mockRepository.findById.mockReturnValue(mockTodo);

        const result = await service.getTodoById(1);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(mockTodo);
        expect(mockRepository.findById).toHaveBeenCalledWith(1);
      });

      test('should return error when todo not found', async () => {
        mockRepository.findById.mockReturnValue(null);

        const result = await service.getTodoById(1);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Todo with ID 1 not found');
      });

      test('should return error for invalid ID (zero)', async () => {
        const result = await service.getTodoById(0);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid ID: must be a positive integer');
        expect(mockRepository.findById).not.toHaveBeenCalled();
      });

      test('should return error for invalid ID (negative)', async () => {
        const result = await service.getTodoById(-1);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid ID: must be a positive integer');
      });

      test('should return error for invalid ID (non-integer)', async () => {
        const result = await service.getTodoById(1.5);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid ID: must be a positive integer');
      });
    });

    describe('createTodo()', () => {
      test('should create todo successfully with valid request', async () => {
        const request: CreateTodoRequest = { title: 'New Todo' };
        const mockCreatedTodo: Todo = {
          id: 1,
          title: 'New Todo',
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        mockRepository.create.mockReturnValue(mockCreatedTodo);

        const result = await service.createTodo(request);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(mockCreatedTodo);
        expect(result.message).toBe('Todo created successfully');
        expect(mockRepository.create).toHaveBeenCalledWith({ title: 'New Todo' });
      });

      test('should return error for empty title', async () => {
        const request: CreateTodoRequest = { title: '' };

        const result = await service.createTodo(request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Title cannot be empty');
        expect(mockRepository.create).not.toHaveBeenCalled();
      });

      test('should return error for title with only whitespace', async () => {
        const request: CreateTodoRequest = { title: '   ' };

        const result = await service.createTodo(request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Title cannot be empty');
      });

      test('should return error for title longer than 200 characters', async () => {
        const request: CreateTodoRequest = { title: 'a'.repeat(201) };

        const result = await service.createTodo(request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Title cannot be longer than 200 characters');
      });

      test('should return error for invalid request object', async () => {
        const result = await service.createTodo(null as any);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid request: must be an object');
      });

      test('should return error for non-string title', async () => {
        const request = { title: 123 } as any;

        const result = await service.createTodo(request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid title: must be a string');
      });

      test('should handle repository errors during creation', async () => {
        const request: CreateTodoRequest = { title: 'Valid Todo' };
        mockRepository.create.mockImplementation(() => {
          throw new Error('Creation failed');
        });

        const result = await service.createTodo(request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Creation failed');
      });
    });

    describe('updateTodo()', () => {
      test('should update todo successfully', async () => {
        const request: UpdateTodoRequest = { 
          title: 'Updated Todo',
          completed: true 
        };
        const mockUpdatedTodo: Todo = {
          id: 1,
          title: 'Updated Todo',
          completed: true,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        
        mockRepository.exists.mockReturnValue(true);
        mockRepository.update.mockReturnValue(mockUpdatedTodo);

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(mockUpdatedTodo);
        expect(result.message).toBe('Todo updated successfully');
        expect(mockRepository.exists).toHaveBeenCalledWith(1);
        expect(mockRepository.update).toHaveBeenCalledWith(1, {
          title: 'Updated Todo',
          completed: true
        });
      });

      test('should update only title when completed not provided', async () => {
        const request: UpdateTodoRequest = { title: 'Updated Title' };
        const mockUpdatedTodo: Todo = {
          id: 1,
          title: 'Updated Title',
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        mockRepository.exists.mockReturnValue(true);
        mockRepository.update.mockReturnValue(mockUpdatedTodo);

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(true);
        expect(mockRepository.update).toHaveBeenCalledWith(1, {
          title: 'Updated Title',
          completed: undefined
        });
      });

      test('should update only completed when title not provided', async () => {
        const request: UpdateTodoRequest = { completed: true };
        mockRepository.exists.mockReturnValue(true);
        mockRepository.update.mockReturnValue({} as Todo);

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(true);
        expect(mockRepository.update).toHaveBeenCalledWith(1, {
          title: undefined,
          completed: true
        });
      });

      test('should return error when todo not found', async () => {
        const request: UpdateTodoRequest = { title: 'Updated Todo' };
        mockRepository.exists.mockReturnValue(false);

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Todo with ID 1 not found');
        expect(mockRepository.update).not.toHaveBeenCalled();
      });

      test('should return error for invalid ID', async () => {
        const request: UpdateTodoRequest = { title: 'Updated Todo' };

        const result = await service.updateTodo(-1, request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid ID: must be a positive integer');
      });

      test('should return error when no fields provided', async () => {
        const request: UpdateTodoRequest = {};

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('At least one field (title or completed) must be provided');
      });

      test('should return error for empty title', async () => {
        const request: UpdateTodoRequest = { title: '' };

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Title cannot be empty');
      });

      test('should return error for invalid completed type', async () => {
        const request = { completed: 'yes' } as any;

        const result = await service.updateTodo(1, request);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid completed: must be a boolean');
      });
    });

    describe('deleteTodo()', () => {
      test('should delete todo successfully', async () => {
        mockRepository.exists.mockReturnValue(true);
        mockRepository.delete.mockReturnValue(true);

        const result = await service.deleteTodo(1);

        expect(result.success).toBe(true);
        expect(result.data).toEqual({});
        expect(result.message).toBe('Todo deleted successfully');
        expect(mockRepository.exists).toHaveBeenCalledWith(1);
        expect(mockRepository.delete).toHaveBeenCalledWith(1);
      });

      test('should return error when todo not found', async () => {
        mockRepository.exists.mockReturnValue(false);

        const result = await service.deleteTodo(1);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Todo with ID 1 not found');
        expect(mockRepository.delete).not.toHaveBeenCalled();
      });

      test('should return error for invalid ID', async () => {
        const result = await service.deleteTodo(0);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid ID: must be a positive integer');
      });

      test('should handle repository deletion failure', async () => {
        mockRepository.exists.mockReturnValue(true);
        mockRepository.delete.mockReturnValue(false);

        const result = await service.deleteTodo(1);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Failed to delete todo with ID 1');
      });
    });

    describe('toggleTodo()', () => {
      test('should toggle incomplete todo to completed', async () => {
        const currentTodo: Todo = {
          id: 1,
          title: 'Test Todo',
          completed: false,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        const toggledTodo: Todo = { ...currentTodo, completed: true };

        mockRepository.findById.mockReturnValue(currentTodo);
        mockRepository.update.mockReturnValue(toggledTodo);

        const result = await service.toggleTodo(1);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(toggledTodo);
        expect(result.message).toBe('Todo completed successfully');
        expect(mockRepository.update).toHaveBeenCalledWith(1, { completed: true });
      });

      test('should toggle completed todo to incomplete', async () => {
        const currentTodo: Todo = {
          id: 1,
          title: 'Test Todo',
          completed: true,
          createdAt: new Date(),
          updatedAt: new Date()
        };
        const toggledTodo: Todo = { ...currentTodo, completed: false };

        mockRepository.findById.mockReturnValue(currentTodo);
        mockRepository.update.mockReturnValue(toggledTodo);

        const result = await service.toggleTodo(1);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(toggledTodo);
        expect(result.message).toBe('Todo reopened successfully');
        expect(mockRepository.update).toHaveBeenCalledWith(1, { completed: false });
      });

      test('should return error when todo not found', async () => {
        mockRepository.findById.mockReturnValue(null);

        const result = await service.toggleTodo(1);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Todo with ID 1 not found');
        expect(mockRepository.update).not.toHaveBeenCalled();
      });

      test('should return error for invalid ID', async () => {
        const result = await service.toggleTodo(-1);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid ID: must be a positive integer');
      });
    });

    describe('getFilteredTodos()', () => {
      test('should return filtered todos successfully', async () => {
        const filter: TodoFilter = { completed: true };
        const mockTodos: Todo[] = [
          {
            id: 1,
            title: 'Completed Todo',
            completed: true,
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ];
        mockRepository.getAll.mockReturnValue(mockTodos);

        const result = await service.getFilteredTodos(filter);

        expect(result.success).toBe(true);
        expect(result.data).toEqual(mockTodos);
        expect(result.message).toBe('Filtered todos retrieved successfully');
        expect(mockRepository.getAll).toHaveBeenCalledWith(filter);
      });
    });

    describe('getPaginatedTodos()', () => {
      test('should return paginated todos successfully', async () => {
        const params: PaginationParams = { page: 1, limit: 10 };
        const mockResult = {
          todos: [
            {
              id: 1,
              title: 'Test Todo',
              completed: false,
              createdAt: new Date(),
              updatedAt: new Date()
            }
          ],
          total: 1,
          hasMore: false
        };
        mockRepository.getPaginated.mockReturnValue(mockResult);

        const result = await service.getPaginatedTodos(params);

        expect(result.success).toBe(true);
        expect(result.data?.todos).toEqual(mockResult.todos);
        expect(result.data?.total).toBe(1);
        expect(result.data?.page).toBe(1);
        expect(result.data?.hasMore).toBe(false);
        expect(mockRepository.getPaginated).toHaveBeenCalledWith(params, undefined);
      });

      test('should return error for invalid page', async () => {
        const params: PaginationParams = { page: 0, limit: 10 };

        const result = await service.getPaginatedTodos(params);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid page: must be a positive integer');
      });

      test('should return error for invalid limit', async () => {
        const params: PaginationParams = { page: 1, limit: 101 };

        const result = await service.getPaginatedTodos(params);

        expect(result.success).toBe(false);
        expect(result.error).toBe('Invalid limit: must be between 1 and 100');
      });
    });
  });

  describe('Integration Tests (Real Repository)', () => {
    let repository: MemoryTodoRepository;
    let service: TodoService;

    beforeEach(() => {
      repository = new MemoryTodoRepository();
      service = new TodoServiceImpl(repository);
    });

    describe('Full workflow integration', () => {
      test('should handle complete todo lifecycle', async () => {
        // Create a todo
        const createResult = await service.createTodo({ title: 'Integration Test Todo' });
        expect(createResult.success).toBe(true);
        const todoId = createResult.data!.id;

        // Retrieve the todo
        const getResult = await service.getTodoById(todoId);
        expect(getResult.success).toBe(true);
        expect(getResult.data!.title).toBe('Integration Test Todo');
        expect(getResult.data!.completed).toBe(false);

        // Update the todo
        const updateResult = await service.updateTodo(todoId, {
          title: 'Updated Integration Test Todo',
          completed: true
        });
        expect(updateResult.success).toBe(true);
        expect(updateResult.data!.title).toBe('Updated Integration Test Todo');
        expect(updateResult.data!.completed).toBe(true);

        // Toggle the todo
        const toggleResult = await service.toggleTodo(todoId);
        expect(toggleResult.success).toBe(true);
        expect(toggleResult.data!.completed).toBe(false);

        // Delete the todo
        const deleteResult = await service.deleteTodo(todoId);
        expect(deleteResult.success).toBe(true);

        // Verify deletion
        const getDeletedResult = await service.getTodoById(todoId);
        expect(getDeletedResult.success).toBe(false);
        expect(getDeletedResult.error).toBe(`Todo with ID ${todoId} not found`);
      });

      test('should handle filtering and pagination together', async () => {
        // Create multiple todos
        await service.createTodo({ title: 'Todo 1' });
        await service.createTodo({ title: 'Todo 2' });
        await service.createTodo({ title: 'Todo 3' });
        
        // Mark some as completed
        const allTodos = await service.getTodos();
        const firstTodoId = allTodos.data![0].id;
        await service.toggleTodo(firstTodoId);

        // Test filtering
        const completedResult = await service.getFilteredTodos({ completed: true });
        expect(completedResult.success).toBe(true);
        expect(completedResult.data!).toHaveLength(1);

        const pendingResult = await service.getFilteredTodos({ completed: false });
        expect(pendingResult.success).toBe(true);
        expect(pendingResult.data!).toHaveLength(2);

        // Test pagination
        const paginatedResult = await service.getPaginatedTodos({ page: 1, limit: 2 });
        expect(paginatedResult.success).toBe(true);
        expect(paginatedResult.data!.todos).toHaveLength(2);
        expect(paginatedResult.data!.total).toBe(3);
        expect(paginatedResult.data!.hasMore).toBe(true);
      });
    });

    describe('Error handling with real repository', () => {
      test('should handle repository validation errors', async () => {
        // Empty title should be caught by service validation first
        const emptyResult = await service.createTodo({ title: '' });
        expect(emptyResult.success).toBe(false);
        expect(emptyResult.error).toBe('Title cannot be empty');

        // Long title should be caught by service validation
        const longResult = await service.createTodo({ title: 'a'.repeat(201) });
        expect(longResult.success).toBe(false);
        expect(longResult.error).toBe('Title cannot be longer than 200 characters');
      });

      test('should maintain data consistency during concurrent operations', async () => {
        // Create initial todo
        const createResult = await service.createTodo({ title: 'Concurrent Test' });
        const todoId = createResult.data!.id;

        // Simulate concurrent operations
        const togglePromises = [
          service.toggleTodo(todoId),
          service.toggleTodo(todoId),
          service.updateTodo(todoId, { title: 'Updated Title' })
        ];

        const results = await Promise.all(togglePromises);
        
        // All operations should succeed
        results.forEach(result => {
          expect(result.success).toBe(true);
        });

        // Final state should be consistent
        const finalResult = await service.getTodoById(todoId);
        expect(finalResult.success).toBe(true);
        expect(finalResult.data!.title).toBe('Updated Title');
      });
    });
  });

  describe('Edge cases and boundary conditions', () => {
    let service: TodoService;

    beforeEach(() => {
      const repository = new MemoryTodoRepository();
      service = new TodoServiceImpl(repository);
    });

    test('should handle maximum valid title length', async () => {
      const maxTitle = 'a'.repeat(200);
      const result = await service.createTodo({ title: maxTitle });
      
      expect(result.success).toBe(true);
      expect(result.data!.title).toBe(maxTitle);
    });

    test('should handle multiple rapid operations', async () => {
      const promises = Array.from({ length: 100 }, (_, i) => 
        service.createTodo({ title: `Rapid Todo ${i}` })
      );

      const results = await Promise.all(promises);
      
      results.forEach((result, index) => {
        expect(result.success).toBe(true);
        expect(result.data!.title).toBe(`Rapid Todo ${index}`);
      });

      const allTodos = await service.getTodos();
      expect(allTodos.data!).toHaveLength(100);
    });

    test('should handle boundary pagination values', async () => {
      // Create one todo for testing
      await service.createTodo({ title: 'Boundary Test' });

      // Test minimum page and limit
      const minResult = await service.getPaginatedTodos({ page: 1, limit: 1 });
      expect(minResult.success).toBe(true);
      expect(minResult.data!.todos).toHaveLength(1);

      // Test maximum limit
      const maxResult = await service.getPaginatedTodos({ page: 1, limit: 100 });
      expect(maxResult.success).toBe(true);
      
      // Test page beyond range
      const beyondResult = await service.getPaginatedTodos({ page: 100, limit: 10 });
      expect(beyondResult.success).toBe(true);
      expect(beyondResult.data!.todos).toHaveLength(0);
      expect(beyondResult.data!.hasMore).toBe(false);
    });
  });
});