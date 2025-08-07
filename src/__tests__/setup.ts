/**
 * Test Environment Setup
 * 
 * Configures test environment with:
 * - Global test setup and teardown
 * - Test server lifecycle management
 * - Data cleanup between tests
 * - Environment variable configuration
 * - Mock configurations
 */

import {
  startTestServer,
  stopTestServer,
  clearAllTodos,
  TEST_CONFIG,
} from './test-helpers.js';

// ========================================
// Environment Configuration
// ========================================

/**
 * Configure environment variables for testing
 */
function configureTestEnvironment(): void {
  // Set test-specific environment variables
  process.env.NODE_ENV = 'test';
  process.env.PORT = TEST_CONFIG.PORT.toString();
  
  // Disable console logs during testing unless explicitly enabled
  if (!process.env.TEST_VERBOSE) {
    const originalConsole = console.log;
    const originalWarn = console.warn;
    const originalError = console.error;
    
    console.log = (...args: any[]) => {
      // Only show test-related logs
      if (args[0]?.includes?.('test') || process.env.TEST_DEBUG) {
        originalConsole(...args);
      }
    };
    
    console.warn = (...args: any[]) => {
      if (process.env.TEST_DEBUG) {
        originalWarn(...args);
      }
    };
    
    // Always show errors
    console.error = originalError;
  }
}

/**
 * Global test suite setup
 * Called once before all tests
 */
export async function globalSetup(): Promise<void> {
  console.log('🚀 Starting test environment setup...');
  
  // Configure environment
  configureTestEnvironment();
  
  // Start test server
  try {
    await startTestServer();
    console.log(`✅ Test server started on port ${TEST_CONFIG.PORT}`);
  } catch (error) {
    console.error('❌ Failed to start test server:', error);
    throw error;
  }
  
  // Verify server is responding
  try {
    const response = await fetch(`${TEST_CONFIG.BASE_URL}/health`);
    if (!response.ok) {
      throw new Error(`Health check failed: ${response.status}`);
    }
    console.log('✅ Server health check passed');
  } catch (error) {
    console.warn('⚠️  Health check failed, server might not be fully ready:', error);
  }
  
  console.log('✅ Test environment setup complete');
}

/**
 * Global test suite teardown
 * Called once after all tests
 */
export async function globalTeardown(): Promise<void> {
  console.log('🧹 Starting test environment cleanup...');
  
  try {
    // Clear all test data
    await clearAllTodos();
    console.log('✅ Test data cleared');
    
    // Stop test server
    await stopTestServer();
    console.log('✅ Test server stopped');
  } catch (error) {
    console.error('❌ Error during teardown:', error);
  }
  
  console.log('✅ Test environment cleanup complete');
}

/**
 * Setup run before each test
 * Ensures clean state for each test
 */
export async function beforeEach(): Promise<void> {
  // Clear todos before each test for isolation
  await clearAllTodos();
  
  // Add small delay to ensure cleanup is complete
  await new Promise(resolve => setTimeout(resolve, 10));
}

/**
 * Cleanup run after each test
 * Optional cleanup if needed
 */
export async function afterEach(): Promise<void> {
  // Currently no per-test cleanup needed
  // Could add logging, performance metrics, etc.
}

// ========================================
// Mock Configuration
// ========================================

/**
 * Mock utilities for Bun testing
 */
type MockFunction = {
  (...args: any[]): any;
  mockReturnValue: (value: any) => MockFunction;
  mockImplementation: (fn: (...args: any[]) => any) => MockFunction;
  mockClear: () => void;
};

const mockRegistry = new Map<string, { original: any; mock: MockFunction }>();

/**
 * Create a mock function (Bun-compatible)
 */
export function createMockFunction(implementation?: (...args: any[]) => any): MockFunction {
  const calls: any[][] = [];
  
  const mockFn = ((...args: any[]): any => {
    calls.push(args);
    return implementation?.(...args);
  }) as MockFunction;
  
  mockFn.mockReturnValue = (value: any) => {
    implementation = () => value;
    return mockFn;
  };
  
  mockFn.mockImplementation = (fn: (...args: any[]) => any) => {
    implementation = fn;
    return mockFn;
  };
  
  mockFn.mockClear = () => {
    calls.length = 0;
  };
  
  return mockFn;
}

/**
 * Initialize mocks for testing
 */
export function initializeMocks(): void {
  // Store original Date if not already stored
  if (!mockRegistry.has('Date')) {
    const OriginalDate = Date;
    const mockTimestamp = new OriginalDate('2024-01-01T00:00:00.000Z').getTime();
    
    // Create a constructor that works with new
    const MockDateConstructor = function(this: any, ...args: any[]) {
      if (args.length === 0) {
        return new OriginalDate(mockTimestamp);
      }
      return new OriginalDate(...(args as [string | number, ...number[]]));
    };
    
    // Make it work as both function and constructor
    MockDateConstructor.prototype = OriginalDate.prototype;
    
    // Add static methods
    MockDateConstructor.now = () => mockTimestamp;
    
    // Copy other static methods from original Date
    const staticMethods = ['parse', 'UTC'];
    staticMethods.forEach(method => {
      if (method in OriginalDate) {
        (MockDateConstructor as any)[method] = (OriginalDate as any)[method];
      }
    });
    
    // Replace global Date
    (global as any).Date = MockDateConstructor;
    
    // Store for cleanup
    mockRegistry.set('Date', { 
      original: OriginalDate, 
      mock: MockDateConstructor as any
    });
  }
}

/**
 * Reset all mocks
 */
export function resetMocks(): void {
  // Clear all mock function calls
  for (const { mock } of mockRegistry.values()) {
    if (typeof mock.mockClear === 'function') {
      mock.mockClear();
    }
  }
}

/**
 * Restore all mocks to their original implementations
 */
export function restoreAllMocks(): void {
  // Restore Date
  if (mockRegistry.has('Date')) {
    const { original } = mockRegistry.get('Date')!;
    (global as any).Date = original;
    mockRegistry.delete('Date');
  }
  
  // Clear registry
  mockRegistry.clear();
}

// ========================================
// Test Utilities
// ========================================

/**
 * Wait for server to be ready
 */
export async function waitForServer(maxAttempts: number = 10): Promise<void> {
  let attempts = 0;
  
  while (attempts < maxAttempts) {
    try {
      const response = await fetch(`${TEST_CONFIG.BASE_URL}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(1000),
      });
      
      if (response.ok) {
        return;
      }
    } catch (error) {
      // Server not ready yet
    }
    
    attempts++;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  throw new Error(`Server not ready after ${maxAttempts} attempts`);
}

/**
 * Create isolated test environment
 * Returns cleanup function
 */
export async function createTestEnvironment(): Promise<() => Promise<void>> {
  await beforeEach();
  
  return async () => {
    await afterEach();
  };
}

// ========================================
// Test Configuration Validation
// ========================================

/**
 * Validate test environment is properly configured
 */
export function validateTestEnvironment(): void {
  // Check required environment variables
  const requiredEnvVars = ['NODE_ENV'];
  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
  
  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
  }
  
  // Check if running in test mode
  if (process.env.NODE_ENV !== 'test') {
    console.warn('⚠️  Not running in test environment. NODE_ENV should be "test"');
  }
  
  // Check port availability (basic check)
  if (process.env.PORT && parseInt(process.env.PORT) === 3100) {
    console.warn('⚠️  Using production port 3100. Tests should use port 3101');
  }
}

// ========================================
// Error Handling
// ========================================

/**
 * Handle uncaught errors during testing
 */
export function setupErrorHandling(): void {
  process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    // Don't exit in test environment, just log
  });
  
  process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    // Don't exit in test environment, just log
  });
}

// ========================================
// Performance Monitoring
// ========================================

/**
 * Track test performance metrics
 */
export class TestPerformanceMonitor {
  private startTimes = new Map<string, number>();
  
  startTimer(name: string): void {
    this.startTimes.set(name, performance.now());
  }
  
  endTimer(name: string): number {
    const startTime = this.startTimes.get(name);
    if (!startTime) {
      throw new Error(`Timer "${name}" was not started`);
    }
    
    const duration = performance.now() - startTime;
    this.startTimes.delete(name);
    
    if (process.env.TEST_VERBOSE) {
      console.log(`⏱️  ${name}: ${duration.toFixed(2)}ms`);
    }
    
    return duration;
  }
  
  clear(): void {
    this.startTimes.clear();
  }
}

export const performanceMonitor = new TestPerformanceMonitor();

// ========================================
// Auto Setup (if needed)
// ========================================

// Automatically setup environment when imported
if (process.env.NODE_ENV === 'test') {
  validateTestEnvironment();
  setupErrorHandling();
}

// Export setup functions for manual control
export {
  configureTestEnvironment,
};