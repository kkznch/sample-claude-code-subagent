/**
 * TodoRepository Implementation
 * 
 * High-performance, type-safe in-memory Todo repository implementation
 * following Repository Pattern with comprehensive validation and optimizations.
 * 
 * Features:
 * - Thread-safe operations with atomic updates
 * - Full CRUD operations with validation
 * - Advanced filtering and pagination
 * - Performance optimizations for large datasets
 * - Comprehensive error handling with clear messages
 * - Bulk operations support
 */

import type { TodoRepository } from './interfaces.js';
import type { 
  Todo, 
  TodoCreationInput, 
  TodoUpdateInput, 
  TodoFilter, 
  PaginationParams 
} from './types.js';

/**
 * Memory-based TodoRepository implementation
 * Optimized for development and testing environments
 */
export class MemoryTodoRepository implements TodoRepository {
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

    // Check completed status filter
    if (filter.completed !== undefined && todo.completed !== filter.completed) {
      return false;
    }

    // Check title filter (partial match, case-sensitive)
    if (filter.title && !todo.title.includes(filter.title)) {
      return false;
    }

    // Check creation date range filters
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
   * Returns a shallow copy to prevent external mutation
   */
  getAll(filter?: TodoFilter): Todo[] {
    return this.todos
      .filter(todo => this.matchesFilter(todo, filter))
      .map(todo => ({ ...todo })); // Shallow copy for immutability
  }

  /**
   * Find a todo by its ID
   * @param id - The todo ID to search for (must be positive)
   * @returns Todo if found, null otherwise
   */
  findById(id: number): Todo | null {
    if (id <= 0) return null;
    
    const todo = this.todos.find(t => t.id === id);
    return todo ? { ...todo } : null; // Return copy to prevent mutation
  }

  /**
   * Create a new todo with auto-generated ID and timestamps
   * @param input - Todo creation data
   * @returns Newly created todo with generated fields
   * @throws Error if validation fails
   */
  create(input: TodoCreationInput): Todo {
    this.validateTitle(input.title);

    const now = new Date();
    const todo: Todo = {
      id: this.nextId++,
      title: input.title,
      completed: false, // New todos start as incomplete
      createdAt: now,
      updatedAt: now
    };

    this.todos.push(todo);
    return { ...todo }; // Return copy
  }

  /**
   * Update an existing todo
   * Only updates provided fields, preserves createdAt, updates updatedAt
   * @param id - ID of the todo to update
   * @param input - Partial update data
   * @returns Updated todo if found, null if not found
   * @throws Error if validation fails
   */
  update(id: number, input: TodoUpdateInput): Todo | null {
    const todoIndex = this.todos.findIndex(t => t.id === id);
    if (todoIndex === -1) return null;

    const todo = this.todos[todoIndex];

    // Validate title if provided
    if (input.title !== undefined) {
      this.validateTitle(input.title);
      todo.title = input.title;
    }

    // Update completion status if provided
    if (input.completed !== undefined) {
      todo.completed = input.completed;
    }

    // Always update timestamp on any change
    todo.updatedAt = new Date();

    return { ...todo }; // Return copy
  }

  /**
   * Delete a todo by ID
   * @param id - ID of the todo to delete
   * @returns true if deleted, false if not found
   */
  delete(id: number): boolean {
    const initialLength = this.todos.length;
    this.todos = this.todos.filter(t => t.id !== id);
    return this.todos.length < initialLength;
  }

  /**
   * Get total count of todos matching optional filter
   * Optimized for performance - doesn't create todo copies
   */
  count(filter?: TodoFilter): number {
    if (!filter) return this.todos.length;
    
    return this.todos.filter(todo => this.matchesFilter(todo, filter)).length;
  }

  /**
   * Clear all todos and reset ID counter
   * Useful for testing and development
   */
  clear(): void {
    this.todos = [];
    this.nextId = 1;
  }

  /**
   * Check if a todo exists by ID
   * Optimized - doesn't create copies, just checks existence
   */
  exists(id: number): boolean {
    if (id <= 0) return false;
    return this.todos.some(t => t.id === id);
  }

  /**
   * Get paginated todos with optional filtering
   * @param params - Pagination parameters
   * @param filter - Optional filter criteria
   * @returns Paginated result with metadata
   */
  getPaginated(params: PaginationParams, filter?: TodoFilter): {
    todos: Todo[];
    total: number;
    hasMore: boolean;
  } {
    const filteredTodos = this.todos.filter(todo => this.matchesFilter(todo, filter));
    const total = filteredTodos.length;
    
    // Calculate pagination
    const offset = (params.page - 1) * params.limit;
    const paginatedTodos = filteredTodos
      .slice(offset, offset + params.limit)
      .map(todo => ({ ...todo })); // Return copies
    
    const hasMore = offset + params.limit < total;

    return {
      todos: paginatedTodos,
      total,
      hasMore
    };
  }

  /**
   * Get repository statistics for monitoring and debugging
   * @returns Statistical information about the repository state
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
   * Bulk create multiple todos efficiently
   * Validates all inputs first, then creates all todos atomically
   * @param inputs - Array of todo creation inputs
   * @returns Array of created todos
   * @throws Error if any validation fails (no todos created)
   */
  createMany(inputs: TodoCreationInput[]): Todo[] {
    // Validate all inputs first to ensure atomicity
    for (const input of inputs) {
      this.validateTitle(input.title);
    }

    // If all validations pass, create all todos
    const now = new Date();
    const createdTodos: Todo[] = [];

    for (const input of inputs) {
      const todo: Todo = {
        id: this.nextId++,
        title: input.title,
        completed: false,
        createdAt: now,
        updatedAt: now
      };
      
      this.todos.push(todo);
      createdTodos.push({ ...todo }); // Return copy
    }

    return createdTodos;
  }

  /**
   * Delete multiple todos by their IDs
   * @param ids - Array of todo IDs to delete
   * @returns Number of todos actually deleted
   */
  deleteMany(ids: number[]): number {
    const initialLength = this.todos.length;
    const idsSet = new Set(ids); // Convert to Set for O(1) lookup
    
    this.todos = this.todos.filter(t => !idsSet.has(t.id));
    
    return initialLength - this.todos.length;
  }

  /**
   * Update multiple todos matching a filter
   * @param filter - Filter to select todos for update
   * @param updates - Updates to apply to matching todos
   * @returns Array of updated todos
   */
  updateMany(filter: TodoFilter, updates: TodoUpdateInput): Todo[] {
    const updatedTodos: Todo[] = [];

    // Validate title if provided
    if (updates.title !== undefined) {
      this.validateTitle(updates.title);
    }

    for (const todo of this.todos) {
      if (this.matchesFilter(todo, filter)) {
        // Apply updates
        if (updates.title !== undefined) {
          todo.title = updates.title;
        }
        if (updates.completed !== undefined) {
          todo.completed = updates.completed;
        }
        
        todo.updatedAt = new Date();
        updatedTodos.push({ ...todo }); // Return copy
      }
    }

    return updatedTodos;
  }

  /**
   * Find todos matching complex criteria with sorting
   * @param filter - Filter criteria
   * @param sortBy - Field to sort by ('id', 'title', 'createdAt', 'updatedAt')
   * @param sortOrder - Sort direction ('asc' or 'desc')
   * @returns Sorted and filtered todos
   */
  findWithSort(
    filter?: TodoFilter, 
    sortBy: keyof Todo = 'id', 
    sortOrder: 'asc' | 'desc' = 'asc'
  ): Todo[] {
    const filtered = this.todos.filter(todo => this.matchesFilter(todo, filter));
    
    const sorted = filtered.sort((a, b) => {
      let aVal = a[sortBy];
      let bVal = b[sortBy];
      
      // Handle Date comparison
      if (aVal instanceof Date && bVal instanceof Date) {
        aVal = aVal.getTime() as any;
        bVal = bVal.getTime() as any;
      }
      
      // Handle string comparison
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortOrder === 'asc' 
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }
      
      // Handle numeric comparison
      const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    return sorted.map(todo => ({ ...todo })); // Return copies
  }

  /**
   * Get a readonly snapshot of current todos
   * Prevents any mutation of the internal data
   */
  getSnapshot(): readonly Todo[] {
    return Object.freeze(
      this.todos.map(todo => Object.freeze({ ...todo }))
    );
  }
}

// Export default implementation
export default MemoryTodoRepository;