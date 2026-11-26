/* Home-screen tiles (controllable devices, then scenes) as a pure function of store state.
   Tiles use the same shape as rows ({ key, id, title, detail, disabled }) so navigation and
   activation work the same way; `id` is the action: 'device' or 'scene'. */
'use strict';

const TILE_COLUMNS = 3; // must match .tiles grid-template-columns in css/style.css

const byRoomThenName = (a, b) =>
    String(a.roomName || '~').localeCompare(String(b.roomName || '~')) || a.name.localeCompare(b.name);

function deviceDetail(device) {
    if (!device.reachable) return 'Unreachable';
    if (device.isOn === null) return '';
    if (!device.isOn) return 'Off';
    return device.canDim && device.lightLevel !== null ? 'On · ' + device.lightLevel + '%' : 'On';
}

function buildTiles(state) {
    const inventory = state.inventory;
    if (!inventory || !state.settings.token) return [];
    const devices = inventory.devices.filter(device => device.canToggle).slice().sort(byRoomThenName).map(device => ({
        key: 'device-' + device.id,
        id: 'device',
        deviceId: device.id,
        title: device.name,
        room: device.roomName || '',
        detail: deviceDetail(device),
        on: device.reachable && device.isOn === true,
        level: device.canDim && device.isOn ? device.lightLevel : null,
        canDim: device.canDim,
        disabled: !device.reachable
    }));
    const scenes = inventory.scenes.map(scene => ({
        key: 'scene-' + scene.id,
        id: 'scene',
        sceneId: scene.id,
        title: scene.name,
        room: 'Scene',
        detail: 'OK to run',
        on: false,
        level: null,
        canDim: false,
        disabled: false
    }));
    return devices.concat(scenes);
}

module.exports = { TILE_COLUMNS, buildTiles, deviceDetail };
