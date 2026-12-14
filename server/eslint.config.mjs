import js from '@eslint/js';
import globals from 'globals';

export default [
  // Отчёт покрытия (npm run test:coverage) — не исходный код
  { ignores: ['coverage/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      // Обработчик ошибок Express обязан принимать 4 параметра, даже если next не нужен: _next
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // describe, test, expect, beforeAll — глобальные переменные Jest
    files: ['tests/**/*.js'],
    languageOptions: { globals: globals.jest },
  },
];
