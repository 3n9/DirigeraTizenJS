'use strict';
// DIRIGERA hub client for the Tizen web service (Node). Written in ES5 with
// APIs that exist in old Node releases (v4+): no fetch, no async/await,
// no URLSearchParams, no getPeerCertificate().fingerprint256.
//
// HTTP is spoken by hand over tls.connect so the certificate pin is checked
// on 'secureConnect' BEFORE any request bytes (and the bearer token) are sent.

var tls = require('tls');
var crypto = require('crypto');
var querystring = require('querystring');
var validate = require('../shared/validate.js');

var DEFAULT_PORT = 8443;
var TIMEOUT_MS = 8000;
var MAX_RESPONSE = 2 * 1024 * 1024;
var CLIENT_NAME = 'DirigeraTizenJS';

function bufferFrom(value, encoding) {
    // Node 4.0-4.4 inherit Buffer.from from Uint8Array.from, which is not the same thing.
    // eslint-disable-next-line no-restricted-properties -- this is the guarded helper
    if (typeof Buffer.from === 'function' && Buffer.from !== Uint8Array.from) return Buffer.from(value, encoding);
    return new Buffer(value, encoding);
}

function makeError(code, message, extra) {
    var error = new Error(message);
    error.code = code;
    if (extra) for (var key in extra) if (Object.prototype.hasOwnProperty.call(extra, key)) error[key] = extra[key];
    return error;
}

function sha256Hex(data) {
    return crypto.createHash('sha256').update(data).digest('hex').toUpperCase();
}

function base64Url(buffer) {
    return buffer.toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

var validAddress = validate.validAddress;
var validFingerprint = validate.validFingerprint;

function checkTarget(target, needPin) {
    if (!target || !validAddress(target.address)) throw makeError('BAD_ADDRESS', 'Enter a valid IPv4 address.');
    if (target.fingerprint != null && !validFingerprint(target.fingerprint))
        throw makeError('BAD_PIN', 'Saved certificate fingerprint is invalid.');
    if (needPin && !target.fingerprint) throw makeError('NO_PIN', 'Check status and trust the hub certificate first.');
}

// Returns null while the response is incomplete, or {status, headers, body}.
function parseResponse(data, ended) {
    var split = data.indexOf('\r\n\r\n');
    if (split < 0) {
        if (ended) throw makeError('BAD_RESPONSE', 'Hub closed the connection without a complete HTTP response.');
        return null;
    }
    var lines = data.slice(0, split).toString('binary').split('\r\n');
    var statusMatch = /^HTTP\/1\.[01] (\d{3})/.exec(lines[0]);
    if (!statusMatch) throw makeError('BAD_RESPONSE', 'Hub did not answer with HTTP.');
    var headers = {};
    for (var i = 1; i < lines.length; i++) {
        var colon = lines[i].indexOf(':');
        if (colon > 0) headers[lines[i].slice(0, colon).trim().toLowerCase()] = lines[i].slice(colon + 1).trim();
    }
    var rest = data.slice(split + 4);
    var body;
    if (/chunked/i.test(headers['transfer-encoding'] || '')) {
        body = dechunk(rest);
        if (body === null) {
            if (ended) throw makeError('BAD_RESPONSE', 'Hub response was truncated.');
            return null;
        }
    } else if (headers['content-length'] !== undefined) {
        var length = parseInt(headers['content-length'], 10);
        if (isNaN(length) || length < 0) throw makeError('BAD_RESPONSE', 'Hub sent an invalid Content-Length.');
        if (rest.length < length) {
            if (ended) throw makeError('BAD_RESPONSE', 'Hub response was truncated.');
            return null;
        }
        body = rest.slice(0, length);
    } else {
        if (!ended) return null;
        body = rest;
    }
    return { status: parseInt(statusMatch[1], 10), headers: headers, body: body.toString('utf8') };
}

function dechunk(data) {
    var parts = [];
    var position = 0;
    for (;;) {
        var lineEnd = data.indexOf('\r\n', position);
        if (lineEnd < 0) return null;
        var size = parseInt(data.slice(position, lineEnd).toString('ascii').split(';')[0], 16);
        if (isNaN(size)) throw makeError('BAD_RESPONSE', 'Hub sent an invalid chunk.');
        if (size === 0) return Buffer.concat(parts);
        var start = lineEnd + 2;
        if (data.length < start + size + 2) return null;
        parts.push(data.slice(start, start + size));
        position = start + size + 2;
    }
}

// target: {address, port?, fingerprint?}; options: {method, path, body?, contentType?, token?}
// callback(error, {status, body, fingerprint})
function request(target, options, callback) {
    try {
        checkTarget(target, false);
    } catch (error) {
        return process.nextTick(function () {
            callback(error);
        });
    }
    var port = target.port || DEFAULT_PORT;
    var pin = target.fingerprint ? target.fingerprint.toUpperCase() : null;
    var observed = null;
    var finished = false;
    var chunks = [];
    var received = 0;
    var socket;

    function finish(error, result) {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        if (socket) socket.destroy();
        if (error && observed && !error.fingerprint) error.fingerprint = observed;
        callback(error, result);
    }

    function complete(ended) {
        var response;
        try {
            response = parseResponse(Buffer.concat(chunks, received), ended);
        } catch (error) {
            return finish(error);
        }
        if (!response) return;
        if (response.status === 401 || (response.status === 403 && options.token))
            return finish(
                makeError('UNAUTHORIZED', 'Saved pairing was rejected (HTTP ' + response.status + '). Pair again.')
            );
        if (response.status < 200 || response.status >= 300)
            return finish(
                makeError('HTTP_' + response.status, 'Hub returned HTTP ' + response.status + '.', {
                    body: response.body.slice(0, 300)
                })
            );
        finish(null, { status: response.status, body: response.body, fingerprint: observed });
    }

    var timer = setTimeout(function () {
        finish(makeError('TIMEOUT', 'Hub did not respond within ' + TIMEOUT_MS / 1000 + ' seconds.'));
    }, TIMEOUT_MS);

    try {
        socket = tls.connect({ host: target.address, port: port, rejectUnauthorized: false });
    } catch (error) {
        return finish(makeError('NETWORK', 'Could not open TLS connection: ' + error.message));
    }

    socket.on('secureConnect', function () {
        var certificate = socket.getPeerCertificate();
        if (!certificate || !certificate.raw) return finish(makeError('NO_CERT', 'Hub presented no certificate.'));
        observed = sha256Hex(certificate.raw);
        if (pin && observed !== pin)
            return finish(
                makeError('CERT_CHANGED', 'Hub certificate changed. Confirm its new fingerprint before reconnecting.')
            );
        var body = options.body != null ? bufferFrom(options.body, 'utf8') : null;
        var head = [
            options.method + ' ' + options.path + ' HTTP/1.1',
            'Host: ' + target.address + ':' + port,
            'Accept: application/json',
            'User-Agent: ' + CLIENT_NAME,
            'Connection: close'
        ];
        if (options.token) head.push('Authorization: Bearer ' + options.token);
        if (body) {
            head.push('Content-Type: ' + (options.contentType || 'application/json'));
            head.push('Content-Length: ' + body.length);
        } else if (options.method === 'POST') {
            head.push('Content-Length: 0');
        }
        socket.write(head.join('\r\n') + '\r\n\r\n');
        if (body) socket.write(body);
    });
    socket.on('data', function (chunk) {
        if (observed === null) return; // never accept data before the pin check
        received += chunk.length;
        if (received > MAX_RESPONSE) return finish(makeError('TOO_LARGE', 'Hub response exceeded 2 MB.'));
        chunks.push(chunk);
        complete(false);
    });
    socket.on('end', function () {
        complete(true);
    });
    socket.on('close', function () {
        if (observed === null) finish(makeError('NETWORK', 'Hub closed the connection during the TLS handshake.'));
        else complete(true);
    });
    socket.on('error', function (error) {
        finish(makeError('NETWORK', 'Could not reach hub: ' + (error.code || error.message)));
    });
}

function parseJson(text, what) {
    try {
        return JSON.parse(text);
    } catch (error) {
        throw makeError('BAD_JSON', what + ' was not valid JSON.');
    }
}

function name(value) {
    return typeof value === 'string' && value.trim() ? value : '(unnamed)';
}

function checkStatus(target, callback) {
    request(target, { method: 'GET', path: '/v1/hub/status' }, function (error, response) {
        if (error) return callback(error);
        var status;
        try {
            status = parseJson(response.body, 'Hub status');
        } catch (parseError) {
            return callback(parseError);
        }
        if (!status || typeof status !== 'object' || (status.apiVersion == null && status.attributes == null))
            return callback(makeError('NOT_DIRIGERA', 'Address did not return a DIRIGERA hub status.'));
        var attributes = status.attributes || {};
        callback(null, {
            fingerprint: response.fingerprint,
            apiVersion: status.apiVersion || 'unknown',
            model: attributes.model || null,
            firmware: attributes.firmwareVersion || null,
            customName: attributes.customName || null
        });
    });
}

function beginPair(target, callback) {
    try {
        checkTarget(target, true);
    } catch (error) {
        return process.nextTick(function () {
            callback(error);
        });
    }
    var verifier = base64Url(crypto.randomBytes(96));
    var challenge = base64Url(crypto.createHash('sha256').update(verifier, 'ascii').digest());
    var path =
        '/v1/oauth/authorize?audience=homesmart.local&response_type=code&code_challenge=' +
        encodeURIComponent(challenge) +
        '&code_challenge_method=S256';
    request(target, { method: 'GET', path: path }, function (error, response) {
        if (error) return callback(error);
        var authorization;
        try {
            authorization = parseJson(response.body, 'Authorization response');
        } catch (parseError) {
            return callback(parseError);
        }
        if (!authorization || !authorization.code)
            return callback(makeError('NO_CODE', 'Hub did not return an authorization code.'));
        callback(null, { code: authorization.code, verifier: verifier, expires: Date.now() + 60000 });
    });
}

function completePair(target, pending, callback) {
    try {
        checkTarget(target, true);
    } catch (error) {
        return process.nextTick(function () {
            callback(error);
        });
    }
    if (!pending || Date.now() >= pending.expires)
        return process.nextTick(function () {
            callback(makeError('PAIR_EXPIRED', 'Pairing window expired. Start again.'));
        });
    var form = querystring.stringify({
        code: pending.code,
        name: CLIENT_NAME,
        grant_type: 'authorization_code',
        code_verifier: pending.verifier
    });
    request(
        target,
        { method: 'POST', path: '/v1/oauth/token', body: form, contentType: 'application/x-www-form-urlencoded' },
        function (error, response) {
            if (error) {
                if (/^HTTP_4/.test(error.code))
                    error.message += ' Press the hub action button, then complete pairing again.';
                return callback(error);
            }
            var token;
            try {
                token = parseJson(response.body, 'Token response');
            } catch (parseError) {
                return callback(parseError);
            }
            if (!token || !token.access_token)
                return callback(
                    makeError('NO_TOKEN', 'Hub did not return a token. Press its action button and retry.')
                );
            callback(null, { token: token.access_token });
        }
    );
}

// The hub rejects the token exchange until its physical action button is pressed.
// Retry only temporary authorization responses during the one-minute PKCE window.
function waitForPair(target, pending, isActive, callback) {
    return retryPair(
        pending,
        isActive,
        function (done) {
            completePair(target, pending, done);
        },
        callback,
        2000
    );
}

function retryPair(pending, isActive, exchange, callback, retryMs) {
    if (!pending)
        return process.nextTick(function () {
            callback(makeError('PAIR_EXPIRED', 'Start pairing again.'));
        });
    function attempt() {
        if (!isActive()) return callback(makeError('PAIR_CANCELLED', 'Pairing was cancelled.'));
        if (Date.now() >= pending.expires)
            return callback(makeError('PAIR_EXPIRED', 'No hub button press was detected within 60 seconds.'));
        exchange(function (error, result) {
            if (!isActive()) return callback(makeError('PAIR_CANCELLED', 'Pairing was cancelled.'));
            if (!error) return callback(null, result);
            if (error.code !== 'HTTP_400' && error.code !== 'HTTP_403' && error.code !== 'UNAUTHORIZED')
                return callback(error);
            if (Date.now() >= pending.expires)
                return callback(makeError('PAIR_EXPIRED', 'No hub button press was detected within 60 seconds.'));
            setTimeout(attempt, Math.min(retryMs, pending.expires - Date.now()));
        });
    }
    attempt();
}

function readInventory(target, token, callback) {
    try {
        checkTarget(target, true);
    } catch (error) {
        return process.nextTick(function () {
            callback(error);
        });
    }
    if (!token)
        return process.nextTick(function () {
            callback(makeError('NO_TOKEN', 'Pair with the hub first.'));
        });
    var paths = ['/v1/rooms', '/v1/devices', '/v1/scenes'];
    var lists = [];
    (function next(index) {
        if (index === paths.length) return finish();
        request(target, { method: 'GET', path: paths[index], token: token }, function (error, response) {
            if (error) return callback(error);
            var list;
            try {
                list = parseJson(response.body, paths[index]);
            } catch (parseError) {
                return callback(parseError);
            }
            if (!Array.isArray(list)) return callback(makeError('BAD_INVENTORY', 'Hub inventory was incomplete.'));
            lists.push(list);
            next(index + 1);
        });
    })(0);

    function finish() {
        var rooms = lists[0].filter(isObject).map(function (room) {
            return { id: String(room.id || ''), name: name(room.name) };
        });
        callback(null, {
            rooms: rooms,
            devices: lists[1].filter(isObject).map(deviceSummary),
            scenes: lists[2].filter(isObject).map(function (scene) {
                return { id: String(scene.id || ''), name: name(scene.info && scene.info.name) };
            })
        });
    }
}

function isObject(value) {
    return value !== null && typeof value === 'object';
}

function canReceive(device, attribute) {
    var list = device.capabilities && device.capabilities.canReceive;
    return Array.isArray(list) && list.indexOf(attribute) >= 0;
}

// Climate and air readings of IKEA environment sensors (VINDSTYRKA, ALPSTUGA, TIMMERFLOTTE), by
// the hub's attribute names as used by community clients; unconfirmed on a real hub, which is
// why the raw numeric attributes are passed along too (shown in Diagnostics).
var SENSOR_FIELDS = {
    temperature: 'currentTemperature', // °C
    humidity: 'currentRH', // %
    pm25: 'currentPM25', // µg/m³
    voc: 'vocIndex', // relative index, 100 = the sensor's 24-hour average
    co2: 'currentCO2', // ppm
    battery: 'batteryPercentage' // %
};
var CLIMATE_FIELDS = ['temperature', 'humidity', 'pm25', 'voc', 'co2'];
var RAW_LIMIT = 16;

var isNumber = function (value) {
    return typeof value === 'number' && isFinite(value);
};

// { temperature, humidity, pm25, voc, co2, battery } (only those present), or null when the
// device reports no climate reading (a remote with just a battery level is not a sensor here).
function sensorReadings(attributes) {
    var readings = {};
    Object.keys(SENSOR_FIELDS).forEach(function (key) {
        if (isNumber(attributes[SENSOR_FIELDS[key]])) readings[key] = attributes[SENSOR_FIELDS[key]];
    });
    var climate = CLIMATE_FIELDS.some(function (key) {
        return key in readings;
    });
    return climate ? readings : null;
}

// Every numeric attribute by its hub name, for checking what a sensor really sends.
function rawReadings(attributes) {
    var raw = {};
    Object.keys(attributes)
        .sort()
        .filter(function (key) {
            return isNumber(attributes[key]);
        })
        .slice(0, RAW_LIMIT)
        .forEach(function (key) {
            raw[key] = attributes[key];
        });
    return raw;
}

// The warmth range of a light in kelvin, { warm, cool }, or null. The hub reports it as
// colorTemperatureMin/Max; which of the two is the warmer end is not relied on.
function warmthRange(attributes) {
    var a = attributes.colorTemperatureMin;
    var b = attributes.colorTemperatureMax;
    if (!isNumber(a) || !isNumber(b) || a === b) return null;
    return { warm: Math.min(a, b), cool: Math.max(a, b) };
}

// What the UI needs of a hub device: identity, room and the state it can show or change.
function deviceSummary(device) {
    var range = warmthRange(isObject(device.attributes) ? device.attributes : {});
    var attributes = isObject(device.attributes) ? device.attributes : {};
    var room = isObject(device.room) ? device.room : {};
    return {
        id: String(device.id || ''),
        // Links the parts of one product that the hub lists as separate devices (a Matter sensor
        // can arrive as one device for temperature and another for humidity).
        relationId: typeof device.relationId === 'string' && device.relationId ? device.relationId : null,
        name: name(attributes.customName),
        type: String(device.deviceType || device.type || 'unknown'),
        roomId: room.id ? String(room.id) : null,
        roomName: typeof room.name === 'string' ? room.name : null,
        reachable: device.isReachable !== false,
        battery: isNumber(attributes.batteryPercentage)
            ? Math.max(0, Math.min(100, Math.round(attributes.batteryPercentage)))
            : null,
        isOn: typeof attributes.isOn === 'boolean' ? attributes.isOn : null,
        lightLevel: typeof attributes.lightLevel === 'number' ? attributes.lightLevel : null,
        canToggle: canReceive(device, 'isOn'),
        canDim: canReceive(device, 'lightLevel'),
        colorTemperature: isNumber(attributes.colorTemperature) ? attributes.colorTemperature : null,
        warmthRange: range,
        canWarmth: canReceive(device, 'colorTemperature') && range !== null,
        // Colour bulbs: hue in degrees (0–360), saturation 0–1; colorMode is 'color' or 'temperature'.
        colorHue: isNumber(attributes.colorHue) ? attributes.colorHue : null,
        colorSaturation: isNumber(attributes.colorSaturation) ? attributes.colorSaturation : null,
        colorMode: typeof attributes.colorMode === 'string' ? attributes.colorMode : null,
        canColor: canReceive(device, 'colorHue') && canReceive(device, 'colorSaturation'),
        sensor: sensorReadings(attributes),
        raw: /sensor/i.test(String(device.deviceType || device.type || '')) ? rawReadings(attributes) : null
    };
}

// Hub ids are UUID-like strings (sometimes with a "_1" suffix); anything else is refused
// before it can reach the request path.
var ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

function authorizedTarget(target, token, id) {
    checkTarget(target, true);
    if (!token) throw makeError('NO_TOKEN', 'Pair with the hub first.');
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) throw makeError('BAD_ID', 'Invalid hub item id.');
}

// Only these attributes may be sent, with these value checks.
function deviceAttributes(input) {
    var output = {};
    var count = 0;
    if (input && typeof input.isOn === 'boolean') {
        output.isOn = input.isOn;
        count++;
    }
    if (input && typeof input.lightLevel === 'number') {
        output.lightLevel = Math.max(1, Math.min(100, Math.round(input.lightLevel)));
        count++;
    }
    if (input && isNumber(input.colorHue)) {
        // degrees, wrapped into 0–359
        output.colorHue = ((Math.round(input.colorHue) % 360) + 360) % 360;
        count++;
    }
    if (input && isNumber(input.colorSaturation)) {
        // 0–1
        output.colorSaturation = Math.max(0, Math.min(1, Math.round(input.colorSaturation * 100) / 100));
        count++;
    }
    if (input && isNumber(input.colorTemperature)) {
        // kelvin; the light keeps itself within its own range
        output.colorTemperature = Math.max(1000, Math.min(10000, Math.round(input.colorTemperature)));
        count++;
    }
    if (!count) throw makeError('BAD_ATTRIBUTES', 'Nothing to change on the device.');
    return output;
}

// PATCH /v1/devices/{id} with [{ attributes: {...} }]. callback(error, { id, attributes })
function setDevice(target, token, id, attributes, callback) {
    var body;
    try {
        authorizedTarget(target, token, id);
        body = JSON.stringify([{ attributes: deviceAttributes(attributes) }]);
    } catch (error) {
        return process.nextTick(function () {
            callback(error);
        });
    }
    request(target, { method: 'PATCH', path: '/v1/devices/' + id, body: body, token: token }, function (error) {
        if (error) return callback(error);
        callback(null, { id: id, attributes: JSON.parse(body)[0].attributes });
    });
}

// POST /v1/scenes/{id}/trigger. callback(error, { id })
function triggerScene(target, token, id, callback) {
    try {
        authorizedTarget(target, token, id);
    } catch (error) {
        return process.nextTick(function () {
            callback(error);
        });
    }
    request(target, { method: 'POST', path: '/v1/scenes/' + id + '/trigger', token: token }, function (error) {
        if (error) return callback(error);
        callback(null, { id: id });
    });
}

module.exports = {
    request: request,
    checkStatus: checkStatus,
    beginPair: beginPair,
    completePair: completePair,
    waitForPair: waitForPair,
    retryPair: retryPair,
    readInventory: readInventory,
    setDevice: setDevice,
    triggerScene: triggerScene,
    validAddress: validAddress,
    validFingerprint: validFingerprint,
    parseResponse: parseResponse,
    base64Url: base64Url,
    sha256Hex: sha256Hex
};
