import baseConfig from '@oneiros/config/eslint.base.mjs';

export default [
  ...baseConfig,
  {
    rules: {
      // NestJS constructor DI relies on emitDecoratorMetadata, which needs
      // runtime class imports rather than `import type`.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];
