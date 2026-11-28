import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'coverage', 'docs', '.claude', '.impeccable', '.agents', '.codex'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'off', // used deliberately after explicit checks
      'no-console': ['error', { allow: ['warn', 'error', 'log'] }],
      eqeqeq: ['error', 'always'],
      // Colour, type and shape come from the design tokens in styles.css, not from inline styles.
      'no-restricted-syntax': ['warn', {
        selector: "JSXAttribute[name.name='style'] Property[key.name=/^(color|background|backgroundColor|fontSize|fontWeight|borderRadius|boxShadow)$/]",
        message: 'Use a class from styles.css instead of an inline colour, type or shape style.',
      }],
    },
  },
  { files: ['src/**/*.test.{ts,tsx}', 'src/**/testing.ts', 'src/**/fixtures.ts'], rules: { '@typescript-eslint/no-unused-expressions': 'off' } },
);
