/* The TV platform's secure KeyManager owns the pairing token. ES5. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory;
    else root.DirigeraCredentialStore = factory;
}(this, function (platform) {
    'use strict';
    var NAME = 'dirigerajs.pairing-token';

    function manager() {
        if (!platform || !platform.keymanager) throw new Error('Tizen KeyManager is unavailable.');
        return platform.keymanager;
    }
    function exists(keymanager) {
        var aliases = keymanager.getDataAliasList();
        var packageId = null;
        try { packageId = platform.application.getCurrentApplication().appInfo.packageId; }
        catch (error) { /* The alias name still works for this app. */ }
        for (var i = 0; i < aliases.length; i++) {
            if (aliases[i].name === NAME && (!packageId || !aliases[i].packageId || aliases[i].packageId === packageId)) return true;
        }
        return false;
    }
    function clear() {
        try {
            var keymanager = manager();
            if (exists(keymanager)) keymanager.removeData({ name: NAME });
            return null;
        } catch (error) { return error; }
    }
    function save(token, callback) {
        if (typeof token !== 'string' || !token) return callback(new Error('Empty pairing token.'));
        try {
            var keymanager = manager();
            if (exists(keymanager)) keymanager.removeData({ name: NAME });
            keymanager.saveData(NAME, token, null,
                function () { callback(null); },
                function (error) { callback(error || new Error('KeyManager save failed.')); });
        } catch (error) { callback(error); }
    }
    function load(callback) {
        try {
            var keymanager = manager();
            if (exists(keymanager)) return callback(null, keymanager.getData({ name: NAME }));
            callback(null, null);
        } catch (error) { callback(error, null); }
    }
    return { load: load, save: save, clear: clear };
}));
