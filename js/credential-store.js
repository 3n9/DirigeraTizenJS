/* The TV platform's secure KeyManager owns the pairing token. */
'use strict';

const NAME = 'dirigerajs.pairing-token';

// platform: the `tizen` object (needs keymanager and application).
module.exports = function createCredentialStore(platform) {
    function manager() {
        if (!platform || !platform.keymanager) throw new Error('Tizen KeyManager is unavailable.');
        return platform.keymanager;
    }

    function exists(keymanager) {
        const aliases = keymanager.getDataAliasList();
        let packageId = null;
        try {
            packageId = platform.application.getCurrentApplication().appInfo.packageId;
        } catch (error) {
            /* The alias name still works for this app. */
        }
        return aliases.some(
            alias => alias.name === NAME && (!packageId || !alias.packageId || alias.packageId === packageId)
        );
    }

    // Returns null on success, or the error.
    function clear() {
        try {
            const keymanager = manager();
            if (exists(keymanager)) keymanager.removeData({ name: NAME });
            return null;
        } catch (error) {
            return error;
        }
    }

    function save(token, callback) {
        if (typeof token !== 'string' || !token) return callback(new Error('Empty pairing token.'));
        try {
            const keymanager = manager();
            if (exists(keymanager)) keymanager.removeData({ name: NAME });
            keymanager.saveData(
                NAME,
                token,
                null,
                () => callback(null),
                error => callback(error || new Error('KeyManager save failed.'))
            );
        } catch (error) {
            callback(error);
        }
    }

    function load(callback) {
        try {
            const keymanager = manager();
            if (exists(keymanager)) return callback(null, keymanager.getData({ name: NAME }));
            callback(null, null);
        } catch (error) {
            callback(error, null);
        }
    }

    return { load, save, clear };
};
