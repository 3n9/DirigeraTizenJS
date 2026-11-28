'use strict';
// Tizen platform wiring against a fake `tizen` object: trusted ports, service launch,
// request/reply correlation, and settings storage.
const assert = require('assert');
const Protocol = require('../shared/protocol.js');
const TizenPlatform = require('../js/platform/tizen.js');

function fakeTizen() {
    const ports = {}; // name -> listener (local ports)
    const log = [];
    let serviceRunning = false;
    const tizen = {
        log,
        serviceRunning: () => serviceRunning,
        application: {
            getCurrentApplication: () => ({ appInfo: { packageId: 'PKG1234567' }, exit: () => log.push('exit') }),
            launchAppControl: (control, appId, onSuccess) => {
                log.push('launch ' + appId + ' ' + control.operation);
                serviceRunning = true;
                onSuccess();
            }
        },
        ApplicationControl: function (operation) {
            this.operation = operation;
        },
        messageport: {
            requestLocalMessagePort: () => {
                throw new Error('untrusted local port used');
            },
            requestRemoteMessagePort: () => {
                throw new Error('untrusted remote port used');
            },
            requestTrustedLocalMessagePort: name => ({
                addMessagePortListener: listener => {
                    ports[name] = listener;
                    return 1;
                }
            }),
            requestTrustedRemoteMessagePort: (appId, name) => {
                if (appId !== 'PKG1234567.HubService' || name !== Protocol.SERVICE_PORT || !serviceRunning) {
                    throw new Error('NotFoundError');
                }
                // Fake service: answers ping, fails status.
                return {
                    sendMessage: data => {
                        const request = JSON.parse(data[0].value);
                        log.push('request ' + request.cmd);
                        const reply =
                            request.cmd === 'status'
                                ? { id: request.id, ok: false, error: { code: 'NETWORK', message: 'down' } }
                                : { id: request.id, ok: true, result: { pong: true } };
                        if (request.cmd !== 'never')
                            setImmediate(() =>
                                ports[Protocol.UI_PORT]([{ key: Protocol.REPLY_KEY, value: JSON.stringify(reply) }])
                            );
                    }
                };
            }
        },
        keymanager: { getDataAliasList: () => [] }
    };
    return tizen;
}

const memory = {};
const localStorage = {
    getItem: key => (key in memory ? memory[key] : null),
    setItem: (key, value) => {
        memory[key] = value;
    },
    removeItem: key => {
        delete memory[key];
    }
};

const tizen = fakeTizen();
const platform = TizenPlatform.create({ tizen, localStorage, XMLHttpRequest: function () {} });

platform.call(Protocol.COMMANDS.PING, null, 1000, (error, result) => {
    assert.ifError(error);
    assert.deepStrictEqual(result, { pong: true });
    assert.deepStrictEqual(
        tizen.log.slice(0, 2),
        ['launch PKG1234567.HubService http://tizen.org/appcontrol/operation/service', 'request ping'],
        'service is launched on first call'
    );

    platform.call(Protocol.COMMANDS.STATUS, {}, 1000, statusError => {
        assert.strictEqual(statusError.code, 'NETWORK');
        assert.strictEqual(
            tizen.log.filter(line => line.indexOf('launch') === 0).length,
            1,
            'running service is not relaunched'
        );

        platform.call('never', null, 20, timeoutError => {
            assert.strictEqual(timeoutError.code, 'TIMEOUT');

            platform.saveSettings({
                address: '192.168.1.20',
                fingerprint: null,
                token: 'leak?',
                location: '',
                theme: 'ocean',
                timeFormat: '24',
                showSeconds: true
            });
            assert(!/leak/.test(memory[TizenPlatform.STORAGE_KEY]), 'token must never reach localStorage');
            assert.strictEqual(platform.loadSettings().theme, 'ocean');
            assert.strictEqual(platform.loadSettings().timeFormat, '24');
            assert.strictEqual(platform.loadSettings().showSeconds, true);
            assert.strictEqual(platform.loadSettings().token, null);

            platform.cache.save('weather', { location: 'X' });
            assert.deepStrictEqual(platform.cache.load('weather'), { location: 'X' });
            platform.cache.save('weather', null);
            assert.strictEqual(memory[TizenPlatform.CACHE_PREFIX + 'weather'], undefined);
            assert.strictEqual(platform.cache.load('missing'), null);

            const missing = [];
            platform.keepScreenOn(message => missing.push(message));
            assert(/unavailable/.test(missing[0]), 'missing webapis is reported, not thrown');
            const screenSaver = [];
            let callbacks;
            const webapis = {
                appcommon: {
                    AppCommonScreenSaverState: { SCREEN_SAVER_OFF: 0, SCREEN_SAVER_ON: 1 },
                    setScreenSaver: (state, success, failure) => {
                        screenSaver.push(state);
                        callbacks = { success, failure };
                    }
                }
            };
            const screens = TizenPlatform.create({ tizen, webapis, localStorage });
            const reports = [];
            screens.keepScreenOn(message => reports.push(message));
            assert.deepStrictEqual(screenSaver, [0]);
            assert.deepStrictEqual(reports, [], 'no success is reported before the API completes');
            callbacks.failure({ name: 'UnknownError', message: 'TV rejected the request' });
            callbacks.success();
            assert.deepStrictEqual(
                reports,
                ['Screen saver could not be turned off: TV rejected the request'],
                'async rejection is reported exactly once'
            );
            screens.keepScreenOn(message => reports.push(message));
            callbacks.success();
            assert.strictEqual(reports[1], null, 'confirmed success is reported');
            webapis.appcommon.setScreenSaver = () => {
                throw new Error('Unavailable on this TV');
            };
            screens.keepScreenOn(message => reports.push(message));
            assert.strictEqual(
                reports[2],
                'Screen saver could not be turned off: Unavailable on this TV',
                'synchronous API failures are reported too'
            );

            assert.strictEqual(platform.quit(), true);
            setTimeout(() => {
                assert(
                    tizen.log.indexOf('request quit') >= 0 && tizen.log.indexOf('exit') >= 0,
                    'quit stops the service, then exits'
                );
                testGetJson(() => console.log('Tizen platform tests passed'));
            }, 50);
        });
    });
});

// getJson against a scripted XMLHttpRequest.
function testGetJson(done) {
    const answers = [
        { status: 200, body: '{"ok":1}' },
        { status: 500, body: '' },
        { status: 200, body: 'not json' },
        { error: true }
    ];
    function FakeXhr() {}
    FakeXhr.prototype.open = function (method, url) {
        this.url = url;
    };
    FakeXhr.prototype.send = function () {
        const answer = answers.shift();
        setImmediate(() => {
            if (answer.error) return this.onerror();
            this.status = answer.status;
            this.responseText = answer.body;
            this.onload();
        });
    };
    const web = TizenPlatform.create({ tizen: fakeTizen(), localStorage, XMLHttpRequest: FakeXhr });
    const results = [];
    const next = () => {
        if (results.length === 4) {
            assert.deepStrictEqual(results, [[null, { ok: 1 }], ['HTTP_500'], ['BAD_JSON'], ['NETWORK']]);
            return done();
        }
        web.getJson('https://example.test/', 1000, (error, json) => {
            results.push(error ? [error.code] : [null, json]);
            next();
        });
    };
    next();
}
