'use strict';
// Release contract: inspect the real package rather than assuming the static-copy list is right.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { unzipSync, strFromU8, strToU8 } = require('fflate');
const { assertPackageLicenses } = require('../scripts/package-licenses.js');

const root = path.join(__dirname, '..');
execFileSync(process.execPath, ['scripts/build.js'], { cwd: root, stdio: 'pipe' });
const files = unzipSync(fs.readFileSync(path.join(root, 'build/DirigeraJS.wgt')));
assertPackageLicenses(files);
assert(/MIT License/.test(strFromU8(files.LICENSE)), 'the MIT license ships at the package root');
assert(/Copyright \(c\) 2026 3n9/.test(strFromU8(files.LICENSE)), 'the selected copyright holder is retained');
assert.strictEqual(require('../package.json').license, 'MIT');
const notices = strFromU8(files['THIRD_PARTY_NOTICES.md']);
['Preact', 'Google Material Icons', 'SunCalc', 'Nightfox', 'Kanagawa', 'Rosé Pine', 'Catppuccin', 'Open-Meteo'].forEach(
    component => assert(notices.includes(component), component + ' is credited')
);
for (const name of [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'licenses/preact.txt',
    'licenses/material-icons-apache-2.0.txt',
    'licenses/suncalc.txt',
    'licenses/nightfox.txt'
]) {
    const missing = { ...files };
    delete missing[name];
    assert.throws(
        () => assertPackageLicenses(missing),
        /missing a required license/,
        'missing ' + name + ' blocks packaging'
    );
}
assert.throws(
    () => assertPackageLicenses({ ...files, 'licenses/kanagawa.txt': strToU8(' \n') }),
    /missing a required license/,
    'an empty notice cannot satisfy the package check'
);
assert.throws(
    () => assertPackageLicenses({ ...files, 'licenses/preact.txt': strToU8('MIT') }),
    /differs from the installed dependency/,
    'a truncated or outdated dependency notice cannot pass'
);
const linked = Array.from(notices.matchAll(/\]\((licenses\/[^)]+)\)/g), match => match[1]);
linked.forEach(file => assert(files[file], 'the distributed notices link resolves: ' + file));
console.log('Package licensing tests passed');
