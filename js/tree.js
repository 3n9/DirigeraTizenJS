/* The hub inventory as a tree of rooms (then "No room" and "Scenes") with their devices,
   flattened to the nodes currently visible. `expanded` maps group ids to true. Pure. */
'use strict';

const { deviceDetail, deviceIcon } = require('./tiles.js');
const Climate = require('./climate.js');

const NO_ROOM = 'no-room';
const SCENES = 'scenes';

const byName = (a, b) => a.name.localeCompare(b.name);

function groupDetail(devices) {
    const on = devices.filter(device => device.reachable && device.isOn === true).length;
    const offline = devices.filter(device => !device.reachable).length;
    const climate = Climate.climateText(Climate.summary(devices.filter(device => device.sensor)));
    return [climate, devices.length + (devices.length === 1 ? ' device' : ' devices'),
        on ? on + ' on' : '', offline ? offline + ' unreachable' : ''].filter(Boolean).join(' · ');
}

function deviceNode(device, groupId) {
    const state = deviceDetail(device);
    return {
        key: 'device-' + device.id, kind: 'item', groupId, depth: 1, title: device.name, icon: deviceIcon(device.type),
        detail: device.sensor ? Climate.shortText(device) || 'Sensor' : [device.type, state].filter(Boolean).join(' · '),
        dim: !device.reachable,
        on: device.reachable && device.isOn === true
    };
}

// Groups in display order: rooms by name, then devices without a known room, then scenes.
function groups(inventory) {
    const rooms = inventory.rooms.slice().sort(byName).map(room => ({ id: 'room-' + room.id, name: room.name, room, devices: [] }));
    const noRoom = { id: NO_ROOM, name: 'No room', devices: [] };
    Climate.combineDevices(inventory.devices).forEach(device => { // a sensor's parts are one device
        const group = rooms.filter(item => (device.roomId && item.room.id === device.roomId) ||
            (!device.roomId && device.roomName && item.name === device.roomName))[0] || noRoom;
        group.devices.push(device);
    });
    const list = rooms.concat(noRoom.devices.length ? [noRoom] : []).map(group => ({
        id: group.id, title: group.name, detail: groupDetail(group.devices), icon: group.id === NO_ROOM ? 'device' : 'room',
        children: group.devices.slice().sort(byName).map(device => deviceNode(device, group.id))
    }));
    if (inventory.scenes.length) {
        list.push({
            id: SCENES, title: 'Scenes', icon: 'scene', detail: inventory.scenes.length + (inventory.scenes.length === 1 ? ' scene' : ' scenes'),
            children: inventory.scenes.slice().sort(byName).map(scene => ({
                key: 'scene-' + scene.id, kind: 'item', groupId: SCENES, depth: 1, title: scene.name, detail: 'Scene', dim: false, icon: 'scene'
            }))
        });
    }
    return list;
}

function buildTree(inventory, expanded) {
    if (!inventory) return [];
    const open = expanded || {};
    const nodes = [];
    groups(inventory).forEach(group => {
        const isOpen = open[group.id] === true;
        nodes.push({ key: 'group-' + group.id, kind: 'group', groupId: group.id, depth: 0, title: group.title, icon: group.icon,
            detail: group.detail, expanded: isOpen, childCount: group.children.length });
        if (isOpen) nodes.push(...group.children);
    });
    return nodes;
}

module.exports = { buildTree, NO_ROOM, SCENES };
