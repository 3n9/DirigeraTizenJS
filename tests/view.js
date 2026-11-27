'use strict';
// View-state names and focus questions (js/view.js).
const assert = require('assert');
const View = require('../js/view.js');

const at = (page, region, tabIndex) => ({ page, region, tabIndex: tabIndex || 0 });
const home = region => at('home', region);

assert.deepStrictEqual(
    Object.keys(View.REGION).map(key => View.REGION[key]),
    ['tabs', 'content', 'panel', 'weather', 'forecast', 'light']
);
assert.deepStrictEqual(
    Object.keys(View.PAGE).map(key => View.PAGE[key]),
    ['home', 'settings', 'dirigera', 'diagnostics']
);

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

// A change in any focus field is a move (it plays the move sound); other fields are not.
const Nav = require('../js/nav.js');
const base = Nav.initialView();
assert(!Nav.focusChanged(base, Object.assign({}, base)));
['page', 'region', 'tabIndex', 'rowIndex', 'panelIndex', 'lightRow', 'forecastIndex'].forEach(field => {
    assert(Nav.focusChanged(base, Object.assign({}, base, { [field]: 'changed' })), field + ' is focus');
});
assert(
    Nav.focusChanged(base, Object.assign({}, base, { expanded: {} })),
    'a new expanded set is a change (groups opened)'
);
assert(!Nav.focusChanged(base, Object.assign({}, base, { forgetArmedUntil: 5 })), 'arming Forget is not a move');

console.log('View tests passed');
