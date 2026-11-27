'use strict';
const assert = require('assert');
const Audio = require('../js/navigation-sound.js');

function setup(initialState) {
    let time = 0;
    const contexts = [],
        errors = [];
    class Context {
        constructor(options) {
            this.options = options;
            this.state = initialState || 'running';
            this.currentTime = 10;
            this.destination = {};
            this.sources = [];
            this.resumes = [];
            contexts.push(this);
        }
        resume() {
            return new Promise((resolve, reject) => {
                this.resumes.push({
                    resolve: () => {
                        this.state = 'running';
                        resolve();
                    },
                    reject
                });
            });
        }
        suspend() {
            this.state = 'suspended';
            return Promise.resolve();
        }
        close() {
            this.state = 'closed';
            return Promise.resolve();
        }
        createOscillator() {
            const source = {
                frequency: {
                    setValueAtTime(value) {
                        source.frequencyValue = value;
                    }
                },
                connect() {},
                disconnect() {
                    source.disconnected = true;
                },
                start(at) {
                    source.startedAt = at;
                },
                stop(at) {
                    source.stoppedAt = at;
                }
            };
            this.sources.push(source);
            return source;
        }
        createGain() {
            const gain = {
                gain: {
                    setValueAtTime() {},
                    linearRampToValueAtTime(value) {
                        gain.peak = value;
                    },
                    exponentialRampToValueAtTime() {}
                },
                connect() {},
                disconnect() {
                    gain.disconnected = true;
                }
            };
            this.lastGain = gain;
            return gain;
        }
    }
    const sound = Audio.create({ AudioContext: Context, performance: { now: () => time } }, error =>
        errors.push(error)
    );
    sound.configure(true, 'medium');
    return {
        sound,
        contexts,
        errors,
        advance: ms => {
            time += ms;
        }
    };
}

async function run() {
    const a = setup();
    a.sound.configure(false, 'medium');
    await a.sound.play('move');
    assert.strictEqual(a.contexts.length, 0, 'disabled sounds never initialize audio');
    await a.sound.test();
    assert.strictEqual(a.contexts[0].sources.length, 1, 'explicit preview works while disabled');
    a.sound.configure(true, 'medium');
    await a.sound.play('move');
    const c = a.contexts[0],
        source = c.sources[1];
    assert.strictEqual(c.options.latencyHint, 'interactive');
    assert.strictEqual(c.lastGain.peak, 0.16);
    assert.strictEqual(source.type, 'triangle');
    assert(Math.abs(source.stoppedAt - source.startedAt - 0.09) < 0.0001);
    const gain = c.lastGain;
    source.onended();
    assert(source.disconnected && gain.disconnected, 'ended nodes are disconnected');
    await a.sound.play('move', true);
    assert.strictEqual(c.sources.length, 2, 'rapid repeats are throttled');
    await a.sound.play('action', false);
    assert.strictEqual(c.sources.length, 3, 'a distinct press is not throttled');
    assert.strictEqual(c.sources[2].frequencyValue, 1040);
    a.sound.configure(true, 'high');
    await a.sound.play('back');
    assert.strictEqual(c.lastGain.peak, Audio.LEVELS.high);
    assert.strictEqual(c.sources[3].frequencyValue, 580);

    const b = setup('suspended');
    const p1 = b.sound.play('move');
    b.advance(60);
    const p2 = b.sound.play('action');
    const suspended = b.contexts[0];
    assert.strictEqual(suspended.resumes.length, 1, 'concurrent requests share one resume');
    assert.strictEqual(suspended.sources.length, 0, 'no scheduling while suspended');
    suspended.resumes[0].resolve();
    await Promise.all([p1, p2]);
    assert.strictEqual(suspended.sources.length, 1, 'only the newest pending tick is played');
    assert.strictEqual(suspended.sources[0].frequencyValue, 1040);

    const stale = setup('suspended');
    const pending = stale.sound.play('move');
    stale.advance(200);
    stale.contexts[0].resumes[0].resolve();
    await pending;
    assert.strictEqual(stale.contexts[0].sources.length, 0, 'stale feedback is discarded');
    await stale.sound.play('move');
    assert.strictEqual(stale.contexts[0].sources.length, 1, 'next press plays immediately once running');

    const disabled = setup('suspended');
    const waiting = disabled.sound.play('move');
    disabled.sound.configure(false, 'medium');
    disabled.contexts[0].resumes[0].resolve();
    await waiting;
    assert.strictEqual(disabled.contexts[0].sources.length, 0, 'disabling cancels pending feedback');

    const failure = setup('suspended');
    let failed = failure.sound.play('move');
    failure.contexts[0].resumes[0].reject(new Error('unavailable'));
    await failed;
    failed = failure.sound.play('move');
    failure.contexts[0].resumes[1].reject(new Error('unavailable'));
    await failed;
    assert.deepStrictEqual(failure.errors, ['unavailable'], 'resume failures are handled and reported once');
    const retry = failure.sound.play('move');
    failure.contexts[0].resumes[2].resolve();
    await retry;
    assert.strictEqual(failure.contexts[0].sources.length, 1, 'failed resume can recover on the next gesture');

    a.sound.setVisible(false);
    assert.strictEqual(c.state, 'suspended');
    assert(
        c.sources.every(item => item.disconnected),
        'hiding stops and disconnects active sounds'
    );
    await a.sound.play('move');
    a.sound.setVisible(true);
    const resumed = a.sound.play('move');
    c.resumes[0].resolve();
    await resumed;
    assert.strictEqual(c.sources.length, 5, 'foreground navigation resumes audio');
    c.state = 'closed';
    await a.sound.play('move');
    assert.strictEqual(a.contexts.length, 2, 'closed contexts are recreated');
    a.sound.dispose();
    assert.strictEqual(a.contexts[1].state, 'closed');
    await a.sound.play('move');
    assert.strictEqual(a.contexts[1].sources.length, 1, 'disposed audio never plays again');

    await Audio.create({}).test(); // an unsupported engine keeps navigation working
    console.log('Navigation audio tests passed');
}
run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
