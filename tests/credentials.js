'use strict';
var assert = require('assert');
var createStore = require('../js/credential-store.js');
var records = {};
var keymanager = {
    getDataAliasList: function () {
        return Object.keys(records).map(function (name) {
            return { name: name };
        });
    },
    getData: function (alias) {
        return records[alias.name];
    },
    removeData: function (alias) {
        delete records[alias.name];
    },
    saveData: function (name, value, password, onSuccess) {
        assert.strictEqual(password, null);
        records[name] = value;
        onSuccess();
    }
};
var store = createStore({ keymanager: keymanager });
var name = 'dirigerajs.pairing-token';
store.load(function (error, token) {
    assert.ifError(error);
    assert.strictEqual(token, null);
});
store.save('first-token', function (error) {
    assert.ifError(error);
});
store.load(function (error, token) {
    assert.ifError(error);
    assert.strictEqual(token, 'first-token');
});
store.save('new-token', function (error) {
    assert.ifError(error);
});
assert.strictEqual(records[name], 'new-token');
assert.ifError(store.clear());
assert.strictEqual(records[name], undefined);
assert.ifError(store.clear());
var failingStore = createStore({
    keymanager: {
        getDataAliasList: function () {
            return [];
        },
        saveData: function (alias, value, password, success, failure) {
            failure(new Error('secure storage failed'));
        }
    }
});
failingStore.save('new-token', function (error) {
    assert(error);
});
failingStore.load(function (error, token) {
    assert.ifError(error);
    assert.strictEqual(token, null);
});
createStore(null).load(function (error, token) {
    assert(error);
    assert.strictEqual(token, null);
});
assert.strictEqual(records[name], undefined);
console.log('KeyManager credential tests passed');
