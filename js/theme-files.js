/* The theme family files: themes/*.json at the repository root, one file per gallery line.
   Node (tests, the build) reads the folder. The TV cannot list a folder, so the build replaces
   this module with a require of each file (themeFilesPlugin in scripts/build.js). */
'use strict';

const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'themes');
// Every .json file except the schema.
const isFamilyFile = name => /\.json$/.test(name) && !/\.schema\.json$/.test(name);
const names = () => fs.readdirSync(DIR).filter(isFamilyFile).sort();
function read(name) {
    try {
        return JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
    } catch (error) {
        throw new Error('themes/' + name + ': ' + error.message);
    }
}
const load = () => names().map(read);

module.exports = { DIR, names, load };
