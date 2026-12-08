const { defineConfig, globalIgnores } = require('eslint/config')

const html = require('eslint-plugin-html')
const globals = require('globals')
const prettierRecommended = require('eslint-plugin-prettier/recommended')
const tsPlugin = require('@typescript-eslint/eslint-plugin')

module.exports = defineConfig([
  {
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },

    plugins: {
      html,
    },

    extends: [prettierRecommended],

    rules: {
      'prettier/prettier': [
        'error',
        {
          endOfLine: 'auto',
        },
      ],

      indent: [
        'error',
        2,
        {
          SwitchCase: 1,
        },
      ],

      'space-infix-ops': [
        'error',
        {
          int32Hint: false,
        },
      ],

      'key-spacing': [
        2,
        {
          beforeColon: false,
          afterColon: true,
        },
      ],

      'no-octal': 2,
      'no-redeclare': 2,
      'comma-spacing': 2,
      'no-new-object': 2,
      'arrow-spacing': 2,

      quotes: [
        2,
        'single',
        {
          avoidEscape: true,
          allowTemplateLiterals: true,
        },
      ],
    },
  },
  globalIgnores(['**/public/']),
  {
    files: ['**/*.ts'],
    extends: [tsPlugin.configs['flat/recommended']],
  },
])
