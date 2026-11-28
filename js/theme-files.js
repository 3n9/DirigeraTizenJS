/* The theme files at the repository root, all in themes/: each .json file is a family (one
   gallery line of themes and their colours), each .css file a style (the look its themes use).
   Node (tests, the build) reads the folder. The TV cannot list a folder, so the build replaces
   this module with a require of each family file (themeFilesPlugin in scripts/build.js) and
   bundles the style files into app.css. */
'use strict';

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'themes');
const files = () => fs.readdirSync(DIR).sort();
// Family files: every .json file except the schema.
const names = () => files().filter(name => /\.json$/.test(name) && !/\.schema\.json$/.test(name));
// Style ids: the .css file names.
const styleNames = () =>
    files()
        .filter(name => /\.css$/.test(name))
        .map(name => name.replace(/\.css$/, ''));

function read(name) {
    try {
        return JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
    } catch (error) {
        throw new Error('themes/' + name + ': ' + error.message);
    }
}
const load = () => names().map(read);

module.exports = { DIR, names, styleNames, load };
