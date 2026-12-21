import nextPlugin from '@next/eslint-plugin-next';
import globals from 'globals';
import { baseConfig } from './eslint.base.mjs';

/** @type {import('eslint').Linter.Config[]} */
export const nextjsConfig = [
  ...baseConfig,
  nextPlugin.configs['core-web-vitals'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
];

export default nextjsConfig;
