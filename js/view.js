/* Names for the parts of the view state (nav.js) and questions about where the focus is. Pure. */
'use strict';

const PAGE = { HOME: 'home', SETTINGS: 'settings', DIRIGERA: 'dirigera', DIAGNOSTICS: 'diagnostics' };
// tabs: the top menu. Home: weather (the card), content (tiles), forecast (expanded), light
// (a light's settings). Other pages: content (the choices) and panel (the details on the right).
const REGION = {
    TABS: 'tabs',
    CONTENT: 'content',
    PANEL: 'panel',
    WEATHER: 'weather',
    FORECAST: 'forecast',
    LIGHT: 'light'
};

const onHome = view => view.page === PAGE.HOME;
const inTabs = view => view.region === REGION.TABS;
const inContent = view => view.region === REGION.CONTENT;
const inPanel = view => view.region === REGION.PANEL;
const inWeather = view => onHome(view) && view.region === REGION.WEATHER;
const inForecast = view => onHome(view) && view.region === REGION.FORECAST;
const inLight = view => onHome(view) && view.region === REGION.LIGHT;
const inHomeContent = view => onHome(view) && inContent(view);
const atHomeTab = view => onHome(view) && inTabs(view) && view.tabIndex === 0;

module.exports = {
    PAGE,
    REGION,
    onHome,
    inTabs,
    inContent,
    inPanel,
    inWeather,
    inForecast,
    inLight,
    inHomeContent,
    atHomeTab
};
