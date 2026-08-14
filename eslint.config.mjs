// =============================================================================
// eslint.config.mjs — ESLint flat config (ESLint 9+)
// Enforces TypeScript-aware lint rules and defers formatting to Prettier.
// =============================================================================

import eslint from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // Ignore build artifacts and dependencies
  {
    ignores: ['dist/**', 'node_modules/**', 'coverage/**'],
  },

  // Recommended JavaScript rules
  eslint.configs.recommended,

  // Recommended TypeScript rules (type-aware subset comes later when needed)
  ...tseslint.configs.recommended,

  // Project-specific overrides for source files
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Prefer explicit return types on exported functions (helps API contracts)
      '@typescript-eslint/explicit-module-boundary-types': 'warn',
      // Allow underscore-prefixed unused vars (common for intentional omissions)
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },

  // Disable ESLint rules that conflict with Prettier formatting
  eslintConfigPrettier,
);
