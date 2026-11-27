'use strict';
// Tizen web service (Node). The UI app sends JSON requests over a message port;
// this service performs the hub networking a browser page cannot do
// (self-signed HTTPS with certificate pinning, mDNS discovery).

var os = require('os');
var hub = require('./hub.js');
var mdns = require('./mdns.js');
var protocol = require('../shared/protocol.js');

var COMMANDS = protocol.COMMANDS;
var WATCHDOG_INTERVAL_MS = 60 * 1000;

var localPort = null;
var listenerId = null;
var watchdog = null;
var pendingPair = null; // the PKCE verifier stays inside the service
var startedAt = Date.now();
var lastRequestAt = Date.now();

function packageId() {
    try {
        return tizen.application.getCurrentApplication().appInfo.packageId;
    } catch (error) {
        return null;
    }
}

function exitService(reason) {
    console.log('DirigeraJS service: exiting (' + reason + ')');
    try {
        tizen.application.getCurrentApplication().exit();
    } catch (error) {
        /* already exiting */
    }
}

function errorInfo(error) {
    return {
        code: error.code || error.name || 'ERROR',
        message: error.message || String(error),
        fingerprint: error.fingerprint || null
    };
}

function reply(id, error, result) {
    var payload = JSON.stringify({
        id: id,
        ok: !error,
        error: error ? errorInfo(error) : null,
        result: result === undefined ? null : result
    });
    try {
        var remote = tizen.messageport.requestTrustedRemoteMessagePort(protocol.uiAppId(packageId()), protocol.UI_PORT);
        remote.sendMessage([{ key: protocol.REPLY_KEY, value: payload }]);
    } catch (sendError) {
        console.log('DirigeraJS service: reply failed: ' + sendError.message);
    }
}

function ipv4Interfaces() {
    var result = [];
    var interfaces = os.networkInterfaces();
    Object.keys(interfaces).forEach(function (name) {
        (interfaces[name] || []).forEach(function (entry) {
            if ((entry.family === 'IPv4' || entry.family === 4) && !entry.internal)
                result.push(name + ' ' + entry.address);
        });
    });
    return result;
}

function target(args) {
    return { address: args.address, fingerprint: args.fingerprint || null };
}

function handle(request) {
    var id = request.id;
    var args = request.args || {};
    var done = function (error, result) {
        reply(id, error, result);
    };
    try {
        switch (request.cmd) {
            case COMMANDS.PING:
                return done(null, { uptimeSeconds: Math.round((Date.now() - startedAt) / 1000) });
            case COMMANDS.INFO:
                return done(null, {
                    node: process.version,
                    openssl: (process.versions && process.versions.openssl) || 'unknown',
                    v8: (process.versions && process.versions.v8) || 'unknown',
                    platform: process.platform + '/' + process.arch,
                    uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
                    interfaces: ipv4Interfaces(),
                    features: {
                        // eslint-disable-next-line no-restricted-properties -- feature probe only
                        bufferFrom: typeof Buffer.from === 'function' && Buffer.from !== Uint8Array.from,
                        promise: typeof Promise === 'function',
                        fingerprint256: 'available only on Node 9.8+ (not used)'
                    }
                });
            case COMMANDS.SCAN:
                return mdns.discover({ timeoutMs: args.timeoutMs || 4000 }, done);
            case COMMANDS.STATUS:
                return hub.checkStatus(target(args), done);
            case COMMANDS.PAIR_BEGIN:
                pendingPair = null;
                return hub.beginPair(target(args), function (error, pending) {
                    if (error) return done(error);
                    pending.address = args.address;
                    pending.fingerprint = args.fingerprint;
                    pendingPair = pending;
                    done(null, { expiresInSeconds: Math.round((pending.expires - Date.now()) / 1000) });
                });
            case COMMANDS.PAIR_WAIT:
                if (
                    !pendingPair ||
                    pendingPair.address !== args.address ||
                    pendingPair.fingerprint !== args.fingerprint
                )
                    return done(new Error('Pairing target changed. Start again.'));
                var currentPair = pendingPair;
                return hub.waitForPair(
                    target(args),
                    currentPair,
                    function () {
                        return pendingPair === currentPair;
                    },
                    function (error, result) {
                        if (pendingPair === currentPair) pendingPair = null;
                        done(error, result);
                    }
                );
            case COMMANDS.PAIR_CANCEL:
                pendingPair = null;
                return done(null, { cancelled: true });
            case COMMANDS.INVENTORY:
                return hub.readInventory(target(args), args.token, done);
            case COMMANDS.DEVICE_SET:
                return hub.setDevice(target(args), args.token, args.id, args.attributes, done);
            case COMMANDS.SCENE_TRIGGER:
                return hub.triggerScene(target(args), args.token, args.id, done);
            case COMMANDS.QUIT:
                done(null, { bye: true });
                return setTimeout(function () {
                    exitService('UI quit');
                }, 100);
            default:
                return done(new Error('Unknown command: ' + request.cmd));
        }
    } catch (error) {
        done(error);
    }
}

module.exports.onStart = function () {
    console.log('DirigeraJS service: start, node ' + process.version);
    localPort = tizen.messageport.requestTrustedLocalMessagePort(protocol.SERVICE_PORT);
    listenerId = localPort.addMessagePortListener(function (data) {
        lastRequestAt = Date.now();
        for (var i = 0; i < data.length; i++) {
            if (data[i].key !== protocol.REQUEST_KEY) continue;
            var request;
            try {
                request = JSON.parse(data[i].value);
            } catch (error) {
                continue;
            }
            handle(request);
        }
    });
    // The UI pings every HEARTBEAT_MS while it runs (dashboard mode keeps it alive forever).
    // If it goes silent (closed via Home, killed, suspended), stop instead of running unseen.
    watchdog = setInterval(function () {
        if (Date.now() - lastRequestAt > protocol.ORPHAN_AFTER_MS)
            exitService('UI silent for ' + protocol.ORPHAN_AFTER_MS / 60000 + ' min');
    }, WATCHDOG_INTERVAL_MS);
};

module.exports.onRequest = function () {
    // Launched again by the UI; the message port is already listening.
};

module.exports.onExit = function () {
    console.log('DirigeraJS service: exit');
    if (watchdog) clearInterval(watchdog);
    if (localPort && listenerId !== null) {
        try {
            localPort.removeMessagePortListener(listenerId);
        } catch (error) {
            /* ignore */
        }
    }
};
