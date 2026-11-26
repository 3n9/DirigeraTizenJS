/* Input validation shared by the UI (Chrome 63) and the service (Node 4.4.3). ES5. */
(function (root, factory) {
    'use strict';
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DirigeraValidate = factory();
}(this, function () {
    'use strict';

    function validAddress(value) {
        if (typeof value !== 'string') return false;
        var match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
        if (!match) return false;
        for (var i = 1; i <= 4; i++) if (parseInt(match[i], 10) > 255) return false;
        return true;
    }

    function validFingerprint(value) {
        return typeof value === 'string' && /^[0-9A-Fa-f]{64}$/.test(value);
    }

    return { validAddress: validAddress, validFingerprint: validFingerprint };
}));
