/* A short, quiet synthesized tick. Audio starts only after a remote key press. */
'use strict';

function create(host) {
    let context = null;
    let lastPlayed = 0;
    return {
        play() {
            const now = Date.now();
            if (now - lastPlayed < 45) return; // TV remotes can emit rapid repeat events
            try {
                const AudioContext = host.AudioContext || host.webkitAudioContext;
                if (!AudioContext) return;
                if (!context) context = new AudioContext();
                if (context.state === 'suspended') context.resume();
                const start = context.currentTime;
                const oscillator = context.createOscillator();
                const gain = context.createGain();
                oscillator.type = 'sine';
                oscillator.frequency.setValueAtTime(880, start);
                gain.gain.setValueAtTime(0.035, start);
                gain.gain.exponentialRampToValueAtTime(0.001, start + 0.035);
                oscillator.connect(gain);
                gain.connect(context.destination);
                oscillator.start(start);
                oscillator.stop(start + 0.04);
                lastPlayed = now;
            } catch (error) { // a TV without Web Audio should keep normal remote navigation
                context = null;
            }
        }
    };
}

module.exports = { create };
