/*
 * NEXUS Global ranking: which 50 stories of the recent pool the Global feed shows, and in what order.
 *
 * Before: the 50 newest stories of the pool. One busy publisher (or one topic) could fill the whole feed, and the same
 * event told by several outlets used up several places.
 *
 * Now (deterministic, no scores from outside, nothing invented: only the publication times, the publisher and the topic
 * that every story already carries):
 *
 *  1. SAME EVENT. Stories about the same event are grouped (headline words in common, within 48 hours). Several
 *     independent publishers on one event become ONE card that says "Covered by N sources". Near-identical headlines
 *     from the SAME publisher are duplicates and collapse to the newest. The other publishers' stories are not lost:
 *     they are named on the card, and Search still finds every one of them.
 *  2. ORDER. A group is placed by its newest story's time, moved up 2 hours for each additional independent publisher
 *     (at most 3 more, 6 hours): an event reported by several outlets rises a little, never above the freshness
 *     of what is really new. This is the only "importance" signal and it is just the number of publishers.
 *  3. DIVERSITY. Walking down that order, a story is passed over only if its publisher already has 5 of the 50 places,
 *     or its topic already has 14 (an event covered by 3+ publishers ignores the topic limit, so breaking news is never
 *     held back to balance categories). A story is only ever passed over in favour of stories at most 24 hours older,
 *     so diversity never trades freshness for variety. Whatever places are left (too few other stories) are given to the
 *     passed-over stories, newest first. A feed that has only one publisher simply shows that publisher.
 *  4. GEOGRAPHY (js/regions.js reads the place names in the headline and summary; "unknown" when it names none or several regions).
 *     Gently, on top of the above, never a quota: the newest story of each world region rises 3 hours (once per region, so every
 *     region that has news gets a chance to be seen), and no one region may hold more than 20 of the 50 places while other stories
 *     within 24 hours exist (like the topic limit, an event covered by 3+ publishers ignores it). Regions are NOT given equal shares:
 *     a region with a lot of important news may fill up to 20, and one with little simply shows what it has. Stories of unknown
 *     region are not touched by any of this.
 *  5. The 50 chosen are shown in the order of step 2 (newest first, with the small rises).
 *
 * Pure functions: nothing here fetches anything or touches the page. The 7-day cutoff is applied to the pool in feed.js.
 * Personal mode, Trending and Search do not use this file. Registered as window.Nexus.globalRank.
 */
(function () {

const { publisherOf } = window.Nexus.trending;                    // js/trending.js
const { regionOf } = window.Nexus.regions;                        // js/regions.js

const HOUR = 3600;
const WINDOW_SECONDS = 48 * HOUR;       // coverage of one event is reported close together
const BOOST_PER_PUBLISHER = 2 * HOUR;   // rise for each additional independent publisher ...
const MAX_BOOSTED_PUBLISHERS = 3;       // ... for at most this many (so at most 6 hours)
const FRESHNESS_GUARD = 24 * HOUR;      // a story is passed over only for stories at most this much older
const PUBLISHER_PERCENT = 10;           // of the places: 5 of 50
const TOPIC_PERCENT = 28;               // of the places: 14 of 50
const REGION_PERCENT = 40;             // of the places: 20 of 50 (a generous limit; regions are NOT given equal shares)
const REGION_LEAD_BOOST = 3 * HOUR;     // the newest story of each region rises this much (once per region)
const IMPORTANT_COVERAGE = 3;           // this many publishers on one event: ignores the topic limit
const RARE_WORD = 4;                    // a word used by at most this many headlines of the pool is "distinctive"

const STOP_WORDS = new Set(("the and for are but not you all can had her was one our out has have been with this that from they will would there " +
    "their what about which when your said than them into just over also after before could should more most some such only other " +
    "says say new news how why who its his she him may might now off too were while where being these those then here today " +
    "live update updates latest report reports amid as at be by do he if in is it of on or so to up us we").split(" "));

// "raises", "raised", "raise" and "raising" are one word
function stem(word) {
    let w = word.replace(/'s$/, "");
    if (w.length > 4) w = w.replace(/(ing|ed|es|s)$/, "");
    if (w.length > 3) w = w.replace(/e$/, "");
    return w;
}

const isYear = word => /^(19|20)\d\d$/.test(word);
const tidy = title => String(title).toLowerCase().replace(/[’]/g, "'").replace(/(\d)[.,](\d)/g, "$1$2");   // "0.25" and "1,200" stay one figure

// The words that identify a headline: no filler words, no figures
function keyWords(title) {
    return new Set(
        tidy(title).replace(/[^\p{L}\p{N}\s']/gu, " ").split(/\s+/)
            .filter(word => word.length >= 3 && !/\d/.test(word) && !STOP_WORDS.has(word))
            .map(stem).filter(word => word.length >= 3)
    );
}

// The figures in a headline (years left out): 12 killed, Day 2, 0.25 points
function figures(title) {
    return new Set(tidy(title).replace(/[^\p{N}\s]/gu, " ").split(/\s+/).filter(word => /^\d+$/.test(word) && !isYear(word)));
}

// Capitalised words after the first one: places, people, organisations ("Florida", "Philippines", "Reserve")
function names(title) {
    return new Set(String(title).split(/\s+/).slice(1).map(word => word.replace(/[^\p{L}\p{N}]/gu, "")).filter(word => /^\p{Lu}/u.test(word) && word.length >= 3 && !STOP_WORDS.has(word.toLowerCase())).map(word => stem(word.toLowerCase())));
}

// Are these two headlines about one event? (the caller checks the 48 hours)
function sameEvent(a, b, rare) {
    let shared = 0, distinctive = 0;
    for (const word of a.words) if (b.words.has(word)) { shared++; if (rare(word)) distinctive++; }

    const overlap = shared / Math.min(a.words.size, b.words.size);

    // both give figures, and not the same ones: "12 killed" and "5 killed", "Day 1" and "Day 2"
    if (a.figures.size && b.figures.size && ![...a.figures].some(figure => b.figures.has(figure))) return false;

    // both name someone or somewhere, and not the same one: "Florida coast" and "Philippines coast" are two events
    if (a.names.size && b.names.size && ![...a.names].some(name => b.names.has(name))) return false;

    if (a.publisher === b.publisher) return shared >= 4 && overlap >= 0.8;           // the same outlet twice: near-identical only
    return (shared >= 3 && overlap >= 0.6) || (shared >= 2 && distinctive >= 2 && overlap >= 0.66);
}

// Groups of stories about one event: [{ stories (newest first), publishers: Map(publisher -> source name) }]
function groupEvents(stories) {
    const entries = stories.map(story => ({ story, publisher: publisherOf(story), words: keyWords(story.title), names: names(story.title), figures: figures(story.title) }));

    const postings = new Map();                                       // word -> entries that use it
    entries.forEach((entry, index) => entry.words.forEach(word => {
        if (!postings.has(word)) postings.set(word, []);
        postings.get(word).push(index);
    }));
    const rare = word => postings.get(word).length <= RARE_WORD;

    const parent = entries.map((entry, index) => index);
    const root = index => { while (parent[index] !== index) index = parent[index] = parent[parent[index]]; return index; };

    entries.forEach((entry, i) => {
        const candidates = new Set();
        entry.words.forEach(word => postings.get(word).forEach(j => { if (j < i) candidates.add(j); }));
        for (const j of candidates) {
            const other = entries[j];
            if (Math.abs(entry.story.time - other.story.time) <= WINDOW_SECONDS && other.words.size && entry.words.size && sameEvent(entry, other, rare)) {
                parent[root(i)] = root(j);
            }
        }
    });

    const groups = new Map();
    entries.forEach((entry, index) => {
        const key = root(index);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(entry);
    });

    return [...groups.values()].map(group => {
        const newestFirst = group.sort((a, b) => b.story.time - a.story.time || String(a.story.id).localeCompare(String(b.story.id)));
        const publishers = new Map();
        newestFirst.forEach(entry => { if (!publishers.has(entry.publisher)) publishers.set(entry.publisher, entry.story.source); });
        return { stories: newestFirst.map(entry => entry.story), publishers };
    });
}

const topicOf = story => story.topic || "";
const compare = (a, b) => b.rank - a.rank || b.coverage - a.coverage || b.story.time - a.story.time || String(a.story.id).localeCompare(String(b.story.id));

// The region of an event card: the region its stories agree on (some may name no place); stories that name different regions: unknown
function regionOfGroup(group) {
    const regions = new Set(group.stories.map(regionOf).filter(Boolean));
    return regions.size === 1 ? [...regions][0] : "";
}                           // "" = a general news feed

// The ranking, with its reasons. Returns { feed, leftOut }:
//   feed:    [{ story, group, rank, coverage, boosted }]  in display order
//   leftOut: [{ story, reason }]                          stories not shown (duplicates, limits, past the 50)
function rank(stories, limit = 50, options = {}) {
    const useRegions = options.regions !== false;
    const usable = stories.filter(story => story && story.time > 0 && story.title);
    const leftOut = [];

    const candidates = groupEvents(usable).map(group => {
        const lead = group.stories[0];
        const coverage = group.publishers.size;
        const boost = Math.min(coverage - 1, MAX_BOOSTED_PUBLISHERS) * BOOST_PER_PUBLISHER;

        group.stories.slice(1).forEach(story => leftOut.push({
            story,
            reason: coverage > 1 ? `same event as "${lead.title}" (${lead.source}); named on that card` : `near-identical headline to "${lead.title}"`
        }));

        return { story: lead, group, coverage, boosted: boost, region: useRegions ? regionOfGroup(group) : "", regionLead: false, rank: lead.time + boost };
    }).sort(compare);

    // the newest story of each region rises (the list is in order, so the first one seen for a region is its newest)
    const seenRegions = new Set();
    for (const candidate of candidates) {
        if (candidate.region && !seenRegions.has(candidate.region)) { seenRegions.add(candidate.region); candidate.regionLead = true; candidate.rank += REGION_LEAD_BOOST; }
    }
    candidates.sort(compare);

    const regionLimit = Math.max(1, Math.ceil(limit * REGION_PERCENT / 100));
    const byRegion = new Map();
    const publisherLimit = Math.max(1, Math.ceil(limit * PUBLISHER_PERCENT / 100));
    const topicLimit = Math.max(1, Math.ceil(limit * TOPIC_PERCENT / 100));
    const byPublisher = new Map(), byTopic = new Map();
    const picked = [], deferred = [];
    const publisherKey = candidate => publisherOf(candidate.story);

    const admit = candidate => {
        picked.push(candidate);
        byPublisher.set(publisherKey(candidate), (byPublisher.get(publisherKey(candidate)) || 0) + 1);
        byTopic.set(topicOf(candidate.story), (byTopic.get(topicOf(candidate.story)) || 0) + 1);
        if (candidate.region) byRegion.set(candidate.region, (byRegion.get(candidate.region) || 0) + 1);
    };

    const allowed = candidate =>
        (byPublisher.get(publisherKey(candidate)) || 0) < publisherLimit &&
        (candidate.coverage >= IMPORTANT_COVERAGE || ((byTopic.get(topicOf(candidate.story)) || 0) < topicLimit &&
            (!candidate.region || (byRegion.get(candidate.region) || 0) < regionLimit)));

    let index = 0;
    for (; index < candidates.length && picked.length < limit; index++) {
        const candidate = candidates[index];

        // never pass a story over for one that is more than 24 hours older
        while (deferred.length && picked.length < limit && deferred[0].rank - candidate.rank > FRESHNESS_GUARD) admit(deferred.shift());
        if (picked.length >= limit) break;

        if (allowed(candidate)) admit(candidate); else deferred.push(candidate);
    }
    while (deferred.length && picked.length < limit) admit(deferred.shift());   // places no other story could take

    const chosen = new Set(picked);
    candidates.forEach(candidate => {
        if (chosen.has(candidate)) return;
        const pub = byPublisher.get(publisherKey(candidate)) || 0;
        leftOut.push({
            story: candidate.story,
            reason: pub >= publisherLimit ? `${candidate.story.source}'s publisher already has ${publisherLimit} places` :
                (byTopic.get(topicOf(candidate.story)) || 0) >= topicLimit ? `topic limit (${topicLimit}) reached` :
                candidate.region && (byRegion.get(candidate.region) || 0) >= regionLimit ? `${candidate.region} already has ${regionLimit} places` : "older than the 50 chosen"
        });
    });

    picked.sort(compare);
    return { feed: picked, leftOut };
}

// The memory of the last answer: the feed asks for the list several times per refresh (screens, counts, drawing)
let last = { pool: null, limit: 0, size: -1, result: null };

// The stories of the Global feed. Each card of a multi-publisher event is a copy of its newest story with `coverage` and
// `coveredBy` (the same fields Trending uses, so the card shows "Covered by N sources").
function rankGlobal(stories, limit = 50) {
    if (last.pool === stories && last.limit === limit && last.size === stories.length) return last.result;

    const result = rank(stories, limit).feed.map(item => item.coverage > 1
        ? { ...item.story, coverage: item.coverage, coveredBy: [...item.group.publishers.values()] }
        : item.story);

    last = { pool: stories, limit, size: stories.length, result };
    return result;
}

window.Nexus = window.Nexus || {};
window.Nexus.globalRank = {
    rankGlobal, rank, groupEvents, keyWords, names, figures,
    RULES: { REGION_PERCENT, REGION_LEAD_BOOST, PUBLISHER_PERCENT, TOPIC_PERCENT, FRESHNESS_GUARD, BOOST_PER_PUBLISHER, MAX_BOOSTED_PUBLISHERS, IMPORTANT_COVERAGE, WINDOW_SECONDS }
};

})();
