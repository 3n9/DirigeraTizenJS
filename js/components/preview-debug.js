// Preact's development checks (bad keys, hook misuse, invalid nesting) for the browser preview
// only: scripts/build.js injects this file into `npm run preview`, never into the TV build.
import 'preact/debug';
