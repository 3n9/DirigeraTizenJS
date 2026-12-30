/* App state and actions, independent of the DOM. The UI renders `state` and calls actions;
   every change notifies subscribers. Works with platform/tizen.js or platform/preview.js.
   The parts live in store/: core (state, log, shared checks), settings, weather, pairing,
   devices and service; this file joins them into one store with the same API as before. */
'use strict';

const Core = require('./store/core.js');
const Settings = require('./store/settings.js');
const WeatherPart = require('./store/weather.js');
const Pairing = require('./store/pairing.js');
const Devices = require('./store/devices.js');
const Service = require('./store/service.js');

// options: { log(text) } for console output
function create(platform, options) {
    const core = Core.create(platform, options);
    const weather = WeatherPart.create(core);
    const devices = Devices.create(core);
    const service = Service.create(core, { refreshWeather: weather.refreshWeather, syncDevices: devices.syncDevices });
    return Object.assign(
        { state: core.state, subscribe: core.subscribe, notice: core.notice, isBusy: core.isBusy },
        service,
        Settings.create(core),
        weather,
        Pairing.create(core, devices.syncDevices),
        devices
    );
}

module.exports = { create };
