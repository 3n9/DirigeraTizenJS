'use strict';
// Tizen web service (Node). The UI app sends JSON requests over a message port;
// this service performs the hub networking a browser page cannot do
// (self-signed HTTPS with certificate pinning, mDNS discovery).

var os = require('os');
var hub = require('./hub.js');
var mdns = require('./mdns.js');

var SERVICE_PORT = 'DIRIGERA_SERVICE';
var UI_PORT = 'DIRIGERA_UI';
var UI_APP_NAME = 'DirigeraJS';

var localPort = null;
var listenerId = null;
var pendingPair = null; // the PKCE verifier stays inside the service
var startedAt = Date.now();

function uiAppId() {
  try { return tizen.application.getCurrentApplication().appInfo.packageId + '.' + UI_APP_NAME; } catch (error) {
    return 'DrgTzJS001.' + UI_APP_NAME;
  }
}

function errorInfo(error) {
  return { code: error.code || error.name || 'ERROR', message: error.message || String(error), fingerprint: error.fingerprint || null };
}

function reply(id, error, result) {
  var payload = JSON.stringify({ id: id, ok: !error, error: error ? errorInfo(error) : null, result: result === undefined ? null : result });
  try {
    var remote = tizen.messageport.requestRemoteMessagePort(uiAppId(), UI_PORT);
    remote.sendMessage([{ key: 'reply', value: payload }]);
  } catch (sendError) {
    console.log('DirigeraJS service: reply failed: ' + sendError.message);
  }
}

function ipv4Interfaces() {
  var result = [];
  var interfaces = os.networkInterfaces();
  Object.keys(interfaces).forEach(function (name) {
    (interfaces[name] || []).forEach(function (entry) {
      if ((entry.family === 'IPv4' || entry.family === 4) && !entry.internal) result.push(name + ' ' + entry.address);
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
  var done = function (error, result) { reply(id, error, result); };
  try {
    switch (request.cmd) {
      case 'info':
        return done(null, {
          node: process.version,
          openssl: process.versions && process.versions.openssl || 'unknown',
          v8: process.versions && process.versions.v8 || 'unknown',
          platform: process.platform + '/' + process.arch,
          uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
          interfaces: ipv4Interfaces(),
          features: {
            bufferFrom: typeof Buffer.from === 'function' && Buffer.from !== Uint8Array.from,
            promise: typeof Promise === 'function',
            fingerprint256: 'available only on Node 9.8+ (not used)'
          }
        });
      case 'scan':
        return mdns.discover({ timeoutMs: args.timeoutMs || 4000 }, done);
      case 'status':
        return hub.checkStatus(target(args), done);
      case 'pairBegin':
        pendingPair = null;
        return hub.beginPair(target(args), function (error, pending) {
          if (error) return done(error);
          pending.address = args.address;
          pending.fingerprint = args.fingerprint;
          pendingPair = pending;
          done(null, { expiresInSeconds: Math.round((pending.expires - Date.now()) / 1000) });
        });
      case 'pairWait':
        if (!pendingPair || pendingPair.address !== args.address || pendingPair.fingerprint !== args.fingerprint)
          return done(new Error('Pairing target changed. Start again.'));
        var currentPair = pendingPair;
        return hub.waitForPair(target(args), currentPair, function () { return pendingPair === currentPair; },
          function (error, result) {
            if (pendingPair === currentPair) pendingPair = null;
            done(error, result);
          });
      case 'pairCancel':
        pendingPair = null;
        return done(null, { cancelled: true });
      case 'pairComplete':
        return hub.completePair(target(args), pendingPair, function (error, result) {
          if (!error) pendingPair = null;
          done(error, result);
        });
      case 'inventory':
        return hub.readInventory(target(args), args.token, done);
      case 'quit':
        done(null, { bye: true });
        return setTimeout(function () {
          try { tizen.application.getCurrentApplication().exit(); } catch (error) { /* already exiting */ }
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
  localPort = tizen.messageport.requestLocalMessagePort(SERVICE_PORT);
  listenerId = localPort.addMessagePortListener(function (data) {
    for (var i = 0; i < data.length; i++) {
      if (data[i].key !== 'request') continue;
      var request;
      try { request = JSON.parse(data[i].value); } catch (error) { continue; }
      handle(request);
    }
  });
};

module.exports.onRequest = function () {
  // Launched again by the UI; the message port is already listening.
};

module.exports.onExit = function () {
  console.log('DirigeraJS service: exit');
  if (localPort && listenerId !== null) {
    try { localPort.removeMessagePortListener(listenerId); } catch (error) { /* ignore */ }
  }
};
