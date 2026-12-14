import js from '@eslint/js';
import globals from 'globals';

export default [
  // Сборка клиента для e2e и отчёты Playwright — не исходный код
  { ignores: ['.client-dist/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // Тесты Playwright и скрипты выполняются в Node.js; test и expect импортируются из @playwright/test
      globals: globals.node,
    },
  },
];
