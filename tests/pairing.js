'use strict';
var assert = require('assert');
var hub = require('../service/hub.js');
var attempts = 0;
var pending = { expires: Date.now() + 1000 };

hub.retryPair(
    pending,
    function () {
        return true;
    },
    function (done) {
        attempts++;
        if (attempts === 1) return done({ code: 'HTTP_403' });
        done(null, { token: 'sample-token' });
    },
    function (error, result) {
        assert.ifError(error);
        assert.strictEqual(attempts, 2);
        assert.strictEqual(result.token, 'sample-token');

        hub.retryPair(
            pending,
            function () {
                return false;
            },
            function () {
                throw new Error('Cancelled pairing must not exchange a code');
            },
            function (cancelError) {
                assert.strictEqual(cancelError.code, 'PAIR_CANCELLED');
                hub.retryPair(
                    { expires: Date.now() - 1 },
                    function () {
                        return true;
                    },
                    function () {
                        throw new Error('Expired pairing must not exchange a code');
                    },
                    function (expiryError) {
                        assert.strictEqual(expiryError.code, 'PAIR_EXPIRED');
                        console.log('Automatic pairing retry tests passed');
                    },
                    1
                );
            },
            1
        );
    },
    5
);
