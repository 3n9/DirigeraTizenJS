'use strict';
// Syntax/API limits per runtime:
//   service/ + shared/  -> Node 4.4.3 on the TV (shared/ also loads in the UI)
//   js/                 -> Tizen 5 web engine, Chrome 63 (bundled with esbuild + Preact)
//   tests/, scripts/    -> desktop Node (any modern version)
const js = require('@eslint/js');
const esx = require('eslint-plugin-es-x');
const globals = require('globals');
const react = require('eslint-plugin-react');
const reactHooks = require('eslint-plugin-react-hooks');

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
    'no-restricted-properties': [
        'error',
        { object: 'Buffer', property: 'alloc', message: 'Missing on Node 4.4; use the allocBuffer helper.' },
        { object: 'Buffer', property: 'allocUnsafe', message: 'Missing on Node 4.4.' },
        { object: 'Buffer', property: 'from', message: 'Wrong function on Node 4.4; use the bufferFrom helper.' }
    ]
};

module.exports = [
    { ignores: ['build/**', 'node_modules/**', 'app.js'] },
    js.configs.recommended,
    // Optional catch binding needs Chrome 66 / Node 10, so unused catch parameters are expected.
    { rules: { 'no-unused-vars': ['error', { caughtErrors: 'none' }] } },
    // Long text (strings, URLs, SVG paths, regular expressions) may run on; code may not.
    {
        rules: {
            'max-len': [
                'error',
                {
                    code: 130,
                    ignoreUrls: true,
                    ignoreStrings: true,
                    ignoreTemplateLiterals: true,
                    ignoreRegExpLiterals: true
                }
            ]
        }
    },
    {
        files: ['service/**/*.js'],
        plugins: { 'es-x': esx },
        languageOptions: {
            ecmaVersion: 2015,
            sourceType: 'commonjs',
            globals: Object.assign({}, globals.node, tizenGlobals)
        },
        rules: Object.assign({}, esx.configs['flat/restrict-to-es2015'].rules, node4Gaps)
    },
    {
        files: ['shared/**/*.js'],
        plugins: { 'es-x': esx },
        languageOptions: { ecmaVersion: 2015, sourceType: 'commonjs' },
        rules: Object.assign({}, esx.configs['flat/restrict-to-es2015'].rules, node4Gaps)
    },
    // UI: bundled by esbuild for Chrome 63. Syntax is also limited to what Chrome 63 runs natively,
    // so built-ins we cannot polyfill (Array#flat, Object.fromEntries, ...) are caught too.
    {
        files: ['js/**/*.js', 'js/**/*.jsx'],
        plugins: { 'es-x': esx },
        rules: Object.assign({}, esx.configs['flat/restrict-to-es2017'].rules, {
            'es-x/no-rest-spread-properties': 'off', // Chrome 60+
            'es-x/no-async-iteration': 'off', // Chrome 63
            'es-x/no-promise-prototype-finally': 'off' // Chrome 63
        })
    },
    // Plain modules shared with the Node tests are CommonJS; components are ES modules with JSX.
    {
        files: ['js/**/*.js'],
        ignores: ['js/components/**'],
        languageOptions: {
            ecmaVersion: 2018,
            sourceType: 'commonjs',
            globals: Object.assign({}, globals.browser, tizenGlobals)
        }
    },
    {
        // Reads themes/ under Node; the build bundles a generated version instead.
        files: ['js/theme-files.js'],
        languageOptions: { globals: globals.node }
    },
    {
        files: ['js/**/*.jsx', 'js/components/**/*.js'],
        plugins: { react, 'react-hooks': reactHooks },
        // The hook rules work by name, so they apply to preact/hooks too. Only the two classic rules:
        // the React Compiler rules in the plugin's preset assume React and its compiler.
        rules: {
            'react/jsx-uses-vars': 'error',
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'error'
        },
        languageOptions: {
            ecmaVersion: 2018,
            sourceType: 'module',
            parserOptions: { ecmaFeatures: { jsx: true } },
            globals: Object.assign({}, globals.browser, tizenGlobals)
        }
    },
    {
        files: ['tests/**/*.js', 'scripts/**/*.js', 'eslint.config.js'],
        languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: globals.node }
    }
];
