/* Shared, dependency-free state and remote navigation rules (ES5). */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../shared/validate.js'));
    else root.DirigeraModel = factory(root.DirigeraValidate);
}(this, function (Validate) {
    'use strict';

    var WALLPAPERS = ['midnight', 'ocean', 'forest'];

    var validAddress = Validate.validAddress;

    function normalize(saved) {
        saved = saved && typeof saved === 'object' ? saved : {};
        var wallpaper = WALLPAPERS.indexOf(saved.wallpaper) >= 0 ? saved.wallpaper : 'midnight';
        var location = typeof saved.location === 'string' ? saved.location.replace(/^\s+|\s+$/g, '').slice(0, 80) : '';
        var fingerprint = Validate.validFingerprint(saved.fingerprint)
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
