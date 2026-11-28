'use strict';
// npm run build    -> build/app (bundle + static files) zipped into build/DirigeraJS.wgt (unsigned;
//                     sign and install it with apps2Samsung-cli)
// npm run preview  -> live browser preview from the project root (sample data)
const esbuild = require('esbuild');
const fs = require('fs');
const http = require('http');
const path = require('path');
const { zipSync } = require('fflate');
const { assertPackageLicenses } = require('./package-licenses.js');
const { readProjectVersion } = require('./version.js');

const root = path.join(__dirname, '..');
const buildDir = path.join(root, 'build');
const outDir = path.join(buildDir, 'app');
const WGT = path.join(buildDir, 'DirigeraJS.wgt');
// Everything the WGT needs besides the bundle. The service and shared code ship as source.
const STATIC = [
    'config.xml',
    'index.html',
    'icon.png',
    'css',
    'service',
    'shared',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'licenses'
];

const PREVIEW_DEBUG = path.join(root, 'js', 'components', 'preview-debug.js');
const ThemeFiles = require('../js/theme-files.js');

// The TV cannot list a folder, so js/theme-files.js is bundled as a require of each family file
// in themes/ plus the list of styles, and the style files (themes/*.css) are bundled into app.css (imported as
// 'theme-styles' by js/main.jsx). Both are read again on every preview rebuild, so a new file
// shows up on reload.
const themeFilesPlugin = {
    name: 'theme-files',
    setup(build) {
        build.onLoad({ filter: /[\\/]js[\\/]theme-files\.js$/ }, () => ({
            contents:
                'module.exports = { load: () => [' +
                ThemeFiles.names()
                    .map(name => 'require(' + JSON.stringify('../themes/' + name) + ')')
                    .join(', ') +
                '], styleNames: () => ' +
                JSON.stringify(ThemeFiles.styleNames()) +
                ' };',
            resolveDir: path.join(root, 'js'),
            loader: 'js',
            watchDirs: [ThemeFiles.DIR]
        }));
        build.onResolve({ filter: /^theme-styles$/ }, () => ({ path: 'theme-styles', namespace: 'theme-styles' }));
        build.onLoad({ filter: /.*/, namespace: 'theme-styles' }, () => ({
            contents: ThemeFiles.styleNames()
                .map(style => '@import ' + JSON.stringify('./' + style + '.css') + ';')
                .join('\n'),
            resolveDir: ThemeFiles.DIR,
            loader: 'css',
            watchDirs: [ThemeFiles.DIR]
        }));
    }
};

function bundleOptions(overrides) {
    return Object.assign(
        {
            entryPoints: [path.join(root, 'js', 'main.jsx')],
            bundle: true,
            format: 'iife',
            target: ['chrome63'], // Tizen 5 TV web engine
            jsx: 'automatic',
            jsxImportSource: 'preact',
            outfile: path.join(outDir, 'app.js'),
            legalComments: 'none',
            logLevel: 'warning',
            plugins: [themeFilesPlugin]
        },
        overrides
    );
}

function copyStatic() {
    fs.rmSync(buildDir, { recursive: true, force: true });
    fs.mkdirSync(outDir, { recursive: true });
    STATIC.forEach(name => fs.cpSync(path.join(root, name), path.join(outDir, name), { recursive: true }));
}

// { 'css/style.css': bytes, ... } with forward-slash paths, as a WGT (zip) expects.
function collectFiles(dir, prefix, files) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(entry => {
        const relative = prefix ? prefix + '/' + entry.name : entry.name;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collectFiles(full, relative, files);
        else files[relative] = fs.readFileSync(full);
    });
    return files;
}

function packageWgt() {
    const files = collectFiles(outDir, '', {});
    assertPackageLicenses(files);
    fs.writeFileSync(WGT, zipSync(files, { level: 9 }));
    console.log('Package: ' + path.relative(root, WGT) + ' (unsigned; sign and install it with apps2Samsung-cli)');
}

async function serve() {
    // index.html and css come straight from the project; app.js is rebuilt in memory per request.
    // The preview also loads Preact's development checks (warnings in the browser console).
    const context = await esbuild.context(
        bundleOptions({
            outfile: path.join(root, 'app.js'),
            sourcemap: 'inline',
            write: false,
            inject: [PREVIEW_DEBUG]
        })
    );
    const esbuildServer = await context.serve({ servedir: root, host: '127.0.0.1', port: 0 });
    // A small front server: index.html loads Samsung's TV APIs from $WEBAPIS, a path only the TV
    // resolves, so the preview answers it with an empty script (the app already runs without
    // them) instead of a 404 in the console. Everything else goes to esbuild.
    const server = http.createServer((request, response) => {
        if (decodeURIComponent(request.url).indexOf('/$WEBAPIS/') === 0) {
            response.writeHead(200, { 'Content-Type': 'text/javascript' });
            response.end('/* Samsung TV APIs exist only on the TV */');
            return;
        }
        const forward = http.request(
            {
                host: esbuildServer.hosts[0],
                port: esbuildServer.port,
                path: request.url,
                method: request.method,
                headers: request.headers
            },
            reply => {
                response.writeHead(reply.statusCode, reply.headers);
                reply.pipe(response);
            }
        );
        forward.on('error', error => {
            response.writeHead(502, { 'Content-Type': 'text/plain' });
            response.end('Preview build server unavailable: ' + error.message);
        });
        request.pipe(forward);
    });
    server.listen(Number(process.env.PREVIEW_PORT) || 8000, '127.0.0.1', () =>
        console.log('Browser preview (sample data): http://127.0.0.1:' + server.address().port + '/')
    );
}

async function build() {
    readProjectVersion(root); // fail before packaging if npm and Tizen metadata disagree
    copyStatic();
    // No source map in the package: the TV does not need it. --sourcemap adds app.js.map for
    // debugging the installed app with the TV's remote Web Inspector.
    await esbuild.build(bundleOptions({ sourcemap: process.argv.includes('--sourcemap') ? 'linked' : false }));
    console.log('Built ' + path.relative(root, outDir));
    packageWgt();
}

if (require.main === module) {
    (process.argv.includes('--serve') ? serve() : build()).catch(error => {
        console.error(error.message || error);
        process.exit(1);
    });
}

module.exports = { bundleOptions, PREVIEW_DEBUG };
