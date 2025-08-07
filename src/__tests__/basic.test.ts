/**
 * Basic Test Suite
 * 
 * Tests the core functionality and test infrastructure:
 * - Test environment setup
 * - Helper functions
 * - Basic type checking
 * - Mock functionality
 */

import { test, expect, describe, beforeAll, afterAll, beforeEach, afterEach } from "bun:test";
import {
  TEST_CONFIG,
  createTestTodoRequest,
  createTestUpdateRequest,
  generateTestTodos,
  assertValidTodo,
  measureTime,
  waitFor,
} from './test-helpers.js';

import {
  globalSetup,
  globalTeardown,
  beforeEach as setupBeforeEach,
  afterEach as setupAfterEach,
  initializeMocks,
  resetMocks,
  restoreAllMocks,
  performanceMonitor,
} from './setup.js';

import type { Todo, CreateTodoRequest, UpdateTodoRequest } from '../types.js';

// ========================================
// Test Environment Tests
// ========================================

describe('Test Infrastructure', () => {
  beforeAll(async () => {
    // Skip server setup for infrastructure tests
    console.log('Testing infrastructure without server...');
  });

  afterAll(async () => {
    // Cleanup if needed
  });

  test('TEST_CONFIG should have correct values', () => {
    expect(TEST_CONFIG.PORT).toBe(3101);
    expect(TEST_CONFIG.BASE_URL).toBe('http://localhost:3101');
    expect(TEST_CONFIG.TIMEOUT).toBe(5000);
  });

  test('should be running in test environment', () => {
    expect(process.env.NODE_ENV).toBe('test');
  });
});

// ========================================
// Test Data Generation Tests
// ========================================

describe('Test Data Generators', () => {
  test('createTestTodoRequest should generate valid request', () => {
    const request = createTestTodoRequest();
    
    expect(request).toHaveProperty('title');
    expect(typeof request.title).toBe('string');
    expect(request.title.length).toBeGreaterThan(0);
  });

  test('createTestTodoRequest should accept overrides', () => {
    const customTitle = 'Custom Test Todo';
    const request = createTestTodoRequest({ title: customTitle });
    
    expect(request.title).toBe(customTitle);
  });

  test('createTestUpdateRequest should generate valid update request', () => {
    const request = createTestUpdateRequest();
    
    expect(request).toHaveProperty('title');
    expect(request).toHaveProperty('completed');
    expect(typeof request.title).toBe('string');
    expect(typeof request.completed).toBe('boolean');
  });

  test('createTestUpdateRequest should accept partial overrides', () => {
    const request = createTestUpdateRequest({ completed: false });
    
    expect(request.completed).toBe(false);
    expect(request).toHaveProperty('title');
  });

  test('generateTestTodos should create array of requests', () => {
    const count = 5;
    const requests = generateTestTodos(count);
    
    expect(Array.isArray(requests)).toBe(true);
    expect(requests).toHaveLength(count);
    
    requests.forEach((request, index) => {
      expect(request).toHaveProperty('title');
      expect(request.title).toBe(`Test Todo ${index + 1}`);
    });
  });
});

// ========================================
// Assertion Helper Tests
// ========================================

describe('Assertion Helpers', () => {
  test('assertValidTodo should validate correct todo object', () => {
    const validTodo = {
      id: 1,
      title: 'Test Todo',
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(() => assertValidTodo(validTodo)).not.toThrow();
  });

  test('assertValidTodo should reject invalid todo objects', () => {
    const invalidTodos = [
      null,
      undefined,
      {},
      { id: 'string-id' }, // id should be number
      { id: 1, title: '' }, // empty title
      { id: 1, title: 'Test', completed: 'yes' }, // completed should be boolean
      { id: 1, title: 'Test', completed: true }, // missing dates
    ];

    invalidTodos.forEach((todo) => {
      expect(() => assertValidTodo(todo)).toThrow();
    });
  });

  test('assertValidTodo should accept string dates', () => {
    const todoWithStringDates = {
      id: 1,
      title: 'Test Todo',
      completed: false,
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-01T00:00:00.000Z',
    };

    expect(() => assertValidTodo(todoWithStringDates)).not.toThrow();
  });
});

// ========================================
// Performance Helper Tests  
// ========================================

describe('Performance Helpers', () => {
  test('measureTime should measure async function execution', async () => {
    const delay = 100;
    const result = await measureTime(async () => {
      await new Promise(resolve => setTimeout(resolve, delay));
      return 'test-result';
    });

    expect(result.result).toBe('test-result');
    expect(result.timeMs).toBeGreaterThan(delay - 10); // Allow some tolerance
    expect(result.timeMs).toBeLessThan(delay + 50); // But not too much
  });

  test('waitFor should resolve when condition becomes true', async () => {
    let condition = false;
    
    // Set condition to true after a delay
    setTimeout(() => {
      condition = true;
    }, 50);

    await expect(waitFor(() => condition, 1000, 10)).resolves.toBeUndefined();
  });

  test('waitFor should timeout if condition never becomes true', async () => {
    await expect(waitFor(() => false, 100, 10)).rejects.toThrow(/Condition not met within 100ms/);
  });

  test('performanceMonitor should track timers', () => {
    performanceMonitor.startTimer('test-timer');
    
    // Small delay
    const start = performance.now();
    while (performance.now() - start < 10) {
      // Busy wait for precise timing
    }
    
    const duration = performanceMonitor.endTimer('test-timer');
    expect(duration).toBeGreaterThan(5);
    expect(duration).toBeLessThan(50);
  });

  test('performanceMonitor should throw on invalid timer operations', () => {
    expect(() => performanceMonitor.endTimer('non-existent')).toThrow();
  });
});

// ========================================
// Mock System Tests
// ========================================

describe('Mock System', () => {
  afterEach(() => {
    restoreAllMocks();
  });

  test('initializeMocks should mock Date consistently', () => {
    const originalNow = Date.now;
    
    initializeMocks();
    
    const now1 = Date.now();
    const now2 = Date.now();
    
    // Should return consistent timestamp
    expect(now1).toBe(now2);
    expect(now1).toBe(new Date('2024-01-01T00:00:00.000Z').getTime());
    
    restoreAllMocks();
    
    // Should restore original behavior
    expect(Date.now).toBe(originalNow);
  });

  test('mock Date constructor should work consistently', () => {
    initializeMocks();
    
    const date1 = new Date();
    const date2 = new Date();
    
    expect(date1.getTime()).toBe(date2.getTime());
    expect(date1.toISOString()).toBe('2024-01-01T00:00:00.000Z');
  });

  test('resetMocks should clear mock call history', () => {
    initializeMocks();
    
    // Use mocks
    Date.now();
    new Date();
    
    // Reset should not throw
    expect(() => resetMocks()).not.toThrow();
  });
});

// ========================================
// Type Safety Tests
// ========================================

describe('Type Safety', () => {
  test('CreateTodoRequest should have correct type structure', () => {
    const request: CreateTodoRequest = { title: 'Test' };
    
    expect(request).toHaveProperty('title');
    expect(typeof request.title).toBe('string');
  });

  test('UpdateTodoRequest should have optional fields', () => {
    const request1: UpdateTodoRequest = { title: 'Updated' };
    const request2: UpdateTodoRequest = { completed: true };
    const request3: UpdateTodoRequest = { title: 'Updated', completed: false };
    const request4: UpdateTodoRequest = {};

    expect(request1).toHaveProperty('title');
    expect(request2).toHaveProperty('completed');
    expect(request3).toHaveProperty('title');
    expect(request3).toHaveProperty('completed');
    expect(Object.keys(request4)).toHaveLength(0);
  });

  test('Todo type should have all required fields', () => {
    const todo: Todo = {
      id: 1,
      title: 'Test Todo',
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    expect(typeof todo.id).toBe('number');
    expect(typeof todo.title).toBe('string');
    expect(typeof todo.completed).toBe('boolean');
    expect(todo.createdAt instanceof Date).toBe(true);
    expect(todo.updatedAt instanceof Date).toBe(true);
  });
});

// ========================================
// Edge Case Tests
// ========================================

describe('Edge Cases', () => {
  test('should handle empty arrays', () => {
    const todos = generateTestTodos(0);
    expect(todos).toHaveLength(0);
    expect(Array.isArray(todos)).toBe(true);
  });

  test('should handle large numbers', () => {
    const todos = generateTestTodos(1000);
    expect(todos).toHaveLength(1000);
    
    // Check first and last items
    expect(todos[0].title).toBe('Test Todo 1');
    expect(todos[999].title).toBe('Test Todo 1000');
  });

  test('should handle special characters in titles', () => {
    const specialTitle = 'Test ñáñé 汉字 😀 @#$%^&*()';
    const request = createTestTodoRequest({ title: specialTitle });
    
    expect(request.title).toBe(specialTitle);
    expect(() => assertValidTodo({
      id: 1,
      title: specialTitle,
      completed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    })).not.toThrow();
  });

  test('should handle very long titles', () => {
    const longTitle = 'A'.repeat(1000);
    const request = createTestTodoRequest({ title: longTitle });
    
    expect(request.title).toHaveLength(1000);
  });

  test('performance helpers should handle zero delays', async () => {
    const result = await measureTime(async () => {
      return 'immediate';
    });

    expect(result.result).toBe('immediate');
    expect(result.timeMs).toBeGreaterThanOrEqual(0);
    expect(result.timeMs).toBeLessThan(10);
  });
});

console.log('✅ Basic test suite loaded successfully');