/* Shared, dependency-free state and remote navigation rules (ES5). */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.DirigeraModel = factory();
}(this, function () {
    'use strict';

    var WALLPAPERS = ['midnight', 'ocean', 'forest'];

    function validAddress(value) {
        if (typeof value !== 'string') return false;
        var match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(value);
        if (!match) return false;
        for (var i = 1; i <= 4; i++) if (parseInt(match[i], 10) > 255) return false;
        return true;
    }

    function normalize(saved) {
        saved = saved && typeof saved === 'object' ? saved : {};
        var wallpaper = WALLPAPERS.indexOf(saved.wallpaper) >= 0 ? saved.wallpaper : 'midnight';
        var location = typeof saved.location === 'string' ? saved.location.replace(/^\s+|\s+$/g, '').slice(0, 80) : '';
        var fingerprint = typeof saved.fingerprint === 'string' && /^[0-9a-f]{64}$/i.test(saved.fingerprint)
            ? saved.fingerprint.toUpperCase() : null;
        return {
            address: validAddress(saved.address) ? saved.address : '',
            fingerprint: fingerprint,
            token: null,
            location: location,
            wallpaper: wallpaper
        };
    }

    function move(index, direction, count) {
        if (!count) return 0;
        return (index + direction + count) % count;
    }

    function publicState(state) {
        return { address: state.address, fingerprint: state.fingerprint,
            location: state.location, wallpaper: state.wallpaper };
    }

    function backTarget(page, region) {
        if (page === 'diagnostics') return 'dirigera';
        if (region === 'content') return 'tabs';
        return 'exit';
    }

    return { WALLPAPERS: WALLPAPERS, validAddress: validAddress, normalize: normalize,
        publicState: publicState,
        move: move, backTarget: backTarget };
}));
