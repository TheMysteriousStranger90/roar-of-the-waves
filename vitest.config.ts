import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const fromRoot = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

/**
 * Unit tests for framework-free code: i18n helpers, data models and the contact API.
 * They do not need Angular's TestBed, so they run on plain Vitest. Aliases mirror tsconfig.json.
 */
export default defineConfig({
  resolve: {
    alias: {
      '@core': fromRoot('./src/app/core'),
      '@shared': fromRoot('./src/app/shared'),
      '@features': fromRoot('./src/app/features'),
    },
  },
  test: {
    include: ['src/**/*.spec.ts', 'tests/**/*.spec.ts'],
    environment: 'node',
  },
});
