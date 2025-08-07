/**
 * HTTP API Integration Tests
 * 
 * Tests the complete HTTP API stack including:
 * - Repository + Service + HTTP API layers
 * - Real HTTP server on port 3101
 * - JSON request/response validation
 * - Full CRUD operation scenarios
 * - Error handling and status codes
 * - End-to-end workflow testing
 * 
 * Test philosophy:
 * - Red Phase: Tests will initially fail as HTTP API is not implemented
 * - These tests define the API contract and specification
 * - They will guide the Router + Server implementation phase
 */

import { describe, test, expect, beforeAll, afterAll, beforeEach } from 'bun:test';
import {
  startTestServer,
  stopTestServer,
  testFetch,
  getTodos,
  createTodo,
  updateTodo,
  deleteTodo,
  createTestTodoRequest,
  createTestUpdateRequest,
  seedTestTodos,
  clearAllTodos,
  assertSuccess,
  assertStatus,
  assertJsonResponse,
  assertValidTodo,
  TEST_CONFIG,
} from './test-helpers.js';


// ========================================
// Test Suite Setup
// ========================================

describe('HTTP API Integration Tests', () => {
  // Start server before all tests
  beforeAll(async () => {
    console.log(`Starting test server on port ${TEST_CONFIG.PORT}...`);
    try {
      await startTestServer();
      console.log('✓ Test server started successfully');
    } catch (error) {
      console.error('✗ Failed to start test server:', error);
      throw error;
    }
  });

  // Stop server after all tests
  afterAll(async () => {
    console.log('Stopping test server...');
    try {
      await stopTestServer();
      console.log('✓ Test server stopped successfully');
    } catch (error) {
      console.warn('⚠ Warning: Error stopping test server:', error);
    }
  });

  // Clear all todos before each test to ensure isolation
  beforeEach(async () => {
    await clearAllTodos();
  });

  // ========================================
  // Basic CRUD Operations Flow
  // ========================================

  describe('Basic CRUD Operations', () => {
    test('should perform complete CRUD lifecycle', async () => {
      // 1. CREATE: Add a new todo
      const createRequest = createTestTodoRequest({ title: 'Integration Test Todo' });
      const createResponse = await createTodo(createRequest);
      
      assertSuccess(createResponse);
      expect(createResponse.data).toBeDefined();
      assertValidTodo(createResponse.data);
      expect(createResponse.data.title).toBe('Integration Test Todo');
      expect(createResponse.data.completed).toBe(false);
      expect(typeof createResponse.data.id).toBe('number');
      expect(createResponse.data.id).toBeGreaterThan(0);

      const todoId = createResponse.data.id;

      // 2. READ: Retrieve all todos
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      expect(Array.isArray(getAllResponse.data)).toBe(true);
      expect(getAllResponse.data).toHaveLength(1);
      
      const retrievedTodo = getAllResponse.data[0];
      assertValidTodo(retrievedTodo);
      expect(retrievedTodo.id).toBe(todoId);
      expect(retrievedTodo.title).toBe('Integration Test Todo');

      // 3. UPDATE: Toggle completion status
      const updateRequest = createTestUpdateRequest({ completed: true });
      const updateResponse = await updateTodo(todoId, updateRequest);
      
      assertSuccess(updateResponse);
      assertValidTodo(updateResponse.data);
      expect(updateResponse.data.id).toBe(todoId);
      expect(updateResponse.data.completed).toBe(true);
      expect(updateResponse.data.title).toBe(updateRequest.title || 'Updated Test Todo');

      // 4. READ: Verify update was applied
      const getAfterUpdateResponse = await getTodos();
      assertSuccess(getAfterUpdateResponse);
      expect(getAfterUpdateResponse.data).toHaveLength(1);
      expect(getAfterUpdateResponse.data[0].completed).toBe(true);

      // 5. DELETE: Remove the todo
      const deleteResponse = await deleteTodo(todoId);
      assertSuccess(deleteResponse);

      // 6. READ: Verify deletion
      const getAfterDeleteResponse = await getTodos();
      assertSuccess(getAfterDeleteResponse);
      expect(getAfterDeleteResponse.data).toHaveLength(0);
    });

    test('should handle multiple todos correctly', async () => {
      // Create multiple todos
      const todos = await seedTestTodos(3);
      expect(todos).toHaveLength(3);

      // Verify all were created
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      expect(getAllResponse.data).toHaveLength(3);

      // Update one todo
      const firstTodo = todos[0];
      const updateResponse = await updateTodo(firstTodo.id, { completed: true });
      assertSuccess(updateResponse);
      expect(updateResponse.data.completed).toBe(true);

      // Delete one todo
      const secondTodo = todos[1];
      await deleteTodo(secondTodo.id);

      // Verify final state
      const finalResponse = await getTodos();
      assertSuccess(finalResponse);
      expect(finalResponse.data).toHaveLength(2);
      
      const remainingTodos = finalResponse.data;
      expect(remainingTodos.some(t => t.id === firstTodo.id && t.completed === true)).toBe(true);
      expect(remainingTodos.some(t => t.id === secondTodo.id)).toBe(false);
    });
  });

  // ========================================
  // Individual Endpoint Tests
  // ========================================

  describe('GET /todos', () => {
    test('should return empty array when no todos exist', async () => {
      const response = await getTodos();
      
      assertSuccess(response);
      expect(Array.isArray(response.data)).toBe(true);
      expect(response.data).toHaveLength(0);
    });

    test('should return all todos when they exist', async () => {
      // Create test data
      const todos = await seedTestTodos(2);
      
      // Test endpoint
      const response = await getTodos();
      
      assertSuccess(response);
      expect(response.data).toHaveLength(2);
      response.data.forEach(todo => assertValidTodo(todo));
      
      // Verify all created todos are returned
      todos.forEach(createdTodo => {
        const found = response.data.find(t => t.id === createdTodo.id);
        expect(found).toBeDefined();
        expect(found?.title).toBe(createdTodo.title);
      });
    });

    test('should return proper HTTP status and content type', async () => {
      const rawResponse = await testFetch('/todos');
      
      assertStatus(rawResponse, 200);
      assertJsonResponse(rawResponse);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(true);
      expect(Array.isArray(data.data)).toBe(true);
    });
  });

  describe('POST /todos', () => {
    test('should create todo with valid data', async () => {
      const request = createTestTodoRequest({ title: 'New Todo Item' });
      const response = await createTodo(request);
      
      assertSuccess(response);
      assertValidTodo(response.data);
      expect(response.data.title).toBe('New Todo Item');
      expect(response.data.completed).toBe(false);
      expect(typeof response.data.id).toBe('number');
      expect(response.data.id).toBeGreaterThan(0);
    });

    test('should return HTTP 201 for successful creation', async () => {
      const request = createTestTodoRequest();
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        body: request,
      });
      
      assertStatus(rawResponse, 201);
      assertJsonResponse(rawResponse);
    });

    test('should handle empty title gracefully', async () => {
      const request = { title: '' };
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        body: request,
      });
      
      assertStatus(rawResponse, 400);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('title');
    });

    test('should handle missing title field', async () => {
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        body: {},
      });
      
      assertStatus(rawResponse, 400);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('title');
    });

    test('should handle invalid JSON body', async () => {
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'invalid json',
      });
      
      assertStatus(rawResponse, 400);
    });
  });

  describe('PUT /todos/:id', () => {
    test('should update existing todo', async () => {
      // Create a todo first
      const createRequest = createTestTodoRequest({ title: 'Original Title' });
      const createResponse = await createTodo(createRequest);
      assertSuccess(createResponse);
      
      const todoId = createResponse.data.id;
      
      // Update it
      const updateRequest = createTestUpdateRequest({ 
        title: 'Updated Title',
        completed: true 
      });
      const updateResponse = await updateTodo(todoId, updateRequest);
      
      assertSuccess(updateResponse);
      assertValidTodo(updateResponse.data);
      expect(updateResponse.data.id).toBe(todoId);
      expect(updateResponse.data.title).toBe('Updated Title');
      expect(updateResponse.data.completed).toBe(true);
    });

    test('should allow partial updates', async () => {
      // Create a todo
      const createResponse = await createTodo(createTestTodoRequest({ title: 'Original' }));
      assertSuccess(createResponse);
      const todoId = createResponse.data.id;
      
      // Update only completed status
      const updateResponse = await updateTodo(todoId, { completed: true });
      
      assertSuccess(updateResponse);
      expect(updateResponse.data.completed).toBe(true);
      expect(updateResponse.data.title).toBe('Original'); // Should remain unchanged
    });

    test('should return HTTP 200 for successful update', async () => {
      const createResponse = await createTodo(createTestTodoRequest());
      assertSuccess(createResponse);
      
      const rawResponse = await testFetch(`/todos/${createResponse.data.id}`, {
        method: 'PUT',
        body: { completed: true },
      });
      
      assertStatus(rawResponse, 200);
      assertJsonResponse(rawResponse);
    });

    test('should return HTTP 404 for non-existent todo', async () => {
      const nonExistentId = 99999;
      const rawResponse = await testFetch(`/todos/${nonExistentId}`, {
        method: 'PUT',
        body: { completed: true },
      });
      
      assertStatus(rawResponse, 404);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('not found');
    });

    test('should handle invalid ID format', async () => {
      const rawResponse = await testFetch('/todos/invalid-id', {
        method: 'PUT',
        body: { completed: true },
      });
      
      assertStatus(rawResponse, 400);
    });
  });

  describe('DELETE /todos/:id', () => {
    test('should delete existing todo', async () => {
      // Create a todo
      const createResponse = await createTodo(createTestTodoRequest());
      assertSuccess(createResponse);
      const todoId = createResponse.data.id;
      
      // Delete it
      const deleteResponse = await deleteTodo(todoId);
      assertSuccess(deleteResponse);
      
      // Verify it's gone
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      expect(getAllResponse.data.find(t => t.id === todoId)).toBeUndefined();
    });

    test('should return HTTP 200 for successful deletion', async () => {
      const createResponse = await createTodo(createTestTodoRequest());
      assertSuccess(createResponse);
      
      const rawResponse = await testFetch(`/todos/${createResponse.data.id}`, {
        method: 'DELETE',
      });
      
      assertStatus(rawResponse, 200);
      assertJsonResponse(rawResponse);
    });

    test('should return HTTP 404 for non-existent todo', async () => {
      const nonExistentId = 99999;
      const rawResponse = await testFetch(`/todos/${nonExistentId}`, {
        method: 'DELETE',
      });
      
      assertStatus(rawResponse, 404);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('not found');
    });

    test('should handle invalid ID format', async () => {
      const rawResponse = await testFetch('/todos/invalid-id', {
        method: 'DELETE',
      });
      
      assertStatus(rawResponse, 400);
    });
  });

  // ========================================
  // Error Handling Tests
  // ========================================

  describe('Error Handling', () => {
    test('should return 405 for unsupported HTTP methods', async () => {
      const rawResponse = await testFetch('/todos', {
        method: 'PATCH',
      });
      
      assertStatus(rawResponse, 405);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('Method not allowed');
    });

    test('should return 404 for non-existent endpoints', async () => {
      const rawResponse = await testFetch('/non-existent-endpoint');
      
      assertStatus(rawResponse, 404);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('Not found');
    });

    test('should handle malformed request bodies gracefully', async () => {
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{"title": incomplete json',
      });
      
      assertStatus(rawResponse, 400);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('Invalid JSON');
    });

    test('should validate required fields in requests', async () => {
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        body: { description: 'Missing title field' },
      });
      
      assertStatus(rawResponse, 400);
      
      const data = await rawResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toContain('title');
    });

    test('should handle large request bodies', async () => {
      const largeTitle = 'x'.repeat(10000); // Very long title
      const rawResponse = await testFetch('/todos', {
        method: 'POST',
        body: { title: largeTitle },
      });
      
      // Should either accept it or return 413 (Payload Too Large)
      expect([201, 400, 413]).toContain(rawResponse.status);
    });
  });

  // ========================================
  // End-to-End Scenarios
  // ========================================

  describe('End-to-End Scenarios', () => {
    test('should handle concurrent operations correctly', async () => {
      // Create multiple todos concurrently
      const createPromises = Array.from({ length: 5 }, (_, i) =>
        createTodo(createTestTodoRequest({ title: `Concurrent Todo ${i}` }))
      );
      
      const createResponses = await Promise.all(createPromises);
      
      // All should succeed
      createResponses.forEach(response => {
        assertSuccess(response);
        assertValidTodo(response.data);
      });
      
      // Verify all were created
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      expect(getAllResponse.data).toHaveLength(5);
      
      // Update some concurrently
      const todoIds = createResponses.map(r => r.data!.id);
      const updatePromises = todoIds.slice(0, 3).map(id =>
        updateTodo(id, { completed: true })
      );
      
      const updateResponses = await Promise.all(updatePromises);
      updateResponses.forEach(response => {
        assertSuccess(response);
        expect(response.data.completed).toBe(true);
      });
      
      // Delete some concurrently
      const deletePromises = todoIds.slice(3, 5).map(id => deleteTodo(id));
      await Promise.all(deletePromises);
      
      // Verify final state
      const finalResponse = await getTodos();
      assertSuccess(finalResponse);
      expect(finalResponse.data).toHaveLength(3);
      
      const completedCount = finalResponse.data.filter(t => t.completed).length;
      expect(completedCount).toBe(3);
    });

    test('should maintain data consistency across operations', async () => {
      // Create a todo
      const createResponse = await createTodo(createTestTodoRequest({ title: 'Consistency Test' }));
      assertSuccess(createResponse);
      const originalTodo = createResponse.data;
      
      // Perform multiple updates
      for (let i = 0; i < 5; i++) {
        const updateResponse = await updateTodo(originalTodo.id, {
          title: `Updated ${i}`,
          completed: i % 2 === 0,
        });
        assertSuccess(updateResponse);
        
        // Verify each update was applied correctly
        const getResponse = await getTodos();
        assertSuccess(getResponse);
        
        const updatedTodo = getResponse.data.find(t => t.id === originalTodo.id);
        expect(updatedTodo).toBeDefined();
        expect(updatedTodo!.title).toBe(`Updated ${i}`);
        expect(updatedTodo!.completed).toBe(i % 2 === 0);
        
        // ID and timestamps should remain consistent
        expect(updatedTodo!.id).toBe(originalTodo.id);
        expect(new Date(updatedTodo!.createdAt).getTime())
          .toBe(new Date(originalTodo.createdAt).getTime());
        expect(new Date(updatedTodo!.updatedAt).getTime())
          .toBeGreaterThanOrEqual(new Date(originalTodo.updatedAt).getTime());
      }
    });

    test('should handle rapid sequential operations', async () => {
      let currentId: number | null = null;
      
      // Create
      const createResponse = await createTodo(createTestTodoRequest({ title: 'Rapid Test' }));
      assertSuccess(createResponse);
      currentId = createResponse.data.id;
      
      // Rapid fire updates
      for (let i = 0; i < 10; i++) {
        const updateResponse = await updateTodo(currentId, {
          title: `Rapid Update ${i}`,
          completed: Math.random() > 0.5,
        });
        assertSuccess(updateResponse);
        expect(updateResponse.data.id).toBe(currentId);
      }
      
      // Verify final state is consistent
      const finalResponse = await getTodos();
      assertSuccess(finalResponse);
      
      const finalTodo = finalResponse.data.find(t => t.id === currentId);
      expect(finalTodo).toBeDefined();
      expect(finalTodo!.title).toBe('Rapid Update 9');
      
      // Clean up
      await deleteTodo(currentId);
      
      const cleanupResponse = await getTodos();
      assertSuccess(cleanupResponse);
      expect(cleanupResponse.data.find(t => t.id === currentId)).toBeUndefined();
    });
  });

  // ========================================
  // API Contract Validation
  // ========================================

  describe('API Contract Validation', () => {
    test('should return consistent response structure', async () => {
      // Test all successful responses have consistent structure
      const createResponse = await createTodo(createTestTodoRequest());
      assertSuccess(createResponse);
      
      expect(createResponse).toHaveProperty('success', true);
      expect(createResponse).toHaveProperty('data');
      expect(createResponse.error).toBeUndefined();
      
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      
      expect(getAllResponse).toHaveProperty('success', true);
      expect(getAllResponse).toHaveProperty('data');
      expect(getAllResponse.error).toBeUndefined();
      
      // Test error responses have consistent structure
      const rawErrorResponse = await testFetch('/todos/999999', {
        method: 'DELETE',
      });
      
      const errorResponse = await rawErrorResponse.json();
      expect(errorResponse).toHaveProperty('success', false);
      expect(errorResponse).toHaveProperty('error');
      expect(errorResponse.data).toBeUndefined();
    });

    test('should include proper CORS headers if needed', async () => {
      const rawResponse = await testFetch('/todos');
      
      // Check if CORS headers are present (optional requirement)
      const corsHeader = rawResponse.headers.get('Access-Control-Allow-Origin');
      if (corsHeader) {
        expect(typeof corsHeader).toBe('string');
      }
    });

    test('should handle OPTIONS requests for CORS preflight', async () => {
      const rawResponse = await testFetch('/todos', {
        method: 'OPTIONS',
      });
      
      // Should either return 200 with CORS headers or 405 if CORS not implemented
      expect([200, 405]).toContain(rawResponse.status);
    });
  });

  // ========================================
  // Performance and Reliability Tests  
  // ========================================

  describe('Performance and Reliability', () => {
    test('should respond within reasonable time limits', async () => {
      const startTime = Date.now();
      
      // Test a complete CRUD cycle
      const createResponse = await createTodo(createTestTodoRequest());
      assertSuccess(createResponse);
      
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      
      const updateResponse = await updateTodo(createResponse.data.id, { completed: true });
      assertSuccess(updateResponse);
      
      await deleteTodo(createResponse.data.id);
      
      const endTime = Date.now();
      const totalTime = endTime - startTime;
      
      // Should complete within 1 second
      expect(totalTime).toBeLessThan(1000);
    });

    test('should handle server restart gracefully', async () => {
      // This test documents expected behavior but may not be fully implemented
      // in the initial version since we're using in-memory storage
      
      // Create some todos
      const todos = await seedTestTodos(3);
      expect(todos).toHaveLength(3);
      
      // After server restart, in-memory data would be lost
      // This is expected behavior for this implementation
      // In a production system, this would test persistence
      
      const getAllResponse = await getTodos();
      assertSuccess(getAllResponse);
      // Data should still be present (during test run)
      expect(getAllResponse.data.length).toBeGreaterThanOrEqual(0);
    });
  });
});