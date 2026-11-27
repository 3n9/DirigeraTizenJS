'use strict';
// Local smoke test (runs on any desktop Node): node tests/smoke.js
// Starts a fake DIRIGERA hub on HTTPS with a fresh self-signed certificate
// and exercises the service modules end to end. Runtime syntax limits are
// enforced by `npm run lint` (see eslint.config.js).

var assert = require('assert');
var childProcess = require('child_process');
var crypto = require('crypto');
var fs = require('fs');
var https = require('https');
var os = require('os');
var path = require('path');
var querystring = require('querystring');

var root = path.join(__dirname, '..');
var hub = require(path.join(root, 'service', 'hub.js'));
var mdns = require(path.join(root, 'service', 'mdns.js'));

var failures = 0;
var queue = [];
function test(name, fn) {
    queue.push({ name: name, fn: fn });
}
function runNext() {
    var item = queue.shift();
    if (!item) {
        server.close();
        console.log(failures ? failures + ' test(s) FAILED' : 'All tests passed');
        process.exit(failures ? 1 : 0);
    }
    var settled = false;
    function done(error) {
        if (settled) return;
        settled = true;
        if (error) {
            failures++;
            console.log('FAIL ' + item.name + ': ' + (error.stack || error));
        } else console.log('ok   ' + item.name);
        setImmediate(runNext);
    }
    try {
        item.fn(done);
    } catch (error) {
        done(error);
    }
}
function check(done, fn) {
    return function () {
        try {
            fn.apply(null, arguments);
            done();
        } catch (error) {
            done(error);
        }
    };
}

test('address and fingerprint validation', function (done) {
    assert(hub.validAddress('192.168.1.20'));
    assert(!hub.validAddress('192.168.1.256'));
    assert(!hub.validAddress('hub.local'));
    assert(hub.validFingerprint(new Array(65).join('a')));
    assert(!hub.validFingerprint('abc'));
    done();
});

test('HTTP parser handles content-length, chunked and incomplete data', function (done) {
    var plain = Buffer.from('HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\n{}');
    assert.strictEqual(hub.parseResponse(plain, false).body, '{}');
    assert.strictEqual(hub.parseResponse(plain.slice(0, plain.length - 1), false), null);
    var chunked = Buffer.from(
        'HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n2;x=y\r\nde\r\n0\r\n\r\n'
    );
    assert.strictEqual(hub.parseResponse(chunked, false).body, 'abcde');
    assert.throws(function () {
        hub.parseResponse(Buffer.from('HTTP/1.1 200 OK\r\nContent-Length: 5\r\n\r\nab'), true);
    });
    done();
});

// ---------- mDNS ----------
function name(n) {
    return mdns.encodeName(n);
}
function u16(v) {
    var b = Buffer.alloc(2);
    b.writeUInt16BE(v, 0);
    return b;
}
function u32(v) {
    var b = Buffer.alloc(4);
    b.writeUInt32BE(v, 0);
    return b;
}
function record(owner, type, data) {
    return Buffer.concat([owner, u16(type), u16(0x8001), u32(120), u16(data.length), data]);
}

test('mDNS query and response parsing (with name compression)', function (done) {
    var query = mdns.buildQuery(mdns.DEFAULT_SERVICES, 7);
    assert.strictEqual(query.readUInt16BE(4), 2);
    var header = Buffer.concat([u16(0), u16(0x8400), u16(0), u16(3), u16(0), u16(0)]);
    var serviceName = name('_ihsp._tcp.local'); // at offset 12
    var instanceLabel = Buffer.concat([Buffer.from([8]), Buffer.from('gw2-abcd'), Buffer.from([0xc0, 12])]);
    var ptr = record(serviceName, 12, instanceLabel); // instance label starts at 12 + serviceName + 10
    var instanceOffset = 12 + serviceName.length + 10;
    var instancePtr = Buffer.from([0xc0, instanceOffset]);
    var srvData = Buffer.concat([u16(0), u16(0), u16(8443), name('gw2-abcd.local')]);
    var srv = record(instancePtr, 33, srvData);
    var a = record(name('gw2-abcd.local'), 1, Buffer.from([192, 168, 1, 20]));
    var packet = Buffer.concat([header, ptr, srv, a]);
    var parsed = mdns.parsePacket(packet);
    assert(parsed.response);
    assert.strictEqual(parsed.records.length, 3);
    assert.strictEqual(parsed.records[0].data, 'gw2-abcd._ihsp._tcp.local');
    assert.strictEqual(parsed.records[1].name, 'gw2-abcd._ihsp._tcp.local');
    assert.strictEqual(parsed.records[1].data.port, 8443);
    assert.strictEqual(parsed.records[2].data, '192.168.1.20');
    assert.throws(function () {
        mdns.parsePacket(Buffer.concat([header, Buffer.from([0xc0, 12])]));
    });
    done();
});

// ---------- fake hub over HTTPS ----------
var dir = path.join(os.tmpdir(), 'dirigerajs-' + process.pid + '-' + Date.now());
fs.mkdirSync(dir);
childProcess.execFileSync(
    'openssl',
    [
        'req',
        '-x509',
        '-newkey',
        'ec',
        '-pkeyopt',
        'ec_paramgen_curve:prime256v1',
        '-nodes',
        '-keyout',
        path.join(dir, 'key.pem'),
        '-out',
        path.join(dir, 'cert.pem'),
        '-days',
        '1',
        '-subj',
        '/CN=fake-dirigera'
    ],
    { stdio: 'ignore' }
);
var certPem = fs.readFileSync(path.join(dir, 'cert.pem'), 'utf8');
var der = Buffer.from(certPem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), 'base64');
var expectedFingerprint = crypto.createHash('sha256').update(der).digest('hex').toUpperCase();
var TOKEN = 'secret-token';
var requests = [];
var challenge = null;
var buttonRequired = false;
var buttonPressed = false;
var tokenAttempts = 0;
var lastBody = null;

var server = https.createServer(
    { key: fs.readFileSync(path.join(dir, 'key.pem')), cert: certPem },
    function (req, res) {
        requests.push(req.method + ' ' + req.url + ' ' + (req.headers.authorization || ''));
        var body = '';
        req.on('data', function (chunk) {
            body += chunk;
        });
        req.on('end', function () {
            var url = req.url.split('?');
            function json(status, value, chunked) {
                res.statusCode = status;
                res.setHeader('Content-Type', 'application/json');
                var text = JSON.stringify(value);
                if (chunked) {
                    res.write(text.slice(0, 5));
                    res.end(text.slice(5));
                } else {
                    res.setHeader('Content-Length', Buffer.byteLength(text));
                    res.end(text);
                }
            }
            if (url[0] === '/v1/hub/status')
                return json(
                    200,
                    {
                        apiVersion: '1',
                        attributes: { model: 'DIRIGERA Hub for smart products', firmwareVersion: '2.0.0' }
                    },
                    true
                );
            if (url[0] === '/v1/oauth/authorize') {
                challenge = querystring.parse(url[1]).code_challenge;
                return json(200, { code: 'auth-code' });
            }
            if (url[0] === '/v1/oauth/token') {
                tokenAttempts++;
                var form = querystring.parse(body);
                var expected = crypto
                    .createHash('sha256')
                    .update(form.code_verifier || '')
                    .digest('base64')
                    .replace(/=+$/, '')
                    .replace(/\+/g, '-')
                    .replace(/\//g, '_');
                if (form.code !== 'auth-code' || expected !== challenge || form.grant_type !== 'authorization_code')
                    return json(400, { error: 'bad pkce' });
                if (buttonRequired && !buttonPressed) return json(403, { error: 'press hub button' });
                return json(200, { access_token: TOKEN });
            }
            if (req.headers.authorization !== 'Bearer ' + TOKEN) return json(401, { error: 'unauthorized' });
            if (url[0] === '/v1/rooms') return json(200, [{ id: 'r1', name: 'Living room' }, { name: '' }]);
            if (url[0] === '/v1/devices')
                return json(
                    200,
                    [
                        {
                            id: 'd1_1',
                            deviceType: 'light',
                            isReachable: true,
                            room: { id: 'r1', name: 'Living room' },
                            attributes: {
                                customName: 'Lamp',
                                isOn: true,
                                lightLevel: 40,
                                colorTemperature: 2700,
                                colorTemperatureMin: 4000,
                                colorTemperatureMax: 2202,
                                colorHue: 30,
                                colorSaturation: 0.8,
                                colorMode: 'color'
                            },
                            capabilities: {
                                canReceive: [
                                    'customName',
                                    'isOn',
                                    'lightLevel',
                                    'colorTemperature',
                                    'colorHue',
                                    'colorSaturation'
                                ]
                            }
                        },
                        {
                            id: 'd2',
                            type: 'sensor',
                            isReachable: false,
                            attributes: { customName: 'Motion' },
                            capabilities: {}
                        },
                        {
                            id: 'd3',
                            relationId: 'rel-air',
                            type: 'sensor',
                            deviceType: 'environmentSensor',
                            isReachable: true,
                            room: { id: 'r1', name: 'Living room' },
                            attributes: {
                                customName: 'Air',
                                currentTemperature: 21.4,
                                currentRH: 45,
                                currentPM25: 4,
                                vocIndex: 102,
                                currentCO2: 'n/a',
                                batteryPercentage: 80,
                                firmwareVersion: '1.0'
                            },
                            capabilities: { canReceive: ['customName'] }
                        },
                        {
                            id: 'd4',
                            deviceType: 'lightController',
                            attributes: { customName: 'Remote', batteryPercentage: 50 },
                            capabilities: {}
                        },
                        null
                    ],
                    true
                );
            if (url[0] === '/v1/scenes') return json(200, [{ id: 's1', info: { name: 'Evening' } }]);
            if (req.method === 'PATCH' && url[0] === '/v1/devices/d1_1') {
                lastBody = JSON.parse(body);
                return json(202, {});
            }
            if (req.method === 'POST' && url[0] === '/v1/scenes/s1/trigger') return json(202, {});
            json(404, {});
        });
    }
);

var target;
test('status without a pin reports the certificate fingerprint', function (done) {
    hub.checkStatus(
        target(null),
        check(done, function (error, status) {
            assert.ifError(error);
            assert.strictEqual(status.fingerprint, expectedFingerprint);
            assert.strictEqual(status.apiVersion, '1');
            assert.strictEqual(status.firmware, '2.0.0');
        })
    );
});

test('wrong pin aborts before any request bytes are sent', function (done) {
    var before = requests.length;
    hub.readInventory(
        target(new Array(65).join('0')),
        TOKEN,
        check(done, function (error) {
            assert(error);
            assert.strictEqual(error.code, 'CERT_CHANGED');
            assert.strictEqual(error.fingerprint, expectedFingerprint);
            assert.strictEqual(requests.length, before, 'server must not see the request or token');
        })
    );
});

test('pairing (PKCE) with a pinned certificate returns a token', function (done) {
    hub.beginPair(target(expectedFingerprint.toLowerCase()), function (error, pending) {
        if (error) return done(error);
        hub.completePair(
            target(expectedFingerprint),
            pending,
            check(done, function (completeError, result) {
                assert.ifError(completeError);
                assert.strictEqual(result.token, TOKEN);
            })
        );
    });
});

test('automatic pairing retries until the hub button is pressed', function (done) {
    buttonRequired = true;
    buttonPressed = false;
    var before = tokenAttempts;
    hub.beginPair(target(expectedFingerprint), function (error, pending) {
        if (error) return done(error);
        setTimeout(function () {
            buttonPressed = true;
        }, 150);
        hub.waitForPair(
            target(expectedFingerprint),
            pending,
            function () {
                return true;
            },
            check(done, function (waitError, result) {
                buttonRequired = false;
                assert.ifError(waitError);
                assert.strictEqual(result.token, TOKEN);
                assert(tokenAttempts >= before + 2, 'token exchange must retry after rejection');
            })
        );
    });
});

test('cancelled pairing does not send a token request', function (done) {
    var before = tokenAttempts;
    hub.waitForPair(
        target(expectedFingerprint),
        { code: 'x', verifier: 'y', expires: Date.now() + 60000 },
        function () {
            return false;
        },
        check(done, function (error) {
            assert.strictEqual(error.code, 'PAIR_CANCELLED');
            assert.strictEqual(tokenAttempts, before);
        })
    );
});

test('pairing refuses to start without a pin', function (done) {
    hub.beginPair(
        target(null),
        check(done, function (error) {
            assert.strictEqual(error.code, 'NO_PIN');
        })
    );
});

test('expired pairing window is rejected locally', function (done) {
    hub.completePair(
        target(expectedFingerprint),
        { code: 'x', verifier: 'y', expires: Date.now() - 1 },
        check(done, function (error) {
            assert.strictEqual(error.code, 'PAIR_EXPIRED');
        })
    );
});

test('inventory with token', function (done) {
    hub.readInventory(
        target(expectedFingerprint),
        TOKEN,
        check(done, function (error, inventory) {
            assert.ifError(error);
            assert.deepStrictEqual(inventory.rooms, [
                { id: 'r1', name: 'Living room' },
                { id: '', name: '(unnamed)' }
            ]);
            assert.deepStrictEqual(inventory.devices, [
                {
                    id: 'd1_1',
                    relationId: null,
                    name: 'Lamp',
                    type: 'light',
                    roomId: 'r1',
                    roomName: 'Living room',
                    reachable: true,
                    battery: null,
                    isOn: true,
                    lightLevel: 40,
                    canToggle: true,
                    canDim: true,
                    colorTemperature: 2700,
                    warmthRange: { warm: 2202, cool: 4000 },
                    canWarmth: true,
                    colorHue: 30,
                    colorSaturation: 0.8,
                    colorMode: 'color',
                    canColor: true,
                    sensor: null,
                    raw: null
                },
                {
                    id: 'd2',
                    relationId: null,
                    name: 'Motion',
                    type: 'sensor',
                    roomId: null,
                    roomName: null,
                    reachable: false,
                    battery: null,
                    isOn: null,
                    lightLevel: null,
                    canToggle: false,
                    canDim: false,
                    colorTemperature: null,
                    warmthRange: null,
                    canWarmth: false,
                    colorHue: null,
                    colorSaturation: null,
                    colorMode: null,
                    canColor: false,
                    sensor: null,
                    raw: {}
                },
                {
                    id: 'd3',
                    relationId: 'rel-air',
                    name: 'Air',
                    type: 'environmentSensor',
                    roomId: 'r1',
                    roomName: 'Living room',
                    reachable: true,
                    battery: 80,
                    isOn: null,
                    lightLevel: null,
                    canToggle: false,
                    canDim: false,
                    colorTemperature: null,
                    warmthRange: null,
                    canWarmth: false,
                    colorHue: null,
                    colorSaturation: null,
                    colorMode: null,
                    canColor: false,
                    sensor: { temperature: 21.4, humidity: 45, pm25: 4, voc: 102, battery: 80 },
                    raw: {
                        batteryPercentage: 80,
                        currentPM25: 4,
                        currentRH: 45,
                        currentTemperature: 21.4,
                        vocIndex: 102
                    }
                },
                {
                    id: 'd4',
                    relationId: null,
                    name: 'Remote',
                    type: 'lightController',
                    roomId: null,
                    roomName: null,
                    reachable: true,
                    battery: 50,
                    isOn: null,
                    lightLevel: null,
                    canToggle: false,
                    canDim: false,
                    colorTemperature: null,
                    warmthRange: null,
                    canWarmth: false,
                    colorHue: null,
                    colorSaturation: null,
                    colorMode: null,
                    canColor: false,
                    sensor: null,
                    raw: null
                }
            ]);
            assert.deepStrictEqual(inventory.scenes, [{ id: 's1', name: 'Evening' }]);
        })
    );
});

test('device change is sent as a PATCH with checked attributes', function (done) {
    hub.setDevice(
        target(expectedFingerprint),
        TOKEN,
        'd1_1',
        { isOn: false, lightLevel: 250, colorTemperature: 2733.6, colorHue: -30.4, colorSaturation: 1.7, color: 'red' },
        check(done, function (error, result) {
            assert.ifError(error);
            assert.deepStrictEqual(lastBody, [
                {
                    attributes: {
                        isOn: false,
                        lightLevel: 100,
                        colorHue: 330,
                        colorSaturation: 1,
                        colorTemperature: 2734
                    }
                }
            ]);
            assert.deepStrictEqual(result, {
                id: 'd1_1',
                attributes: { isOn: false, lightLevel: 100, colorHue: 330, colorSaturation: 1, colorTemperature: 2734 }
            });
            assert(requests.indexOf('PATCH /v1/devices/d1_1 Bearer ' + TOKEN) >= 0);
        })
    );
});

test('scene trigger is a POST; bad ids and empty changes are refused locally', function (done) {
    var sent = requests.length;
    hub.setDevice(target(expectedFingerprint), TOKEN, '../hub/reboot', { isOn: true }, function (idError) {
        assert.strictEqual(idError.code, 'BAD_ID');
        hub.setDevice(target(expectedFingerprint), TOKEN, 'd1_1', { color: 'red' }, function (attributeError) {
            assert.strictEqual(attributeError.code, 'BAD_ATTRIBUTES');
            assert.strictEqual(requests.length, sent, 'nothing was sent for refused changes');
            hub.triggerScene(
                target(expectedFingerprint),
                TOKEN,
                's1',
                check(done, function (error, result) {
                    assert.ifError(error);
                    assert.deepStrictEqual(result, { id: 's1' });
                    assert(requests.indexOf('POST /v1/scenes/s1/trigger Bearer ' + TOKEN) >= 0);
                })
            );
        });
    });
});

test('rejected token maps to UNAUTHORIZED', function (done) {
    hub.readInventory(
        target(expectedFingerprint),
        'wrong',
        check(done, function (error) {
            assert.strictEqual(error.code, 'UNAUTHORIZED');
        })
    );
});

test('unreachable hub reports a network error', function (done) {
    hub.checkStatus(
        { address: '127.0.0.1', port: 1 },
        check(done, function (error) {
            assert.strictEqual(error.code, 'NETWORK');
        })
    );
});

server.listen(0, '127.0.0.1', function () {
    var port = server.address().port;
    target = function (fingerprint) {
        return { address: '127.0.0.1', port: port, fingerprint: fingerprint };
    };
    runNext();
});
