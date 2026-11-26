'use strict';
// Syntax/API limits per runtime:
//   service/ + shared/  -> Node 4.4.3 on the TV (shared/ also loads in the UI)
//   js/                 -> Tizen 5 web engine, Chrome 63
//   tests/, this file   -> desktop Node (any modern version)
const js = require('@eslint/js');
const esx = require('eslint-plugin-es-x');
const globals = require('globals');

const tizenGlobals = { tizen: 'readonly', webapis: 'readonly' };

// ES2015 features that Node 4.4.3 (V8 4.5) lacks or only has behind flags.
const node4Gaps = {
  'es-x/no-destructuring': 'error',
  'es-x/no-default-parameters': 'error',
  'es-x/no-rest-parameters': 'error',
  'es-x/no-spread-elements': 'error',
  'es-x/no-new-target': 'error',
  'es-x/no-proxy': 'error',
  'es-x/no-reflect': 'error',
  'es-x/no-regexp-u-flag': 'error',
  'es-x/no-regexp-y-flag': 'error',
  // let/const/class only work in strict code on Node 4.
  strict: ['error', 'safe'],
  // Node 4.4 has no Buffer.alloc*, and Buffer.from is Uint8Array.from: use the local helpers.
  'no-restricted-properties': ['error',
    { object: 'Buffer', property: 'alloc', message: 'Missing on Node 4.4; use the allocBuffer helper.' },
    { object: 'Buffer', property: 'allocUnsafe', message: 'Missing on Node 4.4.' },
    { object: 'Buffer', property: 'from', message: 'Wrong function on Node 4.4; use the bufferFrom helper.' }]
};

module.exports = [
  { ignores: ['build/**', 'node_modules/**'] },
  js.configs.recommended,
  // Optional catch binding needs Chrome 66 / Node 10, so unused catch parameters are expected.
  { rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }] } },
  {
    files: ['service/**/*.js'],
    plugins: { 'es-x': esx },
    languageOptions: { ecmaVersion: 2015, sourceType: 'commonjs', globals: Object.assign({}, globals.node, tizenGlobals) },
    rules: Object.assign({}, esx.configs['flat/restrict-to-es2015'].rules, node4Gaps)
  },
  {
    files: ['shared/**/*.js'],
    plugins: { 'es-x': esx },
    languageOptions: { ecmaVersion: 2015, sourceType: 'script', globals: { module: 'readonly', require: 'readonly' } },
    rules: Object.assign({}, esx.configs['flat/restrict-to-es2015'].rules, node4Gaps)
  },
  {
    files: ['js/**/*.js'],
    plugins: { 'es-x': esx },
    languageOptions: {
      ecmaVersion: 2018,
      sourceType: 'script',
      globals: Object.assign({}, globals.browser, tizenGlobals, { module: 'readonly', require: 'readonly' })
    },
    rules: Object.assign({}, esx.configs['flat/restrict-to-es2017'].rules, {
      // Chrome 60-63 already support these ES2018 features.
      'es-x/no-rest-spread-properties': 'off',
      'es-x/no-async-iteration': 'off',
      'es-x/no-promise-prototype-finally': 'off'
    })
  },
  {
    files: ['tests/**/*.js', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: globals.node }
  }
];
