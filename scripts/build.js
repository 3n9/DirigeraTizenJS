'use strict';
// npm run build    -> build/app (bundle + static files) zipped into build/DirigeraJS.wgt (unsigned;
//                     sign and install it with apps2Samsung-cli)
// npm run preview  -> live browser preview from the project root (sample data)
const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');
const { zipSync } = require('fflate');

const root = path.join(__dirname, '..');
const buildDir = path.join(root, 'build');
const outDir = path.join(buildDir, 'app');
const WGT = path.join(buildDir, 'DirigeraJS.wgt');
// Everything the WGT needs besides the bundle. The service and shared code ship as source.
const STATIC = ['config.xml', 'index.html', 'icon.png', 'css', 'service', 'shared', 'licenses'];

const PREVIEW_DEBUG = path.join(root, 'js', 'components', 'preview-debug.js');
const ThemeFiles = require('../js/theme-files.js');

// The TV cannot list a folder, so js/theme-files.js is bundled as a require of each file in
// themes/ and themes/styles/, and the styles' CSS files are bundled into app.css (imported as
// 'theme-styles' by js/main.jsx). Both are read again on every preview rebuild, so a new file
// shows up on reload.
const requireOf = file => 'require(' + JSON.stringify(file) + ')';
const themeFilesPlugin = {
    name: 'theme-files',
    setup(build) {
        build.onLoad({ filter: /[\\/]js[\\/]theme-files\.js$/ }, () => {
            const families = ThemeFiles.names().map(name => requireOf('../themes/' + name));
            const styles = ThemeFiles.styleNames().map(
                name => JSON.stringify(name.replace(/\.json$/, '')) + ': ' + requireOf('../themes/styles/' + name)
            );
            return {
                contents:
                    'module.exports = { load: () => [' +
                    families.join(', ') +
                    '], loadStyles: () => ({ ' +
                    styles.join(', ') +
                    ' }) };',
                resolveDir: path.join(root, 'js'),
                loader: 'js',
                watchDirs: [ThemeFiles.DIR, ThemeFiles.STYLES_DIR]
            };
        });
        build.onResolve({ filter: /^theme-styles$/ }, () => ({ path: 'theme-styles', namespace: 'theme-styles' }));
        build.onLoad({ filter: /.*/, namespace: 'theme-styles' }, () => ({
            contents: ThemeFiles.styleNames()
                .map(name => '@import ' + JSON.stringify('./' + name.replace(/\.json$/, '.css')) + ';')
                .join('\n'),
            resolveDir: ThemeFiles.STYLES_DIR,
            loader: 'css',
            watchDirs: [ThemeFiles.STYLES_DIR]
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
    fs.writeFileSync(WGT, zipSync(collectFiles(outDir, '', {}), { level: 9 }));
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
    const server = await context.serve({ servedir: root, host: '127.0.0.1', port: 8000 });
    console.log('Browser preview (sample data): http://' + server.hosts[0] + ':' + server.port + '/');
}

async function build() {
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
