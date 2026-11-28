'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { zipSync, strToU8 } = require('fflate');
const { parseTag, checkRelease, prepareRelease } = require('../scripts/release.js');
const project = path.join(__dirname, '..');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dirigera-release-'));
const xml = version => '<?xml version="1.0"?><widget version="' + version + '"/>';
const archive = (version = '0.4.0', extra = {}) => {
    const files = {
        LICENSE: fs.readFileSync(path.join(project, 'LICENSE')),
        'THIRD_PARTY_NOTICES.md': fs.readFileSync(path.join(project, 'THIRD_PARTY_NOTICES.md')),
        'config.xml': strToU8(xml(version))
    };
    fs.readdirSync(path.join(project, 'licenses')).forEach(name => {
        files['licenses/' + name] = fs.readFileSync(path.join(project, 'licenses', name));
    });
    const bytes = zipSync({ ...files, ...extra });
    fs.writeFileSync(path.join(root, 'build/DirigeraJS.wgt'), bytes);
    return bytes;
};
try {
    fs.mkdirSync(path.join(root, 'build'));
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version: '0.4.0' }));
    fs.writeFileSync(
        path.join(root, 'package-lock.json'),
        JSON.stringify({
            version: '0.4.0',
            packages: { '': { version: '0.4.0' } }
        })
    );
    fs.writeFileSync(path.join(root, 'config.xml'), xml('0.4.0'));
    assert.deepStrictEqual(parseTag('v0.4.0'), { tag: 'v0.4.0', version: '0.4.0', prerelease: false });
    assert.strictEqual(parseTag('v0.4.0-beta').prerelease, true);
    assert.strictEqual(parseTag('v0.4.0-beta.2').prerelease, true);
    for (const tag of [
        '0.4.0',
        'v01.4.0',
        'v0.4.0-rc.1',
        'v0.4.0-beta.0',
        'v0.4.0-beta.01',
        'v0.4.0+build',
        'v256.0.0',
        'v0.4.0\n',
        'v0.4.0-beta\nwgt=bad',
        'v0.4.0;echo nope'
    ])
        assert.throws(() => parseTag(tag), undefined, 'invalid or unsafe tag ' + tag);
    assert.throws(() => checkRelease('v0.4.1', root), /does not match/);
    const original = archive();
    const release = prepareRelease('v0.4.0-beta', root);
    assert.strictEqual(release.wgt, 'DirigeraJS-v0.4.0-beta-unsigned.wgt');
    const output = path.join(root, 'build/release');
    assert.deepStrictEqual(
        fs.readFileSync(path.join(output, release.wgt)),
        Buffer.from(original),
        'the tested bytes are unchanged'
    );
    const digest = crypto.createHash('sha256').update(original).digest('hex');
    assert.strictEqual(
        fs.readFileSync(path.join(output, release.checksum), 'utf8'),
        digest + '  ' + release.wgt + '\n',
        'checksum refers to the downloadable filename'
    );
    archive('0.3.0');
    assert.throws(() => prepareRelease('v0.4.0', root), /built WGT version/);
    assert(
        !fs.existsSync(path.join(output, 'DirigeraJS-v0.4.0-unsigned.wgt')),
        'stale builds cannot create release assets'
    );
    archive('0.4.0', { 'licenses/preact.txt': strToU8('') });
    assert.throws(() => prepareRelease('v0.4.0', root), /missing a required license/);
    archive('0.4.0', { 'author-signature.xml': strToU8('signed') });
    assert.throws(() => prepareRelease('v0.4.0', root), /unsigned WGT/);
    archive();
    const stable = prepareRelease('v0.4.0', root);
    assert.strictEqual(stable.prerelease, false);
    assert.deepStrictEqual(
        fs.readFileSync(path.join(output, stable.wgt)),
        fs.readFileSync(path.join(root, 'build/DirigeraJS.wgt'))
    );
} finally {
    fs.rmSync(root, { recursive: true, force: true });
}
console.log('Release validation and asset tests passed');
