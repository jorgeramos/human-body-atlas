import { defineConfig } from 'vitest/config';

/**
 * Coverage policy: 100% on all *pure* code — the data model, content, and logic
 * (anything under model/, content/, logic/). Rendering (render/) and DOM (ui/)
 * code is verified visually in the browser (see the body-builder skill).
 */
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['src/**/model/**/*.ts', 'src/**/content/**/*.ts', 'src/**/logic/**/*.ts'],
      exclude: ['src/**/model/types.ts'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
