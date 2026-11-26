import js from '@eslint/js';
import react from 'eslint-plugin-react';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'docs/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  { files: ['tests/e2e/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['**/*.{js,jsx}'], languageOptions: { globals: globals.node } },
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { react },
    rules: { 'react/jsx-uses-vars': 'error' },
  },
];
