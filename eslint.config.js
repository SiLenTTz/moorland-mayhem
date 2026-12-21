// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import eslintConfigPrettier from 'eslint-config-prettier';

const TS_FILES = ['src/**/*.ts', 'tests/**/*.ts', 'vite.config.ts'];
// Core + game logic must stay Phaser-free (deterministic, separately testable).
const PHASER_FREE_FILES = ['src/core/**/*.ts', 'src/game/logic/**/*.ts'];

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: TS_FILES,
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },
  {
    files: PHASER_FREE_FILES,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'phaser',
              message:
                'src/core and src/game/logic must not import Phaser (keep logic pure and testable).',
            },
          ],
        },
      ],
    },
  },
  eslintConfigPrettier,
);
