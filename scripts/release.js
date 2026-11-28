'use strict';
// Prepare versioned copies of the tested package. Publishing is owned by the workflow.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { unzipSync, strFromU8 } = require('fflate');
const { parseVersion, widgetVersion, readProjectVersion } = require('./version.js');
const { assertPackageLicenses } = require('./package-licenses.js');
const ROOT = path.join(__dirname, '..');

function parseTag(tag) {
    const match = typeof tag === 'string' && /^v(\d+\.\d+\.\d+)(-beta(?:\.[1-9]\d*)?)?$/.exec(tag);
    if (!match || match[0] !== tag) throw new Error('Use a release tag vX.Y.Z or vX.Y.Z-beta (optionally -beta.N).');
    parseVersion(match[1]);
    return { tag, version: match[1], prerelease: !!match[2] };
}

function checkRelease(tag, root = ROOT) {
    const release = parseTag(tag);
    const version = readProjectVersion(root);
    if (version !== release.version)
        throw new Error('Release tag ' + tag + ' does not match project version ' + version + '.');
    return release;
}

function prepareRelease(tag, root = ROOT) {
    const release = checkRelease(tag, root);
    const bytes = fs.readFileSync(path.join(root, 'build/DirigeraJS.wgt'));
    const files = unzipSync(bytes);
    assertPackageLicenses(files);
    if (!files['config.xml'] || widgetVersion(strFromU8(files['config.xml'])) !== release.version)
        throw new Error('The built WGT version does not match the release tag. Rebuild and test the package.');
    if (Object.keys(files).some(name => /^(author-signature|signature\d+)\.xml$/i.test(name)))
        throw new Error('Expected an unsigned WGT for this release channel.');
    const directory = path.join(root, 'build/release');
    const wgt = 'DirigeraJS-' + tag + '-unsigned.wgt';
    const checksum = wgt + '.sha256';
    const digest = crypto.createHash('sha256').update(bytes).digest('hex');
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, wgt), bytes); // preserve the exact inspected package bytes
    fs.writeFileSync(path.join(directory, checksum), digest + '  ' + wgt + '\n');
    return { ...release, wgt, checksum };
}

if (require.main === module) {
    try {
        const [command, tag, ...extra] = process.argv.slice(2);
        if (!tag || extra.length || ['check', 'prepare'].indexOf(command) < 0)
            throw new Error('Usage: node scripts/release.js <check|prepare> <tag>');
        if (command === 'check') {
            const release = checkRelease(tag);
            console.log('Release tag matches project version ' + release.version);
        } else {
            const release = prepareRelease(tag);
            if (process.env.GITHUB_OUTPUT)
                fs.appendFileSync(
                    process.env.GITHUB_OUTPUT,
                    Object.entries(release)
                        .map(([key, value]) => key + '=' + value + '\n')
                        .join('')
                );
            console.log('Prepared build/release/' + release.wgt + ' and ' + release.checksum);
        }
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}

module.exports = { parseTag, checkRelease, prepareRelease };
