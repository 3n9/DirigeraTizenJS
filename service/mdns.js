'use strict';
// Minimal one-shot mDNS / DNS-SD browser over dgram (ES5, old Node).
// Sends PTR queries from an ephemeral port (RFC 6762 §6.7 "legacy unicast":
// responders reply directly to that port) and, when the OS allows it, also
// listens on 224.0.0.251:5353 for multicast answers.

var dgram = require('dgram');

var MDNS_ADDRESS = '224.0.0.251';
var MDNS_PORT = 5353;
var TYPE_A = 1;
var TYPE_PTR = 12;
var TYPE_SRV = 33;
var DEFAULT_SERVICES = ['_ihsp._tcp.local', '_dirigera._tcp.local'];

function allocBuffer(size) {
    // eslint-disable-next-line no-restricted-properties -- this is the guarded helper
    if (typeof Buffer.alloc === 'function') return Buffer.alloc(size);
    var buffer = new Buffer(size);
    buffer.fill(0);
    return buffer;
}

function encodeName(name) {
    var labels = name.replace(/\.$/, '').split('.');
    var parts = [];
    labels.forEach(function (label) {
        var bytes = allocBuffer(Buffer.byteLength(label, 'utf8') + 1);
        bytes[0] = bytes.length - 1;
        bytes.write(label, 1, 'utf8');
        parts.push(bytes);
    });
    parts.push(allocBuffer(1));
    return Buffer.concat(parts);
}

function buildQuery(services, id) {
    var header = allocBuffer(12);
    header.writeUInt16BE(id & 0xffff, 0);
    header.writeUInt16BE(services.length, 4); // QDCOUNT
    var parts = [header];
    services.forEach(function (service) {
        parts.push(encodeName(service));
        var tail = allocBuffer(4);
        tail.writeUInt16BE(TYPE_PTR, 0);
        tail.writeUInt16BE(0x8001, 2); // class IN with the "unicast response" bit
        parts.push(tail);
    });
    return Buffer.concat(parts);
}

function readName(buffer, offset) {
    var labels = [];
    var next = -1;
    var jumps = 0;
    for (;;) {
        if (offset >= buffer.length) throw new Error('Name runs past packet end');
        var length = buffer[offset];
        if (length === 0) {
            offset += 1;
            break;
        }
        if ((length & 0xc0) === 0xc0) {
            if (offset + 1 >= buffer.length || ++jumps > 32) throw new Error('Bad name pointer');
            if (next < 0) next = offset + 2;
            offset = ((length & 0x3f) << 8) | buffer[offset + 1];
            continue;
        }
        if (offset + 1 + length > buffer.length) throw new Error('Label runs past packet end');
        labels.push(buffer.toString('utf8', offset + 1, offset + 1 + length));
        offset += 1 + length;
    }
    return { name: labels.join('.'), next: next >= 0 ? next : offset };
}

// Returns {records: [{name, type, data}]} for every answer/authority/additional record.
function parsePacket(buffer) {
    if (buffer.length < 12) throw new Error('Packet too short');
    var flags = buffer.readUInt16BE(2);
    var questions = buffer.readUInt16BE(4);
    var total = buffer.readUInt16BE(6) + buffer.readUInt16BE(8) + buffer.readUInt16BE(10);
    var offset = 12;
    var records = [];
    for (var q = 0; q < questions; q++) offset = readName(buffer, offset).next + 4;
    for (var r = 0; r < total; r++) {
        var owner = readName(buffer, offset);
        offset = owner.next;
        if (offset + 10 > buffer.length) throw new Error('Record header runs past packet end');
        var type = buffer.readUInt16BE(offset);
        var length = buffer.readUInt16BE(offset + 8);
        var start = offset + 10;
        if (start + length > buffer.length) throw new Error('Record data runs past packet end');
        var data = null;
        if (type === TYPE_A && length === 4) {
            data = buffer[start] + '.' + buffer[start + 1] + '.' + buffer[start + 2] + '.' + buffer[start + 3];
        } else if (type === TYPE_PTR) {
            data = readName(buffer, start).name;
        } else if (type === TYPE_SRV && length >= 7) {
            data = { port: buffer.readUInt16BE(start + 4), target: readName(buffer, start + 6).name };
        }
        if (data !== null) records.push({ name: owner.name, type: type, data: data });
        offset = start + length;
    }
    return { response: (flags & 0x8000) !== 0, records: records };
}

function lower(name) {
    return String(name).toLowerCase();
}

// options: {services?, timeoutMs?}; callback(error, {hubs:[{name,address,port,service}], notes:[...]})
function discover(options, callback) {
    options = options || {};
    var services = options.services || DEFAULT_SERVICES;
    var timeoutMs = options.timeoutMs || 4000;
    var notes = [];
    var sockets = [];
    var ptr = {}; // instance -> service type
    var srv = {}; // instance -> {port, target}
    var hosts = {}; // host -> IPv4
    var senders = {}; // instance -> packet source address
    var packets = 0;
    var finished = false;
    var timers = [];
    var query = buildQuery(services, Math.floor(Math.random() * 0xffff));

    function onMessage(message, remote) {
        var parsed;
        try {
            parsed = parsePacket(message);
        } catch (error) {
            return;
        }
        if (!parsed.response) return;
        packets += 1;
        parsed.records.forEach(function (record) {
            var owner = lower(record.name);
            if (record.type === TYPE_PTR) {
                services.forEach(function (service) {
                    if (owner === lower(service)) ptr[lower(record.data)] = service;
                });
                senders[lower(record.data)] = senders[lower(record.data)] || remote.address;
            } else if (record.type === TYPE_SRV) {
                srv[owner] = record.data;
                senders[owner] = senders[owner] || remote.address;
            } else if (record.type === TYPE_A) {
                hosts[owner] = record.data;
            }
        });
    }

    function send(socket) {
        socket.send(query, 0, query.length, MDNS_PORT, MDNS_ADDRESS, function (error) {
            if (error) notes.push('send failed: ' + (error.code || error.message));
        });
    }

    function finish() {
        if (finished) return;
        finished = true;
        timers.forEach(clearTimeout);
        sockets.forEach(function (socket) {
            try {
                socket.close();
            } catch (error) {
                /* already closed */
            }
        });
        var seen = {};
        var hubs = [];
        Object.keys(srv).forEach(function (instance) {
            var service = ptr[instance];
            if (!service) {
                services.forEach(function (type) {
                    var suffix = '.' + lower(type);
                    if (instance.slice(-suffix.length) === suffix) service = type;
                });
            }
            if (!service) return;
            var record = srv[instance];
            var address = hosts[lower(record.target)] || senders[instance];
            if (!address || seen[address + ':' + record.port]) return;
            seen[address + ':' + record.port] = true;
            hubs.push({ name: instance.split('.')[0], address: address, port: record.port, service: service });
        });
        notes.push(packets + ' mDNS response packet(s) received');
        callback(null, { hubs: hubs, notes: notes });
    }

    // 1) Ephemeral port: works even when the system mDNS daemon owns 5353.
    try {
        var unicast = dgram.createSocket('udp4');
        unicast.on('message', onMessage);
        unicast.on('error', function (error) {
            notes.push('unicast socket: ' + (error.code || error.message));
        });
        unicast.bind(0, function () {
            send(unicast);
            timers.push(
                setTimeout(function () {
                    if (!finished) send(unicast);
                }, 1000)
            );
            timers.push(
                setTimeout(function () {
                    if (!finished) send(unicast);
                }, 2200)
            );
        });
        sockets.push(unicast);
    } catch (error) {
        notes.push('unicast socket unavailable: ' + error.message);
    }

    // 2) Shared 5353 listener for multicast replies; optional.
    try {
        var shared = dgram.createSocket({ type: 'udp4', reuseAddr: true });
        shared.on('message', onMessage);
        shared.on('error', function (error) {
            notes.push('port 5353 listener: ' + (error.code || error.message));
        });
        shared.bind(MDNS_PORT, function () {
            try {
                shared.addMembership(MDNS_ADDRESS);
            } catch (error) {
                notes.push('multicast join failed: ' + (error.code || error.message));
            }
        });
        sockets.push(shared);
    } catch (error) {
        notes.push('port 5353 listener unavailable: ' + error.message);
    }

    if (!sockets.length)
        return process.nextTick(function () {
            callback(new Error('UDP sockets are not available in this service.'));
        });
    timers.push(setTimeout(finish, timeoutMs));
}

module.exports = {
    discover: discover,
    buildQuery: buildQuery,
    parsePacket: parsePacket,
    encodeName: encodeName,
    DEFAULT_SERVICES: DEFAULT_SERVICES
};
