'use strict';
// Keep npm metadata and the Tizen widget version together. No git/tag/push side effects.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const WIDGET_VERSION = /(<widget\b[^>]*?\sversion\s*=\s*)(["'])([^"']+)\2/;

function parseVersion(value) {
    const match = typeof value === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(value);
    if (!match || match[0] !== value) throw new Error('Use a numeric x.y.z version without a suffix or leading zeros.');
    const parts = match.slice(1).map(Number);
    if (parts[0] > 255 || parts[1] > 255 || parts[2] > 65535)
        throw new Error('Tizen version limits are 0–255 for major/minor and 0–65535 for patch.');
    return parts;
}

function widgetVersion(xml) {
    const match = WIDGET_VERSION.exec(xml);
    if (!match) throw new Error('config.xml is missing the widget version.');
    parseVersion(match[3]);
    return match[3];
}

function loadProject(root) {
    const texts = {};
    ['package.json', 'package-lock.json', 'config.xml'].forEach(name => {
        texts[name] = fs.readFileSync(path.join(root, name), 'utf8');
    });
    const pkg = JSON.parse(texts['package.json']);
    const lock = JSON.parse(texts['package-lock.json']);
    const versions = [
        pkg.version,
        lock.version,
        lock.packages && lock.packages[''] && lock.packages[''].version,
        widgetVersion(texts['config.xml'])
    ];
    versions.forEach(parseVersion);
    if (versions.some(value => value !== pkg.version))
        throw new Error('Version mismatch between package.json, package-lock.json and config.xml.');
    return { texts, pkg, lock, version: pkg.version };
}

function readProjectVersion(root = ROOT) {
    return loadProject(root).version;
}

function bumpVersion(requested, root = ROOT) {
    const project = loadProject(root);
    const before = parseVersion(project.version);
    const kind = ['major', 'minor', 'patch'].indexOf(requested);
    let next = requested;
    if (kind >= 0) {
        const parts = before.slice();
        parts[kind]++;
        for (let index = kind + 1; index < 3; index++) parts[index] = 0;
        next = parts.join('.');
    }
    const after = parseVersion(next);
    const changed = after.findIndex((value, index) => value !== before[index]);
    if (changed < 0 || after[changed] < before[changed])
        throw new Error('The new package version must be greater than ' + project.version + '.');

    project.pkg.version = next;
    project.lock.version = next;
    project.lock.packages[''].version = next;
    const updates = {
        'package.json': JSON.stringify(project.pkg, null, 2) + '\n',
        'package-lock.json': JSON.stringify(project.lock, null, 2) + '\n',
        'config.xml': project.texts['config.xml'].replace(
            WIDGET_VERSION,
            (match, prefix, quote) => prefix + quote + next + quote
        )
    };
    // Validate and serialize everything before touching any file; restore earlier writes if one fails.
    const written = [];
    try {
        Object.keys(updates).forEach(name => {
            fs.writeFileSync(path.join(root, name), updates[name]);
            written.push(name);
        });
    } catch (error) {
        written.reverse().forEach(name => fs.writeFileSync(path.join(root, name), project.texts[name]));
        throw error;
    }
    return next;
}

if (require.main === module) {
    try {
        const args = process.argv.slice(2);
        if (args.length !== 1) throw new Error('Usage: npm run version:bump -- <patch|minor|major|x.y.z>');
        if (args[0] === '--check') console.log('Project version: ' + readProjectVersion());
        else console.log('Updated package.json, package-lock.json and config.xml to ' + bumpVersion(args[0]));
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { parseVersion, widgetVersion, readProjectVersion, bumpVersion };
