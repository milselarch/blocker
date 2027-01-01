// eslint.config.mjs
import js from '@eslint/js'
import globals from 'globals'
import pluginVue from 'eslint-plugin-vue'
import tseslint from 'typescript-eslint'

export default [
  // global ignores (replaces .eslintignore)
  {
    ignores: [
      'dist/**',
      'build/**',
      'built-packages/**',
      'test/unit/coverage/**',
      '**/*.min.js'
    ]
  },

  js.configs.recommended,

  // TS rules for .ts ...
  ...tseslint.configs.recommended,

  // Vue 3 SFC support: vue-eslint-parser parses <template> + <script setup>,
  // so template references count as usages of script-setup bindings
  ...pluginVue.configs['flat/essential'],

  // ... and the same TS rules inside <script setup lang="ts">
  ...tseslint.configs.recommended.map((c) => ({ ...c, files: ['**/*.vue'] })),

  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        // this is what makes lang="ts" work inside SFCs
        parser: tseslint.parser,
        ecmaVersion: 'latest',
        sourceType: 'module'
      }
    }
  },

  {
    files: ['src/renderer/**/*.{ts,vue}'],
    languageOptions: {
      globals: { ...globals.browser, __static: 'readonly' }
    }
  },

  {
    files: ['src/main/**/*.ts', 'src/preload/**/*.ts', '.electron-vue/**/*.js'],
    languageOptions: {
      globals: { ...globals.node, __static: 'readonly' }
    }
  },

  {
    // ports test/.eslintrc -> env.mocha + those custom globals
    files: ['test/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.mocha,
        assert: 'readonly',
        expect: 'readonly',
        should: 'readonly',
        __static: 'readonly'
      }
    }
  },

  {
    rules: {
      // the TS-aware rule owns this; the base rule would double-report
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_'
      }],
      '@typescript-eslint/no-explicit-any': 'warn'
    }
  }
]