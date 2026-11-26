'use strict';
// Builds the TV package tree in build/app (bundle + static files), or serves a live
// browser preview from the project root with `--serve`.
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'build', 'app');
// Everything the WGT needs besides the bundle. The service and shared code ship as source.
const STATIC = ['config.xml', 'index.html', 'icon.png', 'css', 'service', 'shared'];

function bundleOptions(overrides) {
  return Object.assign({
    entryPoints: [path.join(root, 'js', 'main.jsx')],
    bundle: true,
    format: 'iife',
    target: ['chrome63'], // Tizen 5 TV web engine
    jsx: 'automatic',
    jsxImportSource: 'preact',
    outfile: path.join(outDir, 'app.js'),
    legalComments: 'none',
    logLevel: 'warning'
  }, overrides);
}

function copyStatic() {
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  STATIC.forEach(name => fs.cpSync(path.join(root, name), path.join(outDir, name), { recursive: true }));
}

async function main() {
  if (process.argv.includes('--serve')) {
    // index.html and css come straight from the project; app.js is rebuilt in memory per request.
    const context = await esbuild.context(bundleOptions({ outfile: path.join(root, 'app.js'), sourcemap: 'inline', write: false }));
    const server = await context.serve({ servedir: root, host: '127.0.0.1', port: 8000 });
    console.log('Browser preview (sample data): http://' + server.hosts[0] + ':' + server.port + '/');
    return;
  }
  copyStatic();
  await esbuild.build(bundleOptions({ sourcemap: 'linked' }));
  console.log('Built ' + path.relative(root, outDir));
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message || error);
    process.exit(1);
  });
}

module.exports = { bundleOptions };
