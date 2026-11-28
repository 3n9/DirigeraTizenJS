'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseVersion, widgetVersion, readProjectVersion, bumpVersion } = require('../scripts/version.js');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dirigera-version-'));
const names = ['package.json', 'package-lock.json', 'config.xml'];
const reset = (version = '0.3.7') => {
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ name: 'test', version, private: true }));
    fs.writeFileSync(
        path.join(root, 'package-lock.json'),
        JSON.stringify({
            version,
            lockfileVersion: 3,
            packages: { '': { version }, dependency: { version: '1.2.3' } }
        })
    );
    fs.writeFileSync(
        path.join(root, 'config.xml'),
        '<?xml version="1.0"?>\n' +
            '<widget version="' +
            version +
            '"><tizen:application id="Keep.Id" required_version="5.0"/></widget>'
    );
};
const contents = () => names.map(name => fs.readFileSync(path.join(root, name), 'utf8'));
try {
    reset();
    assert.strictEqual(bumpVersion('minor', root), '0.4.0');
    assert.strictEqual(readProjectVersion(root), '0.4.0');
    const [pkg, lock, xml] = contents();
    assert.strictEqual(JSON.parse(pkg).private, true);
    assert.strictEqual(JSON.parse(lock).packages.dependency.version, '1.2.3', 'dependency versions are untouched');
    assert(
        xml.includes('<?xml version="1.0"?>') && xml.includes('required_version="5.0"') && xml.includes('Keep.Id'),
        'only the widget version changes in XML'
    );
    assert.strictEqual(widgetVersion(xml), '0.4.0');
    for (const [kind, expected] of [
        ['patch', '0.3.8'],
        ['minor', '0.4.0'],
        ['major', '1.0.0'],
        ['0.8.12', '0.8.12']
    ]) {
        reset();
        assert.strictEqual(bumpVersion(kind, root), expected);
        assert.strictEqual(readProjectVersion(root), expected);
    }
    reset();
    for (const invalid of [
        '0.3.7',
        '0.3.6',
        '0.2.99',
        '0.4.0-beta',
        '01.4.0',
        '0.4.0\n',
        '256.0.0',
        '0.256.0',
        '0.4.65536',
        '0.4',
        'patch;echo nope',
        undefined
    ]) {
        const before = contents();
        assert.throws(() => bumpVersion(invalid, root), undefined, 'reject invalid version ' + invalid);
        assert.deepStrictEqual(contents(), before, 'invalid input writes nothing');
    }
    assert.deepStrictEqual(parseVersion('255.255.65535'), [255, 255, 65535]);
    reset('0.3.65535');
    assert.throws(() => bumpVersion('patch', root), /limits/);
    reset();
    const lockPath = path.join(root, 'package-lock.json');
    const outOfSync = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
    outOfSync.packages[''].version = '0.3.8';
    fs.writeFileSync(lockPath, JSON.stringify(outOfSync));
    const before = contents();
    assert.throws(() => readProjectVersion(root), /mismatch/);
    assert.throws(() => bumpVersion('minor', root), /mismatch/);
    assert.deepStrictEqual(contents(), before, 'drift is detected before any edits');
    assert.throws(() => widgetVersion('<widget/>'), /missing/);
} finally {
    fs.rmSync(root, { recursive: true, force: true });
}
console.log('Version synchronization tests passed');
