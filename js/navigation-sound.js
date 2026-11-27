/* Remote feedback. Never queue a backlog of ticks while the audio device wakes up. */
'use strict';

const LEVELS = { low: 0.08, medium: 0.16, high: 0.28 };
const MAX_AGE_MS = 120;

function create(host, onError) {
    let context = null;
    let waking = null;
    let enabled = false;
    let visible = true;
    let level = 'medium';
    let generation = 0;
    let request = 0;
    let lastPlayed = -Infinity;
    let reported = false;
    let disposed = false;
    const active = new Set();
    function stopActive() {
        active.forEach(sound => {
            try {
                sound.oscillator.stop();
            } catch (error) {
                /* already stopped */
            }
            sound.cleanup();
        });
    }
    const now = () => (host.performance ? host.performance.now() : Date.now());
    const fail = error => {
        if (!reported && !disposed && onError) onError(error.message || String(error));
        reported = true;
        return false;
    };

    function ready() {
        if (disposed || !visible) return Promise.resolve(false);
        try {
            if (!context || context.state === 'closed') {
                waking = null;
                const Constructor = host.AudioContext || host.webkitAudioContext;
                if (!Constructor) return Promise.resolve(false);
                try {
                    context = new Constructor({ latencyHint: 'interactive' });
                } catch (error) {
                    context = new Constructor();
                }
            }
            if (context.state === 'running') return Promise.resolve(true);
            if (waking) return waking;
            const target = context;
            const pending = Promise.resolve(target.resume()).then(() => target.state === 'running', fail);
            waking = pending;
            pending.then(() => {
                if (waking === pending) waking = null;
            });
            return pending;
        } catch (error) {
            return Promise.resolve(fail(error));
        }
    }

    function emit(kind, repeat) {
        const time = now();
        if (repeat && time - lastPlayed < 60) return;
        try {
            const start = context.currentTime;
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.type = 'triangle';
            oscillator.frequency.setValueAtTime(kind === 'back' ? 580 : kind === 'action' ? 1040 : 780, start);
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.linearRampToValueAtTime(LEVELS[level], start + 0.004);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.085);
            oscillator.connect(gain);
            gain.connect(context.destination);
            const sound = {
                oscillator,
                cleanup: () => {
                    oscillator.disconnect();
                    gain.disconnect();
                    active.delete(sound);
                }
            };
            active.add(sound);
            oscillator.onended = sound.cleanup;
            oscillator.start(start);
            oscillator.stop(start + 0.09);
            lastPlayed = time;
            reported = false;
        } catch (error) {
            fail(error);
        }
    }

    function play(kind, repeat, preview) {
        if (disposed || !visible || (!enabled && !preview)) return Promise.resolve();
        const id = ++request;
        const epoch = generation;
        const pressedAt = now();
        if (context && context.state === 'running') {
            emit(kind, repeat);
            return Promise.resolve();
        }
        return ready().then(running => {
            if (
                running &&
                !disposed &&
                visible &&
                epoch === generation &&
                id === request &&
                (enabled || preview) &&
                now() - pressedAt <= MAX_AGE_MS
            )
                emit(kind, repeat);
        });
    }

    return {
        configure(value, volume) {
            if (enabled !== value) {
                generation++;
                request++;
            }
            enabled = value === true;
            if (!enabled) stopActive();
            level = Object.prototype.hasOwnProperty.call(LEVELS, volume) ? volume : 'medium';
        },
        play: (kind, repeat) => play(kind, repeat, false),
        test: () => play('action', false, true),
        setVisible(value) {
            visible = value;
            generation++;
            request++;
            if (!visible) stopActive();
            if (!visible && context && context.state === 'running') {
                try {
                    Promise.resolve(context.suspend()).catch(fail);
                } catch (error) {
                    fail(error);
                }
            }
        },
        dispose() {
            disposed = true;
            stopActive();
            generation++;
            request++;
            if (context && context.state !== 'closed') {
                try {
                    Promise.resolve(context.close()).catch(() => {});
                } catch (error) {
                    /* already unavailable */
                }
            }
        }
    };
}

module.exports = { create, LEVELS };
