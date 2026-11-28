'use strict';
// jsdom has no image decoder or canvas implementation. Keep rendering deterministic while
// still exercising asynchronous completion, cancellation, allocation, and DOM ownership.
module.exports = function mockWallpaperCanvas(window, manual) {
    const images = [];
    const draws = [];
    window.Image = class {
        constructor() {
            images.push(this);
        }
        set src(value) {
            this.source = value;
            if (value && !manual)
                window.queueMicrotask(() => {
                    if (this.onload) this.onload();
                });
        }
        get src() {
            return this.source;
        }
    };
    window.HTMLCanvasElement.prototype.getContext = function () {
        const canvas = this;
        return { drawImage: (...args) => draws.push({ canvas, args }) };
    };
    return { images, draws };
};
