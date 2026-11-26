/* UI <-> service message protocol, shared by both sides. ES5. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DirigeraProtocol = factory();
}(this, function () {
    'use strict';

    var DEFAULT_PACKAGE_ID = 'DrgTzJS001';
    var UI_APP_NAME = 'DirigeraJS';
    var SERVICE_APP_NAME = 'HubService';

    function appId(packageId, name) { return (packageId || DEFAULT_PACKAGE_ID) + '.' + name; }

    return {
        DEFAULT_PACKAGE_ID: DEFAULT_PACKAGE_ID,
        // Trusted message ports: only apps signed with the same certificate can connect.
        SERVICE_PORT: 'DIRIGERA_SERVICE',
        UI_PORT: 'DIRIGERA_UI',
        REQUEST_KEY: 'request',
        REPLY_KEY: 'reply',
        // The UI pings while it runs; the service exits once the UI has been silent this long
        // (app closed via Home, killed, or suspended in the background).
        HEARTBEAT_MS: 60 * 1000,
        ORPHAN_AFTER_MS: 10 * 60 * 1000,
        COMMANDS: {
            PING: 'ping',
            INFO: 'info',
            SCAN: 'scan',
            STATUS: 'status',
            PAIR_BEGIN: 'pairBegin',
            PAIR_WAIT: 'pairWait',
            PAIR_CANCEL: 'pairCancel',
            INVENTORY: 'inventory',
            QUIT: 'quit'
        },
        uiAppId: function (packageId) { return appId(packageId, UI_APP_NAME); },
        serviceAppId: function (packageId) { return appId(packageId, SERVICE_APP_NAME); }
    };
}));
