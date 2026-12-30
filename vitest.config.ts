import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@blueheartsworkshop/editable-text-core': resolve(__dirname, 'packages/core/src/index.ts'),
      '@blueheartsworkshop/canvas-editable-text/react': resolve(__dirname, 'packages/canvas/src/react/index.ts'),
      '@blueheartsworkshop/canvas-editable-text': resolve(__dirname, 'packages/canvas/src/index.ts'),
      'konva-editable-text/react': resolve(__dirname, 'packages/konva/src/react/index.ts'),
      'konva-editable-text': resolve(__dirname, 'packages/konva/src/index.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{ts,tsx}'],
      exclude: ['packages/*/src/**/index.ts', 'packages/*/src/types.ts'],
      reporter: ['text', 'lcov'],
    },
  },
});
