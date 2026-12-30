/* Store part: finding the hub, trusting its certificate, pairing and forgetting it. */
'use strict';

const Protocol = require('../../shared/protocol.js');
const Model = require('../model.js');
const Core = require('./core.js');

const CMD = Protocol.COMMANDS;
const HUB_PORT = 8443;
const idlePairing = Core.idlePairing;

function create(core, syncDevices) {
    const { platform, state, changed, notice, persist, canAct, requireAddress, hubArgs, dropToken, handleError, run } =
        core;
    let pairGeneration = 0;

    function stopPairing() {
        if (state.pairing.phase === 'idle') return;
        pairGeneration++;
        state.pairing = idlePairing();
        platform.call(CMD.PAIR_CANCEL, null, 5000, Core.noop);
    }

    // Forget everything tied to the current hub identity (token, pin, pending trust, pairing).
    function resetPairing() {
        if (!dropToken()) return false;
        stopPairing();
        state.settings.fingerprint = null;
        state.proposed = null;
        return true;
    }

    function setAddress(address) {
        if (!Model.validAddress(address)) {
            notice('Enter a valid IPv4 address.', 'error');
            return false;
        }
        if (address === state.settings.address) return true;
        if (!canAct() || !resetPairing()) return false;
        state.settings.address = address;
        persist();
        notice('Hub address updated; previous pairing cleared.');
        return true;
    }

    function pickHub(hub) {
        if (setAddress(hub.address) && hub.port !== HUB_PORT) {
            notice('Hub advertises port ' + hub.port + '; this app uses ' + HUB_PORT + '.');
        }
    }

    function scan() {
        if (!canAct()) return;
        run('scan', 'Hub discovery', CMD.SCAN, { timeoutMs: 4000 }, 15000, result => {
            state.hubs = result.hubs;
            notice(
                'Found ' + state.hubs.length + ' hub(s).' + (state.hubs.length ? '' : ' Enter the IP manually.'),
                state.hubs.length ? 'ok' : 'error'
            );
            result.notes.forEach(note => notice('Scan: ' + note));
        });
    }

    function checkStatus() {
        if (!canAct() || !requireAddress()) return;
        run('status', 'Hub status', CMD.STATUS, hubArgs(), 15000, status => {
            notice('Hub API ' + status.apiVersion + (status.model ? ' · ' + status.model : ''), 'ok');
            if (!state.settings.fingerprint) {
                state.proposed = { address: state.settings.address, fingerprint: status.fingerprint };
                notice('Compare the shown SHA-256 fingerprint with a trusted reading before accepting it.');
            }
        });
    }

    function trustProposed() {
        if (!canAct()) return;
        const proposed = state.proposed;
        if (!proposed || proposed.address !== state.settings.address) {
            notice('Check this hub again before trusting its certificate.', 'error');
            return;
        }
        if (!dropToken()) return;
        state.settings.fingerprint = proposed.fingerprint;
        state.proposed = null;
        persist();
        notice('Certificate trusted.', 'ok');
    }

    function startPairing() {
        if (!canAct()) return;
        if (!state.settings.fingerprint) {
            notice('Trust the hub certificate before pairing.', 'error');
            return;
        }
        const generation = ++pairGeneration;
        const current = () => generation === pairGeneration;
        state.pairing = { phase: 'starting', expiresAt: 0 };
        notice('Pairing start…');
        platform.call(CMD.PAIR_BEGIN, hubArgs(), 15000, (error, begun) => {
            if (!current()) return;
            if (error) {
                state.pairing = idlePairing();
                return handleError('Pairing start', error);
            }
            state.pairing = { phase: 'waiting', expiresAt: Date.now() + begun.expiresInSeconds * 1000 };
            notice(
                'Press the action button on your DIRIGERA hub. Waiting up to ' + begun.expiresInSeconds + ' seconds…',
                'ok'
            );
            platform.call(CMD.PAIR_WAIT, hubArgs(), 75000, (waitError, result) => {
                if (!current()) return;
                if (waitError) {
                    state.pairing = idlePairing();
                    return handleError('Pairing', waitError);
                }
                state.pairing = { phase: 'saving', expiresAt: 0 };
                // Old requests must not clear the replacement token, even before save completes.
                core.resetHubSession();
                changed();
                platform.credentials.save(result.token, saveError => {
                    if (!current()) return;
                    state.pairing = idlePairing();
                    if (saveError) {
                        notice(
                            'Pairing succeeded, but secure token storage failed. Pair again: ' + saveError.message,
                            'error'
                        );
                        return;
                    }
                    state.settings.token = result.token;
                    notice(
                        platform.preview
                            ? 'Sample pairing completed.'
                            : 'Paired. Token saved in ' + platform.tokenStoreName + '.',
                        'ok'
                    );
                    syncDevices();
                });
            });
        });
    }

    function cancelPairing() {
        if (state.pairing.phase === 'idle') return;
        stopPairing();
        notice('Pairing cancelled.');
    }

    function forgetPairing() {
        if (!canAct() || !resetPairing()) return;
        persist();
        notice('Pairing forgotten.', 'ok');
    }

    return { setAddress, pickHub, scan, checkStatus, trustProposed, startPairing, cancelPairing, forgetPairing };
}

module.exports = { create };
