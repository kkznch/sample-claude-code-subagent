/**
 * TodoRepository TDD Test Suite
 * 
 * This test suite follows TDD principles with comprehensive test coverage
 * for all repository operations including edge cases and error handling.
 */

import { test, expect, describe, beforeEach } from 'bun:test';
import type { TodoRepository } from '../interfaces.js';
import type { Todo, TodoCreationInput, TodoUpdateInput, TodoFilter, PaginationParams } from '../types.js';
import { MemoryTodoRepository } from '../todo-repository.js';

describe('TodoRepository', () => {
  let repository: MemoryTodoRepository;

  beforeEach(() => {
    repository = new MemoryTodoRepository();
  });

  describe('create()', () => {
    test('should create a new todo with generated ID and timestamps', () => {
      const input: TodoCreationInput = { title: 'Test Todo' };
      const created = repository.create(input);

      expect(created.id).toBeGreaterThan(0);
      expect(created.title).toBe('Test Todo');
      expect(created.completed).toBe(false);
      expect(created.createdAt).toBeInstanceOf(Date);
      expect(created.updatedAt).toBeInstanceOf(Date);
      expect(created.createdAt.getTime()).toBeLessThanOrEqual(Date.now());
      expect(created.updatedAt.getTime()).toBeLessThanOrEqual(Date.now());
    });

    test('should create multiple todos with unique IDs', () => {
      const todo1 = repository.create({ title: 'First Todo' });
      const todo2 = repository.create({ title: 'Second Todo' });

      expect(todo1.id).not.toBe(todo2.id);
      expect(todo1.id).toBeGreaterThan(0);
      expect(todo2.id).toBeGreaterThan(0);
    });

    test('should throw error for empty title', () => {
      expect(() => {
        repository.create({ title: '' });
      }).toThrow('Title cannot be empty');
    });

    test('should throw error for title longer than 200 characters', () => {
      const longTitle = 'a'.repeat(201);
      expect(() => {
        repository.create({ title: longTitle });
      }).toThrow('Title cannot be longer than 200 characters');
    });
  });

  describe('findById()', () => {
    test('should return todo when found', () => {
      const created = repository.create({ title: 'Test Todo' });
      const found = repository.findById(created.id);

      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
      expect(found!.title).toBe('Test Todo');
    });

    test('should return null when todo not found', () => {
      const found = repository.findById(999);
      expect(found).toBeNull();
    });

    test('should return null for negative ID', () => {
      const found = repository.findById(-1);
      expect(found).toBeNull();
    });

    test('should return null for zero ID', () => {
      const found = repository.findById(0);
      expect(found).toBeNull();
    });
  });

  describe('getAll()', () => {
    test('should return empty array when no todos', () => {
      const todos = repository.getAll();
      expect(todos).toEqual([]);
    });

    test('should return all todos when no filter', () => {
      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });

      const todos = repository.getAll();
      expect(todos).toHaveLength(2);
      expect(todos.some(t => t.id === todo1.id && t.title === todo1.title)).toBe(true);
      expect(todos.some(t => t.id === todo2.id && t.title === todo2.title)).toBe(true);
    });

    test('should filter by completed status', () => {
      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });
      repository.update(todo1.id, { completed: true });

      const completedTodos = repository.getAll({ completed: true });
      expect(completedTodos).toHaveLength(1);
      expect(completedTodos[0].id).toBe(todo1.id);

      const pendingTodos = repository.getAll({ completed: false });
      expect(pendingTodos).toHaveLength(1);
      expect(pendingTodos[0].id).toBe(todo2.id);
    });

    test('should filter by title (partial match)', () => {
      repository.create({ title: 'Buy groceries' });
      repository.create({ title: 'Buy books' });
      repository.create({ title: 'Sell car' });

      const buyTodos = repository.getAll({ title: 'Buy' });
      expect(buyTodos).toHaveLength(2);
      expect(buyTodos.every(todo => todo.title.includes('Buy'))).toBe(true);
    });

    test('should filter by creation date range', () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      repository.create({ title: 'Today Todo' });

      const todayTodos = repository.getAll({
        createdAfter: yesterday,
        createdBefore: tomorrow
      });
      expect(todayTodos).toHaveLength(1);
    });
  });

  describe('update()', () => {
    test('should update existing todo and return updated todo', async () => {
      const created = repository.create({ title: 'Original Title' });
      const originalUpdatedAt = created.updatedAt;

      // Wait a bit to ensure updatedAt changes
      await new Promise(resolve => setTimeout(resolve, 1));

      const updated = repository.update(created.id, {
        title: 'Updated Title',
        completed: true
      });

      expect(updated).not.toBeNull();
      expect(updated!.id).toBe(created.id);
      expect(updated!.title).toBe('Updated Title');
      expect(updated!.completed).toBe(true);
      expect(updated!.createdAt).toEqual(created.createdAt);
      expect(updated!.updatedAt.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
    });

    test('should update only specified fields', () => {
      const created = repository.create({ title: 'Original Title' });
      const updated = repository.update(created.id, { completed: true });

      expect(updated!.title).toBe('Original Title');
      expect(updated!.completed).toBe(true);
    });

    test('should return null when todo not found', () => {
      const result = repository.update(999, { title: 'New Title' });
      expect(result).toBeNull();
    });

    test('should throw error for empty title', () => {
      const created = repository.create({ title: 'Original Title' });
      expect(() => {
        repository.update(created.id, { title: '' });
      }).toThrow('Title cannot be empty');
    });

    test('should throw error for title longer than 200 characters', () => {
      const created = repository.create({ title: 'Original Title' });
      const longTitle = 'a'.repeat(201);
      expect(() => {
        repository.update(created.id, { title: longTitle });
      }).toThrow('Title cannot be longer than 200 characters');
    });
  });

  describe('delete()', () => {
    test('should delete existing todo and return true', () => {
      const created = repository.create({ title: 'To Delete' });
      const result = repository.delete(created.id);

      expect(result).toBe(true);
      expect(repository.findById(created.id)).toBeNull();
      expect(repository.getAll()).toHaveLength(0);
    });

    test('should return false when todo not found', () => {
      const result = repository.delete(999);
      expect(result).toBe(false);
    });

    test('should not affect other todos when deleting', () => {
      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });
      
      const result = repository.delete(todo1.id);

      expect(result).toBe(true);
      expect(repository.findById(todo1.id)).toBeNull();
      expect(repository.findById(todo2.id)).not.toBeNull();
      expect(repository.getAll()).toHaveLength(1);
    });
  });

  describe('count()', () => {
    test('should return 0 when no todos', () => {
      const count = repository.count();
      expect(count).toBe(0);
    });

    test('should return total count when no filter', () => {
      repository.create({ title: 'Todo 1' });
      repository.create({ title: 'Todo 2' });

      const count = repository.count();
      expect(count).toBe(2);
    });

    test('should return filtered count', () => {
      const todo1 = repository.create({ title: 'Todo 1' });
      repository.create({ title: 'Todo 2' });
      repository.update(todo1.id, { completed: true });

      const completedCount = repository.count({ completed: true });
      const pendingCount = repository.count({ completed: false });

      expect(completedCount).toBe(1);
      expect(pendingCount).toBe(1);
    });
  });

  describe('clear()', () => {
    test('should remove all todos', () => {
      repository.create({ title: 'Todo 1' });
      repository.create({ title: 'Todo 2' });

      expect(repository.getAll()).toHaveLength(2);

      repository.clear();

      expect(repository.getAll()).toHaveLength(0);
      expect(repository.count()).toBe(0);
    });

    test('should reset ID counter after clear', () => {
      repository.create({ title: 'Todo 1' });
      repository.clear();

      const newTodo = repository.create({ title: 'New Todo' });
      expect(newTodo.id).toBe(1);
    });
  });

  describe('exists()', () => {
    test('should return true for existing todo', () => {
      const created = repository.create({ title: 'Test Todo' });
      const exists = repository.exists(created.id);

      expect(exists).toBe(true);
    });

    test('should return false for non-existing todo', () => {
      const exists = repository.exists(999);
      expect(exists).toBe(false);
    });

    test('should return false for negative ID', () => {
      const exists = repository.exists(-1);
      expect(exists).toBe(false);
    });

    test('should return false after deletion', () => {
      const created = repository.create({ title: 'Test Todo' });
      repository.delete(created.id);

      const exists = repository.exists(created.id);
      expect(exists).toBe(false);
    });
  });

  describe('getPaginated()', () => {
    test('should return paginated results', () => {
      // Create 5 todos
      for (let i = 1; i <= 5; i++) {
        repository.create({ title: `Todo ${i}` });
      }

      const result = repository.getPaginated({ page: 1, limit: 2 });

      expect(result.todos).toHaveLength(2);
      expect(result.total).toBe(5);
      expect(result.hasMore).toBe(true);
    });

    test('should return correct page with offset', () => {
      // Create 5 todos
      for (let i = 1; i <= 5; i++) {
        repository.create({ title: `Todo ${i}` });
      }

      const result = repository.getPaginated({ page: 3, limit: 2 });

      expect(result.todos).toHaveLength(1); // Only 1 item on page 3
      expect(result.total).toBe(5);
      expect(result.hasMore).toBe(false);
    });

    test('should work with filters', () => {
      repository.create({ title: 'Buy groceries' });
      repository.create({ title: 'Buy books' });
      repository.create({ title: 'Sell car' });

      const result = repository.getPaginated(
        { page: 1, limit: 10 },
        { title: 'Buy' }
      );

      expect(result.todos).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.hasMore).toBe(false);
    });

    test('should return empty results for page beyond range', () => {
      repository.create({ title: 'Todo 1' });

      const result = repository.getPaginated({ page: 10, limit: 2 });

      expect(result.todos).toHaveLength(0);
      expect(result.total).toBe(1);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Edge cases and error handling', () => {
    test('should handle concurrent operations safely', () => {
      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });

      // Simulate concurrent updates
      repository.update(todo1.id, { completed: true });
      repository.update(todo2.id, { title: 'Updated Todo 2' });

      const found1 = repository.findById(todo1.id);
      const found2 = repository.findById(todo2.id);

      expect(found1!.completed).toBe(true);
      expect(found2!.title).toBe('Updated Todo 2');
    });

    test('should maintain data integrity after multiple operations', () => {
      // Create, update, delete sequence
      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });
      const todo3 = repository.create({ title: 'Todo 3' });

      repository.update(todo1.id, { completed: true });
      repository.delete(todo2.id);

      const remaining = repository.getAll();
      expect(remaining).toHaveLength(2);
      expect(remaining.find(t => t.id === todo1.id)!.completed).toBe(true);
      expect(remaining.find(t => t.id === todo2.id)).toBeUndefined();
      expect(remaining.find(t => t.id === todo3.id)).toBeDefined();
    });

    test('should handle large datasets efficiently', () => {
      // Create 1000 todos
      const startTime = Date.now();
      for (let i = 1; i <= 1000; i++) {
        repository.create({ title: `Todo ${i}` });
      }
      const endTime = Date.now();

      // Should complete within reasonable time (< 1 second)
      expect(endTime - startTime).toBeLessThan(1000);
      expect(repository.count()).toBe(1000);

      // Search should still be fast
      const searchStart = Date.now();
      const found = repository.getAll({ title: 'Todo 500' });
      const searchEnd = Date.now();

      expect(searchEnd - searchStart).toBeLessThan(100);
      expect(found).toHaveLength(1);
    });
  });

  describe('Extended methods (InMemoryTodoRepository specific)', () => {
    test('getStats() should return correct statistics', () => {
      const stats1 = repository.getStats();
      expect(stats1.totalTodos).toBe(0);
      expect(stats1.completedTodos).toBe(0);
      expect(stats1.pendingTodos).toBe(0);
      expect(stats1.nextId).toBe(1);

      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });
      repository.update(todo1.id, { completed: true });

      const stats2 = repository.getStats();
      expect(stats2.totalTodos).toBe(2);
      expect(stats2.completedTodos).toBe(1);
      expect(stats2.pendingTodos).toBe(1);
      expect(stats2.nextId).toBe(3);
    });

    test('createMany() should create multiple todos efficiently', () => {
      const inputs = [
        { title: 'Todo 1' },
        { title: 'Todo 2' },
        { title: 'Todo 3' }
      ];

      const created = repository.createMany(inputs);

      expect(created).toHaveLength(3);
      expect(created.map(t => t.title)).toEqual(['Todo 1', 'Todo 2', 'Todo 3']);
      expect(new Set(created.map(t => t.id)).size).toBe(3); // All IDs are unique
      expect(repository.count()).toBe(3);
    });

    test('deleteMany() should delete multiple todos and return count', () => {
      const todo1 = repository.create({ title: 'Todo 1' });
      const todo2 = repository.create({ title: 'Todo 2' });
      const todo3 = repository.create({ title: 'Todo 3' });

      const deletedCount = repository.deleteMany([todo1.id, todo3.id, 999]); // 999 doesn't exist

      expect(deletedCount).toBe(2); // Only 2 were actually deleted
      expect(repository.count()).toBe(1);
      expect(repository.findById(todo2.id)).not.toBeNull();
      expect(repository.findById(todo1.id)).toBeNull();
      expect(repository.findById(todo3.id)).toBeNull();
    });

    test('createMany() should validate all inputs before creating any', () => {
      const inputs = [
        { title: 'Valid Todo' },
        { title: '' }, // Invalid
        { title: 'Another Valid Todo' }
      ];

      expect(() => {
        repository.createMany(inputs);
      }).toThrow('Title cannot be empty');

      // Should not create any todos if validation fails
      expect(repository.count()).toBe(0);
    });

    test('should handle edge case with empty deleteMany array', () => {
      repository.create({ title: 'Todo 1' });
      const deletedCount = repository.deleteMany([]);

      expect(deletedCount).toBe(0);
      expect(repository.count()).toBe(1);
    });
  });

  describe('Repository interface compliance', () => {
    test('should be instance of TodoRepository interface', () => {
      // Type check - repository should implement all TodoRepository methods
      const repo: TodoRepository = repository;
      
      expect(typeof repo.getAll).toBe('function');
      expect(typeof repo.findById).toBe('function');
      expect(typeof repo.create).toBe('function');
      expect(typeof repo.update).toBe('function');
      expect(typeof repo.delete).toBe('function');
      expect(typeof repo.count).toBe('function');
      expect(typeof repo.clear).toBe('function');
      expect(typeof repo.exists).toBe('function');
      expect(typeof repo.getPaginated).toBe('function');
    });

    test('should handle interface method signatures correctly', () => {
      // Test that all methods work with exact interface signatures
      const created = repository.create({ title: 'Test' });
      const found = repository.findById(created.id);
      const updated = repository.update(created.id, { completed: true });
      const deleted = repository.delete(created.id);
      const count = repository.count();
      const exists = repository.exists(999);
      const all = repository.getAll({ completed: false });
      const paginated = repository.getPaginated({ page: 1, limit: 10 });

      // Type assertions to ensure correct return types
      expect(found?.id).toBeTypeOf('number');
      expect(updated?.completed).toBeTypeOf('boolean');
      expect(deleted).toBeTypeOf('boolean');
      expect(count).toBeTypeOf('number');
      expect(exists).toBeTypeOf('boolean');
      expect(Array.isArray(all)).toBe(true);
      expect(paginated.todos).toBeDefined();
      expect(paginated.total).toBeTypeOf('number');
      expect(paginated.hasMore).toBeTypeOf('boolean');
    });
  });

  describe('Memory safety and performance', () => {
    test('should not leak references when returning todos', () => {
      const created = repository.create({ title: 'Test Todo' });
      const found = repository.findById(created.id);
      
      // Modifying returned object should not affect stored object
      found!.title = 'Modified Title';
      
      const foundAgain = repository.findById(created.id);
      expect(foundAgain!.title).toBe('Test Todo'); // Should remain unchanged
    });

    test('should handle rapid sequential operations without corruption', () => {
      const operations = Array.from({ length: 100 }, (_, i) => i);
      
      // Create 100 todos rapidly
      const created = operations.map(i => 
        repository.create({ title: `Todo ${i}` })
      );
      
      expect(repository.count()).toBe(100);
      expect(new Set(created.map(t => t.id)).size).toBe(100); // All unique IDs
      
      // Update half of them
      operations.slice(0, 50).forEach(i => {
        repository.update(created[i].id, { completed: true });
      });
      
      expect(repository.count({ completed: true })).toBe(50);
      expect(repository.count({ completed: false })).toBe(50);
      
      // Delete every other one
      operations.filter(i => i % 2 === 0).forEach(i => {
        repository.delete(created[i].id);
      });
      
      expect(repository.count()).toBe(50);
    });
  });
});