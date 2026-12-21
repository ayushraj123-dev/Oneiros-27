import baseConfig from '@oneiros/config/eslint.base.mjs';

export default [
  ...baseConfig,
  {
    ignores: ['apps/**', 'packages/**'],
  },
];
