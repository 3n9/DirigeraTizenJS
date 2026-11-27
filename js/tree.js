/* The hub inventory as a tree of rooms (then "No room" and "Scenes") with their devices,
   flattened to the nodes currently visible. `expanded` maps group ids to true. Pure. */
'use strict';

const { deviceDetail, deviceIcon } = require('./tiles.js');
const Climate = require('./climate.js');

const NO_ROOM = 'no-room';
const SCENES = 'scenes';

const byName = (a, b) => a.name.localeCompare(b.name);

// Readable names for the hub's device types; unknown types are shown as they are.
const TYPE_NAMES = {
    light: 'light',
    outlet: 'outlet',
    blinds: 'blind',
    airPurifier: 'air purifier',
    speaker: 'speaker',
    lightController: 'remote',
    blindsController: 'remote',
    soundController: 'remote',
    shortcutController: 'shortcut button',
    environmentSensor: 'sensor',
    motionSensor: 'motion sensor',
    occupancySensor: 'motion sensor',
    lightSensor: 'light sensor',
    openCloseSensor: 'door sensor',
    waterSensor: 'leak sensor',
    sensor: 'sensor'
};
const typeName = type => TYPE_NAMES[type] || type;

// Battery level of a device that reports one (remotes, sensors, blinds), or null.
const batteryOf = device =>
    typeof device.battery === 'number'
        ? device.battery
        : device.sensor && typeof device.sensor.battery === 'number'
          ? device.sensor.battery
          : null;
const lowBattery = device => batteryOf(device) !== null && batteryOf(device) <= Climate.LIMITS.batteryLow;

// A room line shows only how many devices it has; their state, readings and batteries are on
// the device lines, seen when the room is opened.
function groupDetail(devices) {
    return devices.length + (devices.length === 1 ? ' device' : ' devices');
}

function deviceNode(device, groupId, temperatureUnit) {
    const state = deviceDetail(device);
    return {
        key: 'device-' + device.id,
        kind: 'item',
        groupId,
        depth: 1,
        title: device.name,
        icon: deviceIcon(device.type),
        detail: device.sensor
            ? Climate.shortText(device, temperatureUnit) || 'Sensor'
            : [typeName(device.type), state].filter(Boolean).join(' · '),
        dim: !device.reachable,
        battery: batteryOf(device),
        lowBattery: lowBattery(device),
        on: device.reachable && device.isOn === true
    };
}

// Groups in display order: rooms by name, then devices without a known room, then scenes.
function groups(inventory, temperatureUnit) {
    const rooms = inventory.rooms
        .slice()
        .sort(byName)
        .map(room => ({ id: 'room-' + room.id, name: room.name, room, devices: [] }));
    const noRoom = { id: NO_ROOM, name: 'No room', devices: [] };
    Climate.combineDevices(inventory.devices).forEach(device => {
        // a sensor's parts are one device
        const group =
            rooms.filter(
                item =>
                    (device.roomId && item.room.id === device.roomId) ||
                    (!device.roomId && device.roomName && item.name === device.roomName)
            )[0] || noRoom;
        group.devices.push(device);
    });
    const list = rooms.concat(noRoom.devices.length ? [noRoom] : []).map(group => ({
        id: group.id,
        title: group.name,
        detail: groupDetail(group.devices),
        icon: group.id === NO_ROOM ? 'device' : 'room',
        children: group.devices
            .slice()
            .sort(byName)
            .map(device => deviceNode(device, group.id, temperatureUnit))
    }));
    if (inventory.scenes.length) {
        list.push({
            id: SCENES,
            title: 'Scenes',
            icon: 'scene',
            detail: inventory.scenes.length + (inventory.scenes.length === 1 ? ' scene' : ' scenes'),
            children: inventory.scenes
                .slice()
                .sort(byName)
                .map(scene => ({
                    key: 'scene-' + scene.id,
                    kind: 'item',
                    groupId: SCENES,
                    depth: 1,
                    title: scene.name,
                    detail: 'Scene',
                    dim: false,
                    icon: 'scene'
                }))
        });
    }
    return list;
}

function buildTree(inventory, expanded, temperatureUnit) {
    if (!inventory) return [];
    const open = expanded || {};
    const nodes = [];
    groups(inventory, temperatureUnit).forEach(group => {
        const isOpen = open[group.id] === true;
        nodes.push({
            key: 'group-' + group.id,
            kind: 'group',
            groupId: group.id,
            depth: 0,
            title: group.title,
            icon: group.icon,
            detail: group.detail,
            expanded: isOpen,
            childCount: group.children.length
        });
        if (isOpen) nodes.push(...group.children);
    });
    return nodes;
}

// Physical devices (a sensor's parts count once) and how many of them have a low battery.
function deviceCounts(inventory) {
    const devices = inventory ? Climate.combineDevices(inventory.devices) : [];
    return { devices: devices.length, lowBattery: devices.filter(lowBattery).length };
}

module.exports = { buildTree, deviceCounts, typeName, NO_ROOM, SCENES };
