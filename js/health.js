/*
 * NEXUS feed health: when the news was last updated and how many feeds loaded.
 * Reads what the loader already reports (Nexus.newsSources.getReport) and writes one small line under the heading of the
 * feed: "Updated 3m ago · 58 of 60 feeds loaded · 2 didn't load" (the last part opens to list the feeds). It does not
 * fetch anything and does not touch the stories. Registered as window.Nexus.health.
 */
(function () {

const { escapeHTML } = window.Nexus.utils;                          // js/utils.js
const { getReport, RSS_SOURCES } = window.Nexus.newsSources;        // js/news-sources.js
const state = window.Nexus.state;                                   // js/state.js

const element = document.getElementById("feed-status");
const text = document.getElementById("feed-status-text");
const dot = element.querySelector(".feed-status-dot");
const details = element.querySelector(".feed-status-failed");
let shownFailures = "";

function ago(ms) {
    const minutes = Math.floor((Date.now() - ms) / 60000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
    return `${Math.floor(minutes / 1440)}d ago`;
}

// A load is starting: remember when it was tried (the tab-return refresh uses this, so a failing load is not retried
// over and over) and show "Updating...".
function started() {
    state.health.attemptedAt = Date.now();
    render();
}

// A load finished: every feed that did not answer with valid data is "failed" (that includes feeds that were too slow).
function record() {
    const health = state.health;
    const worked = new Set(getReport().filter(entry => entry.ok).map(entry => entry.source));

    health.total = RSS_SOURCES.length;
    health.failed = RSS_SOURCES.map(source => source.name).filter(name => !worked.has(name));
    health.loaded = health.total - health.failed.length;
    health.checked = true;
    if (health.loaded > 0) health.updatedAt = Date.now();   // "last updated" = last time at least one feed gave news

    render();
}

function render() {
    const health = state.health;

    if (!health.checked) {                                  // nothing to report yet (first load still running)
        element.hidden = true;
        return;
    }

    let level = "ok";
    let message;

    if (health.loaded === 0) {
        level = "bad";
        message = health.updatedAt ? `Couldn't update. Showing news from ${ago(health.updatedAt)}` : "Couldn't reach any news feed";
    } else {
        if (health.failed.length) level = "warn";
        message = `${state.isLoading ? "Updating…" : `Updated ${ago(health.updatedAt)}`} · ${health.loaded} of ${health.total} feeds loaded`;
    }

    element.hidden = false;
    dot.className = `feed-status-dot ${level}`;
    text.textContent = message;

    // the list of failed feeds is rebuilt only when it changes, so an opened list stays open
    const key = health.failed.join("|");
    if (key !== shownFailures) {
        shownFailures = key;
        details.hidden = !health.failed.length;
        details.querySelector("summary").textContent = `${health.failed.length} didn't load`;
        details.querySelector("p").innerHTML = health.failed.map(escapeHTML).join(", ");
    }
}

// keep "3m ago" true while the page sits open (not while the tab is hidden)
(function tick() {
    setTimeout(() => { if (!document.hidden) render(); tick(); }, 30000);
})();
document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });

window.Nexus = window.Nexus || {};
window.Nexus.health = { started, record, render };

})();
