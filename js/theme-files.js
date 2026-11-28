/* The theme files at the repository root: themes/*.json (one family per gallery line) and
   themes/styles/*.json (each style's default colours; its look is the .css file beside it).
   Node (tests, the build) reads the folders. The TV cannot list a folder, so the build replaces
   this module with a require of each file (themeFilesPlugin in scripts/build.js). */
'use strict';

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'themes');
const STYLES_DIR = path.join(DIR, 'styles');
// Every .json file except a schema.
const isDataFile = name => /\.json$/.test(name) && !/\.schema\.json$/.test(name);
const names = () => fs.readdirSync(DIR).filter(isDataFile).sort();
const styleNames = () => fs.readdirSync(STYLES_DIR).filter(isDataFile).sort();

function read(dir, name) {
    try {
        return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
    } catch (error) {
        throw new Error(path.relative(path.join(DIR, '..'), path.join(dir, name)) + ': ' + error.message);
    }
}
const load = () => names().map(name => read(DIR, name));
// { metro: { description, colors }, ... } by style id (the file name).
function loadStyles() {
    const styles = {};
    styleNames().forEach(name => {
        styles[name.replace(/\.json$/, '')] = read(STYLES_DIR, name);
    });
    return styles;
}

module.exports = { DIR, STYLES_DIR, names, styleNames, load, loadStyles };
