/*
 * NEXUS start-up
 * Loads the news once everything else is ready, then refreshes it every 5 minutes while the
 * Home view is showing. This file must load last.
 */
(function () {

const { loadNews } = window.Nexus.feed; // js/feed.js
const state = window.Nexus.state; // js/state.js

// START
loadNews();

const REFRESH_EVERY = 300000;   // 5 minutes

// Every 5 minutes while the Home view is showing, but not while the tab is hidden (nobody sees it, and each cycle costs
// requests to the feeds and the proxies)
setInterval(() => {
    if (state.currentMode === "home" && !state.isLoading && !document.hidden) {
        loadNews();
    }
}, REFRESH_EVERY);

// Coming back to a tab that sat hidden: refresh once if the last attempt was 5 minutes ago or more. loadNews() itself
// does nothing while a load is running, and the attempt time (also set by failed loads) stops a flurry of tab switches
// from repeating requests.
document.addEventListener("visibilitychange", () => {
    if (document.hidden || state.currentMode !== "home" || state.isLoading) return;
    if (Date.now() - state.health.attemptedAt >= REFRESH_EVERY) loadNews();
});

})();
