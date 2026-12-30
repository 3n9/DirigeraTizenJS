/* Store part: the hub inventory and device control (Home tiles, light settings, scenes). */
'use strict';

const Protocol = require('../../shared/protocol.js');
const Climate = require('../climate.js');
const Colors = require('../colors.js');

const CMD = Protocol.COMMANDS;

function create(core) {
    const { platform, state, hub, changed, notice, canAct, hubArgs, handleError, run } = core;
    let controlVersion = 0; // advances on both optimistic changes and their replies
    const controls = {}; // deviceId -> { inFlight, queued, confirmed } for device changes
    core.onHubReset(() =>
        Object.keys(controls).forEach(id => {
            delete controls[id];
        })
    );

    const findDevice = id => (state.inventory ? state.inventory.devices.filter(device => device.id === id)[0] : null);

    function canControl() {
        if (state.settings.token && state.credentialReady) return true;
        notice('Pair with the hub first.', 'error');
        return false;
    }

    // A read overlapping a command may be stale. Pending commands also need the
    // original device object so a rollback is visible on the dashboard.
    function setInventory(inventory, version) {
        if (version !== controlVersion || Object.keys(controls).some(id => controls[id].inFlight)) return false;
        state.inventory = inventory;
        state.vocTrends = Climate.updateTrends(state.vocTrends, inventory, Date.now());
        return true;
    }

    function refreshInventory() {
        if (!canAct()) return;
        if (!state.settings.token) {
            notice('Pair with the hub first.', 'error');
            return;
        }
        const version = controlVersion;
        run('inventory', 'Inventory', CMD.INVENTORY, hubArgs({ token: state.settings.token }), 30000, inventory => {
            if (!setInventory(inventory, version)) {
                notice('Devices changed during the refresh. Please refresh again.');
                return;
            }
            notice(
                'Loaded ' +
                    inventory.rooms.length +
                    ' rooms, ' +
                    inventory.devices.length +
                    ' devices and ' +
                    inventory.scenes.length +
                    ' scenes.',
                'ok'
            );
        });
    }

    // The hub infers the mode from the attributes. Keep it local to the displayed
    // and confirmed states, out of the PATCH payload.
    function applyAttributes(target, attributes) {
        Object.assign(target, attributes);
        if ('colorTemperature' in attributes) target.colorMode = 'temperature';
        if ('colorHue' in attributes) target.colorMode = 'color';
    }

    // Shows the change at once, then sends it. Changes made while a request for the same device
    // is running are merged and sent next; on failure the device returns to its last
    // confirmed state.
    function changeDevice(device, attributes) {
        const control =
            controls[device.id] || (controls[device.id] = { inFlight: false, queued: null, confirmed: null });
        if (!control.confirmed) {
            control.confirmed = {
                isOn: device.isOn,
                lightLevel: device.lightLevel,
                colorTemperature: device.colorTemperature,
                colorHue: device.colorHue,
                colorSaturation: device.colorSaturation,
                colorMode: device.colorMode
            };
        }
        control.queued = Object.assign(control.queued || {}, attributes);
        // Only the most recent choice of white or colour should reach the bulb.
        if ('colorTemperature' in attributes) {
            delete control.queued.colorHue;
            delete control.queued.colorSaturation;
        }
        if ('colorHue' in attributes) delete control.queued.colorTemperature;

        // Keep the user's last warmth and hue when stepping between modes.
        applyAttributes(device, attributes);
        controlVersion++;
        changed();
        if (!control.inFlight) sendDeviceChange(device);
    }

    function sendDeviceChange(device) {
        const control = controls[device.id];
        const generation = hub.generation;
        const attributes = control.queued;
        control.queued = null;
        control.inFlight = true;
        platform.call(
            CMD.DEVICE_SET,
            hubArgs({ token: state.settings.token, id: device.id, attributes }),
            15000,
            error => {
                if (generation !== hub.generation) return;
                control.inFlight = false;
                controlVersion++;
                if (error) {
                    Object.assign(device, control.confirmed);
                    control.queued = null;
                    control.confirmed = null;
                    handleError('Changing ' + device.name, error);
                    changed();
                    return;
                }
                if (control.queued) {
                    applyAttributes(control.confirmed, attributes);
                    return sendDeviceChange(device);
                }
                control.confirmed = null;
            }
        );
    }

    function toggleDevice(id) {
        const device = findDevice(id);
        if (!device || !canControl()) return;
        if (!device.reachable) return notice(device.name + ' is unreachable.', 'error');
        changeDevice(device, { isOn: !device.isOn });
    }

    // direction: +1 or -1, in steps of 10%. Brightening a light that is off turns it on.
    function dimDevice(id, direction) {
        const device = findDevice(id);
        if (!device || !device.canDim || !device.reachable || !canControl()) return;
        const current = device.isOn ? device.lightLevel || 0 : 0;
        const level = Math.max(1, Math.min(100, Math.round((current + direction * 10) / 10) * 10 || 1));
        if (direction < 0 && !device.isOn) return;
        changeDevice(device, direction > 0 && !device.isOn ? { isOn: true, lightLevel: level } : { lightLevel: level });
    }

    // direction: +1 cooler or -1 warmer, in tenths of the light's own range (rounded to 10 K).
    function shiftWarmth(id, direction) {
        const device = findDevice(id);
        if (!device || !device.canWarmth || !device.reachable || !canControl()) return;
        const range = device.warmthRange;
        const step = Math.max(10, Math.round((range.cool - range.warm) / 10 / 10) * 10);
        const current = typeof device.colorTemperature === 'number' ? device.colorTemperature : range.warm;
        const kelvin = Math.max(range.warm, Math.min(range.cool, current + direction * step));
        if (kelvin === device.colorTemperature && device.colorMode !== 'color') return;
        changeDevice(device, { colorTemperature: kelvin });
    }

    // Colour bulbs: a preset (direction steps through them), or a hue or saturation step.
    function setColour(id, pick) {
        const device = findDevice(id);
        if (!device || !device.canColor || !device.reachable || !canControl()) return;
        const colour = pick(device);
        changeDevice(device, { colorHue: colour.hue, colorSaturation: colour.saturation });
    }
    const colourPreset = (id, direction) => setColour(id, device => Colors.stepPreset(device, direction));
    const shiftHue = (id, direction) => setColour(id, device => Colors.stepHue(device, direction));
    const shiftSaturation = (id, direction) => setColour(id, device => Colors.stepSaturation(device, direction));

    function triggerScene(id) {
        const scene = state.inventory ? state.inventory.scenes.filter(item => item.id === id)[0] : null;
        if (!scene || !canControl()) return;
        const generation = hub.generation;
        platform.call(CMD.SCENE_TRIGGER, hubArgs({ token: state.settings.token, id }), 15000, error => {
            if (generation !== hub.generation) return;
            if (error) handleError('Scene ' + scene.name, error);
            else notice('Scene "' + scene.name + '" started.', 'ok');
            if (!error) syncDevices(); // the scene changed lights; show their new state
        });
    }

    // Quiet inventory refresh for the Home tiles: no log entry unless the error changes.
    function syncDevices() {
        if (!state.settings.token || !state.credentialReady || state.operation || state.pairing.phase !== 'idle')
            return;
        const generation = hub.generation;
        const version = controlVersion;
        platform.call(CMD.INVENTORY, hubArgs({ token: state.settings.token }), 30000, (error, inventory) => {
            if (generation !== hub.generation) return;
            if (error) {
                const repeated = state.deviceSync.error === error.message;
                state.deviceSync = { error: error.message };
                if (error.code === 'UNAUTHORIZED' || error.code === 'CERT_CHANGED')
                    return handleError('Device update', error);
                if (repeated) changed();
                else notice('Device update failed: ' + error.message, 'error');
                return;
            }
            const recovered = state.deviceSync.error !== null;
            state.deviceSync = { error: null };
            setInventory(inventory, version);
            if (recovered) notice('Hub reachable again.', 'ok');
            else changed();
        });
    }

    return {
        refreshInventory,
        toggleDevice,
        dimDevice,
        shiftWarmth,
        colourPreset,
        shiftHue,
        shiftSaturation,
        triggerScene,
        syncDevices
    };
}

module.exports = { create };
