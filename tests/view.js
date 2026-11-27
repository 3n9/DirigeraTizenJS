'use strict';
// View-state names and focus questions (js/view.js).
const assert = require('assert');
const View = require('../js/view.js');

const at = (page, region, tabIndex) => ({ page, region, tabIndex: tabIndex || 0 });
const home = region => at('home', region);

assert.deepStrictEqual(Object.keys(View.REGION).map(key => View.REGION[key]),
    ['tabs', 'content', 'panel', 'weather', 'forecast', 'light']);
assert.deepStrictEqual(Object.keys(View.PAGE).map(key => View.PAGE[key]), ['home', 'settings', 'dirigera', 'diagnostics']);

assert(View.onHome(home('tabs')) && !View.onHome(at('settings', 'tabs')));
assert(View.inTabs(home('tabs')) && !View.inTabs(home('weather')));
assert(View.inContent(at('settings', 'content')) && View.inContent(home('content')));
assert(View.inPanel(at('dirigera', 'panel')) && !View.inPanel(at('dirigera', 'content')));
assert(View.inWeather(home('weather')) && !View.inWeather(at('settings', 'weather')));
assert(View.inForecast(home('forecast')) && !View.inForecast(home('weather')));
assert(View.inLight(home('light')) && !View.inLight(home('content')));
assert(View.inHomeContent(home('content')) && !View.inHomeContent(at('settings', 'content')));
assert(View.atHomeTab(at('home', 'tabs', 0)));
assert(!View.atHomeTab(at('home', 'tabs', 1)), 'a Home page with another tab focused is not the Home tab');
assert(!View.atHomeTab(home('weather')));

console.log('View tests passed');
