/* Home-screen tiles as a pure function of store state: scenes first (one line of chips), then a
   section per room with its controllable devices, like a Home Assistant area dashboard.
   Tiles use the same shape as rows ({ key, id, title, detail, disabled }) so activation works
   the same way; `id` is the action: 'device' or 'scene'. Each tile also carries its place on
   screen ({ line, x }) for spatial remote navigation, and its section for the headings. */
'use strict';

const Climate = require('./climate.js');

const TILE_COLUMNS = 3; // devices per line; must match .tiles grid-template-columns in css/style.css

const byName = (a, b) => a.name.localeCompare(b.name);

function deviceDetail(device) {
    if (!device.reachable) return 'Unreachable';
    if (device.isOn === null) return '';
    if (!device.isOn) return 'Off';
    return device.canDim && device.lightLevel !== null ? 'On · ' + device.lightLevel + '%' : 'On';
}

const ICONS = { light: 'light', outlet: 'outlet', sensor: 'sensor' };
const deviceIcon = type => ICONS[type] || (/sensor/i.test(type) ? 'sensor' : 'device');

function sectionDetail(devices) {
    const on = devices.filter(device => device.reachable && device.isOn === true).length;
    return on ? on + ' on' : 'All off';
}

// Rooms by name, then devices without a known room. Only rooms with controllable devices.
function roomSections(inventory) {
    const devices = inventory.devices.filter(device => device.canToggle);
    const rooms = inventory.rooms.slice().sort(byName).map(room => ({ key: 'room-' + room.id, title: room.name, room, devices: [] }));
    const other = { key: 'no-room', title: 'Other devices', devices: [] };
    devices.forEach(device => {
        // By room id; otherwise by name (an id the rooms list does not know, or no id at all).
        let room = (device.roomId && rooms.filter(item => item.room && item.room.id === device.roomId)[0]) ||
            (device.roomName && rooms.filter(item => item.title === device.roomName)[0]);
        if (!room && device.roomName) { // a room the rooms list does not have: a section by its name
            room = { key: 'room-name-' + device.roomName, title: device.roomName, room: null, devices: [] };
            rooms.push(room);
        }
        (room || other).devices.push(device);
    });
    rooms.sort((a, b) => a.title.localeCompare(b.title));
    return rooms.concat([other]).filter(section => section.devices.length);
}

function buildTiles(state) {
    const inventory = state.inventory;
    if (!inventory || !state.settings.token) return [];
    const tiles = [];
    let line = 0;

    const scenes = inventory.scenes.slice().sort(byName);
    if (scenes.length) {
        const section = { key: 'scenes', kind: 'scenes', title: 'Scenes', detail: '' };
        const across = Math.max(scenes.length, TILE_COLUMNS);
        scenes.forEach((scene, index) => tiles.push({
            key: 'scene-' + scene.id, id: 'scene', sceneId: scene.id, icon: 'scene', title: scene.name,
            detail: 'OK to run', on: false, level: null, canDim: false, disabled: false,
            section, line, x: (index + 0.5) / across
        }));
        line++;
    }

    const sensors = Climate.sensorsOf(inventory);
    roomSections(inventory).forEach(room => {
        // The room's climate in its heading ("21.4°C · 45%"), like a Home Assistant area card.
        const climate = room.key === 'no-room' ? ''
            : Climate.climateText(Climate.summary(Climate.inRoom(sensors, room.room ? room.room.id : null, room.title)),
                state.settings.temperatureUnit);
        const section = { key: room.key, kind: 'room', title: room.title, climate, detail: sectionDetail(room.devices) };
        room.devices.sort(byName).forEach((device, index) => tiles.push({
            key: 'device-' + device.id, id: 'device', deviceId: device.id, icon: deviceIcon(device.type),
            title: device.name, detail: device.reachable ? '' : deviceDetail(device),
            on: device.reachable && device.isOn === true,
            level: device.canDim && device.isOn ? device.lightLevel : null,
            canDim: device.canDim, disabled: !device.reachable,
            section, line: line + Math.floor(index / TILE_COLUMNS), x: (index % TILE_COLUMNS + 0.5) / TILE_COLUMNS
        }));
        line += Math.ceil(room.devices.length / TILE_COLUMNS);
    });
    return tiles;
}

module.exports = { TILE_COLUMNS, buildTiles, deviceDetail, deviceIcon };
