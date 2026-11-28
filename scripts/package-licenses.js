'use strict';
// Check the files that will actually ship, including notices removed from the JS bundle.
const fs = require('fs');
const path = require('path');
const { strFromU8, unzipSync } = require('fflate');

const REQUIRED = [
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'licenses/preact.txt',
    'licenses/material-icons-apache-2.0.txt',
    'licenses/suncalc.txt',
    'licenses/nightfox.txt',
    'licenses/kanagawa.txt',
    'licenses/rose-pine-neovim.txt',
    'licenses/rose-pine-palette.txt',
    'licenses/catppuccin.txt'
];
const normalized = value => value.replace(/\r\n/g, '\n').trim();

function assertPackageLicenses(files) {
    REQUIRED.forEach(name => {
        if (!files[name] || !strFromU8(files[name]).trim())
            throw new Error('Package is missing a required license or notice: ' + name);
    });
    const installed = fs.readFileSync(
        path.join(path.dirname(require.resolve('preact/package.json')), 'LICENSE'),
        'utf8'
    );
    if (normalized(strFromU8(files['licenses/preact.txt'])) !== normalized(installed))
        throw new Error(
            'Packaged Preact notice differs from the installed dependency. Review and update licenses/preact.txt.'
        );
}

if (require.main === module) {
    try {
        const file = process.argv[2] || path.join(__dirname, '../build/DirigeraJS.wgt');
        assertPackageLicenses(unzipSync(fs.readFileSync(file)));
        console.log('Package license checks passed');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { assertPackageLicenses };
