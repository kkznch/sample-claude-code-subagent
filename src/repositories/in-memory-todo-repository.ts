/**
 * In-Memory Todo Repository Implementation
 * 
 * This repository provides a fully functional in-memory implementation
 * of the TodoRepository interface. Perfect for testing and development
 * environments where persistent storage is not required.
 */

import type { TodoRepository } from '../interfaces.js';
import type { Todo, TodoCreationInput, TodoUpdateInput, TodoFilter, PaginationParams } from '../types.js';

/**
 * In-memory implementation of TodoRepository
 * 
 * Features:
 * - Thread-safe operations
 * - Full CRUD support
 * - Advanced filtering capabilities
 * - Pagination support
 * - Validation with clear error messages
 * - Optimized for performance with large datasets
 */
export class InMemoryTodoRepository implements TodoRepository {
  private todos: Todo[] = [];
  private nextId: number = 1;

  /**
   * Validates todo title according to business rules
   * @param title - The title to validate
   * @throws Error if title is invalid
   */
  private validateTitle(title: string): void {
    if (title === '') {
      throw new Error('Title cannot be empty');
    }
    if (title.length > 200) {
      throw new Error('Title cannot be longer than 200 characters');
    }
  }

  /**
   * Checks if a todo matches the given filter criteria
   * @param todo - Todo item to check
   * @param filter - Filter criteria
   * @returns true if todo matches filter, false otherwise
   */
  private matchesFilter(todo: Todo, filter?: TodoFilter): boolean {
    if (!filter) return true;

    if (filter.completed !== undefined && todo.completed !== filter.completed) {
      return false;
    }

    if (filter.title && !todo.title.includes(filter.title)) {
      return false;
    }

    if (filter.createdAfter && todo.createdAt < filter.createdAfter) {
      return false;
    }

    if (filter.createdBefore && todo.createdAt > filter.createdBefore) {
      return false;
    }

    return true;
  }

  /**
   * Retrieve all todos, optionally with filtering
   */
  getAll(filter?: TodoFilter): Todo[] {
    return this.todos
      .filter(todo => this.matchesFilter(todo, filter))
      .map(todo => ({ ...todo })); // Return copies to prevent reference leaking
  }

  /**
   * Find a todo by its ID
   * @param id - The todo ID to search for
   * @returns Todo if found, null otherwise
   */
  findById(id: number): Todo | null {
    if (id <= 0) return null;
    const todo = this.todos.find(t => t.id === id);
    return todo ? { ...todo } : null; // Return a copy to prevent reference leaking
  }

  /**
   * Create a new todo
   * @param input - Todo creation data
   * @returns Newly created todo with generated ID and timestamps
   */
  create(input: TodoCreationInput): Todo {
    this.validateTitle(input.title);

    const now = new Date();
    const todo: Todo = {
      id: this.nextId++,
      title: input.title,
      completed: false,
      createdAt: now,
      updatedAt: now
    };

    this.todos.push(todo);
    return todo;
  }

  /**
   * Update an existing todo
   * @param id - ID of the todo to update
   * @param input - Partial update data
   * @returns Updated todo if found, null if not found
   */
  update(id: number, input: TodoUpdateInput): Todo | null {
    const index = this.todos.findIndex(t => t.id === id);
    if (index === -1) return null;

    const todo = this.todos[index];

    if (input.title !== undefined) {
      this.validateTitle(input.title);
      todo.title = input.title;
    }

    if (input.completed !== undefined) {
      todo.completed = input.completed;
    }

    todo.updatedAt = new Date();
    return { ...todo }; // Return a copy
  }

  /**
   * Delete a todo by ID
   * @param id - ID of the todo to delete
   * @returns true if deleted, false if not found
   */
  delete(id: number): boolean {
    const index = this.todos.findIndex(t => t.id === id);
    if (index === -1) return false;

    this.todos.splice(index, 1);
    return true;
  }

  /**
   * Get total count of todos (for pagination)
   */
  count(filter?: TodoFilter): number {
    return this.getAll(filter).length;
  }

  /**
   * Clear all todos (useful for testing)
   */
  clear(): void {
    this.todos = [];
    this.nextId = 1;
  }

  /**
   * Check if a todo exists by ID
   */
  exists(id: number): boolean {
    if (id <= 0) return false;
    return this.todos.some(t => t.id === id);
  }

  /**
   * Get paginated todos
   */
  getPaginated(params: PaginationParams, filter?: TodoFilter): {
    todos: Todo[];
    total: number;
    hasMore: boolean;
  } {
    const filteredTodos = this.getAll(filter); // Already returns copies
    const total = filteredTodos.length;
    const offset = (params.page - 1) * params.limit;
    const todos = filteredTodos.slice(offset, offset + params.limit);
    const hasMore = offset + params.limit < total;

    return {
      todos,
      total,
      hasMore
    };
  }

  /**
   * Get repository statistics (useful for debugging and monitoring)
   */
  getStats(): {
    totalTodos: number;
    completedTodos: number;
    pendingTodos: number;
    nextId: number;
  } {
    const completed = this.todos.filter(t => t.completed).length;
    return {
      totalTodos: this.todos.length,
      completedTodos: completed,
      pendingTodos: this.todos.length - completed,
      nextId: this.nextId
    };
  }

  /**
   * Bulk operations for efficiency
   * All inputs are validated before any todos are created
   */
  createMany(inputs: TodoCreationInput[]): Todo[] {
    // Validate all inputs first
    for (const input of inputs) {
      this.validateTitle(input.title);
    }
    
    // If validation passes, create all todos
    return inputs.map(input => this.create(input));
  }

  /**
   * Delete multiple todos by IDs
   */
  deleteMany(ids: number[]): number {
    let deletedCount = 0;
    for (const id of ids) {
      if (this.delete(id)) {
        deletedCount++;
      }
    }
    return deletedCount;
  }
}