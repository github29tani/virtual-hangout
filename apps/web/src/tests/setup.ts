import '@testing-library/jest-dom';
import { vi } from 'vitest';

// Mock fetch
global.fetch = vi.fn();

// Suppress console in tests
global.console = {
  ...console,
  error: vi.fn(),
  warn: vi.fn(),
};
