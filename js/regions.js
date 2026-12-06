/*
 * NEXUS regions: which part of the world a story is ABOUT, read from the place names written in its headline and its feed
 * summary. Nothing else is used: not the publisher, its country, or its feed (an Africanews story about Brazil is South America).
 *
 *   regionOf(story)  ->  "North America" | "South America" | "Europe" | "Africa" | "Middle East" | "South Asia" |
 *                        "East Asia" | "Southeast Asia" | "Oceania" | ""        ("" = unknown: nothing is guessed)
 *
 * The rules (deterministic, no network, no API key):
 *  - Only a built-in list of unambiguous place names counts: countries, major cities, a few regions, a few well-known seats of
 *    government ("Kremlin", "White House"), and a short list of people-of-a-country words ("Ukrainian", "Israeli").
 *    Names are matched with their capital letter ("Turkey" the country, not "turkey" the bird) and as whole words.
 *  - Names that are also something else are NOT in the list: Georgia, Jordan (the name), Chad, Washington, Paris, Santiago,
 *    Victoria, Wellington, Birmingham, "Indian" ... A guard list also ignores publisher names ("New York Times", "Jerusalem Post"),
 *    and "Turkey" next to Thanksgiving, roasts or bird flu, and nationalities followed by food words ("Chinese restaurant").
 *  - The HEADLINE decides. If it names places of exactly one region, that is the region. If it names places of two or more regions
 *    ("US and China open trade talks") the story is about no single region: unknown. If it names none, the summary decides the same way.
 *  - Places that belong to none of the nine regions (Central Asia, the Caucasus, the Arctic, "Asia" or "Latin America" in general)
 *    are not forced into one: unknown.
 *  - Turkey and Egypt are counted in the Middle East, Russia in Europe, Central America and the Caribbean in North America (the
 *    conventions news desks use). Each region's list is in the table below, so a different convention is a one-line change.
 *
 * Pure functions on one story: nothing fetches or touches the page. Used by js/global.js only; Personal mode does not use it.
 * Registered as window.Nexus.regions.
 */
(function () {

const REGIONS = ["North America", "South America", "Europe", "Africa", "Middle East", "South Asia", "East Asia", "Southeast Asia", "Oceania"];

// region -> names (written without accents; matching ignores accents in the story too)
const PLACES = {
    "North America": [
        "United States", "US", "U.S.", "USA", "America", "Canada", "Mexico", "White House", "Pentagon", "Capitol Hill",
        "Guatemala", "Honduras", "El Salvador", "Nicaragua", "Costa Rica", "Panama", "Belize", "Cuba", "Haiti", "Dominican Republic", "Jamaica",
        "Bahamas", "Puerto Rico", "Caribbean", "North America", "Central America", "Greenland",
        "New York", "Los Angeles", "San Francisco", "Chicago", "Houston", "Miami", "Boston", "Seattle", "Las Vegas", "Atlanta", "Dallas", "Detroit", "Philadelphia", "Silicon Valley",
        "Toronto", "Ottawa", "Vancouver", "Montreal", "Calgary", "Mexico City", "Havana", "Guadalajara", "Tijuana",
        "California", "Texas", "Florida", "Arizona", "Colorado", "Ohio", "Michigan", "Minnesota", "Pennsylvania", "Wisconsin", "Nevada", "Oregon", "Alaska", "Hawaii",
        "New Mexico", "New Jersey", "Louisiana", "Alabama", "Tennessee", "Kentucky", "Oklahoma", "Ontario", "Quebec", "Alberta", "British Columbia", "Manitoba",
        "Canadian", "Mexican", "Cuban", "Haitian", "Guatemalan"
    ],
    "South America": [
        "Brazil", "Argentina", "Chile", "Peru", "Colombia", "Venezuela", "Ecuador", "Bolivia", "Paraguay", "Uruguay", "Guyana", "Suriname", "South America", "Patagonia", "Amazon rainforest",
        "Brasilia", "Sao Paulo", "Rio de Janeiro", "Buenos Aires", "Bogota", "Caracas", "Quito", "Montevideo", "Medellin", "La Paz",
        "Brazilian", "Argentine", "Argentinian", "Chilean", "Peruvian", "Colombian", "Venezuelan", "Ecuadorian", "Bolivian", "Uruguayan"
    ],
    "Europe": [
        "Europe", "European Union", "EU", "Brussels", "United Kingdom", "UK", "Britain", "England", "Scotland", "Northern Ireland", "Ireland", "Downing Street", "Westminster",
        "France", "Germany", "Italy", "Spain", "Portugal", "Netherlands", "Belgium", "Switzerland", "Austria", "Poland", "Ukraine", "Russia", "Belarus", "Sweden", "Norway", "Finland",
        "Denmark", "Iceland", "Greece", "Hungary", "Romania", "Bulgaria", "Czech Republic", "Czechia", "Slovakia", "Serbia", "Croatia", "Slovenia", "Bosnia", "Kosovo", "Albania", "North Macedonia",
        "Moldova", "Lithuania", "Latvia", "Estonia", "Luxembourg", "Malta", "Cyprus", "Scandinavia", "the Balkans", "Crimea", "Donbas", "Kremlin",
        "London", "Berlin", "Madrid", "Barcelona", "Lisbon", "Amsterdam", "Vienna", "Warsaw", "Prague", "Budapest", "Stockholm", "Oslo", "Helsinki", "Copenhagen", "Dublin", "Athens",
        "Kyiv", "Kiev", "Moscow", "Munich", "Hamburg", "Milan", "Geneva", "Zurich", "Edinburgh", "Manchester", "Liverpool", "Kharkiv", "Odesa", "Zaporizhzhia", "Mariupol",
        "British", "French", "German", "Italian", "Spanish", "Ukrainian", "Russian", "Polish", "Swedish", "Norwegian", "Dutch", "Greek", "Irish", "Scottish", "Hungarian", "Romanian", "Belgian", "Swiss", "Danish", "Finnish"
    ],
    "Africa": [
        "Africa", "African Union", "Sub-Saharan Africa", "Sahel", "South Africa", "Nigeria", "Kenya", "Ethiopia", "Ghana", "Sudan", "South Sudan", "Uganda", "Tanzania", "Somalia", "Mali", "Niger", "Burkina Faso",
        "Senegal", "Ivory Coast", "Cameroon", "Congo", "Angola", "Zambia", "Zimbabwe", "Mozambique", "Malawi", "Rwanda", "Burundi", "Madagascar", "Namibia", "Botswana", "Libya", "Tunisia", "Algeria", "Morocco",
        "Eritrea", "Djibouti", "Gabon", "Liberia", "Sierra Leone", "Togo", "Benin", "Mauritania", "Lesotho", "Eswatini", "Central African Republic",
        "Nairobi", "Lagos", "Abuja", "Johannesburg", "Cape Town", "Pretoria", "Addis Ababa", "Khartoum", "Kinshasa", "Accra", "Dakar", "Kampala", "Mogadishu", "Harare", "Tripoli", "Tunis", "Algiers", "Casablanca", "Darfur", "Tigray",
        "Nigerian", "Kenyan", "Ethiopian", "Ghanaian", "Sudanese", "Somali", "Ugandan", "Tanzanian", "Zimbabwean", "Moroccan", "Algerian", "Tunisian", "Libyan", "South African", "Senegalese", "Congolese", "Rwandan"
    ],
    "Middle East": [
        "Middle East", "Gulf states", "Gulf countries", "Israel", "Gaza", "West Bank", "Palestine", "Lebanon", "Syria", "Iraq", "Iran", "Saudi Arabia", "Saudi", "United Arab Emirates", "UAE", "Qatar", "Kuwait", "Bahrain", "Oman", "Yemen",
        "Turkey", "Turkiye", "Egypt", "Hezbollah", "Hamas", "Houthi", "Houthis", "Knesset",
        "Jerusalem", "Tel Aviv", "Tehran", "Beirut", "Damascus", "Baghdad", "Riyadh", "Dubai", "Abu Dhabi", "Doha", "Amman", "Ankara", "Istanbul", "Cairo", "Aleppo", "Mosul", "Sanaa", "Rafah", "Khan Younis", "Mecca",
        "Israeli", "Palestinian", "Lebanese", "Syrian", "Iraqi", "Iranian", "Emirati", "Qatari", "Kuwaiti", "Yemeni", "Turkish", "Egyptian", "Jordanian", "Saudi"
    ],
    "South Asia": [
        "India", "Pakistan", "Bangladesh", "Sri Lanka", "Nepal", "Bhutan", "Maldives", "Afghanistan", "South Asia", "Kashmir",
        "Delhi", "New Delhi", "Mumbai", "Kolkata", "Chennai", "Bengaluru", "Bangalore", "Hyderabad", "Ahmedabad", "Karachi", "Lahore", "Islamabad", "Dhaka", "Colombo", "Kathmandu", "Kabul", "Kandahar", "Punjab", "Maharashtra", "Bihar", "Gujarat",
        "Pakistani", "Bangladeshi", "Sri Lankan", "Nepali", "Afghan", "Taliban"
    ],
    "East Asia": [
        "China", "Hong Kong", "Macau", "Taiwan", "Japan", "South Korea", "North Korea", "Korea", "Mongolia", "East Asia",
        "Beijing", "Shanghai", "Shenzhen", "Guangzhou", "Wuhan", "Chengdu", "Tokyo", "Osaka", "Kyoto", "Seoul", "Busan", "Pyongyang", "Taipei", "Ulaanbaatar", "Xinjiang", "Tibet",
        "Chinese", "Japanese", "Korean", "Taiwanese", "Mongolian"
    ],
    "Southeast Asia": [
        "Indonesia", "Philippines", "Vietnam", "Thailand", "Malaysia", "Singapore", "Myanmar", "Burma", "Cambodia", "Laos", "Brunei", "Timor-Leste", "Southeast Asia", "ASEAN",
        "Jakarta", "Manila", "Hanoi", "Ho Chi Minh City", "Bangkok", "Kuala Lumpur", "Yangon", "Phnom Penh", "Vientiane", "Bali", "Mindanao", "Luzon",
        "Indonesian", "Filipino", "Vietnamese", "Malaysian", "Singaporean", "Burmese", "Cambodian"
    ],
    "Oceania": [
        "Australia", "New Zealand", "Papua New Guinea", "Fiji", "Samoa", "Tonga", "Vanuatu", "Solomon Islands", "Kiribati", "Tuvalu", "Nauru", "Palau", "Pacific Islands", "Pacific islands", "Pacific Island", "Oceania", "New Caledonia", "Tahiti",
        "Sydney", "Melbourne", "Brisbane", "Canberra", "Auckland", "Adelaide", "Queensland", "New South Wales", "Tasmania", "Honiara", "Port Moresby", "Suva",
        "Australian", "Kiwi", "Fijian", "Samoan", "Tongan"
    ]
};

// Mentioned, but they decide nothing: publisher names and phrases that contain a place name
const IGNORE = ["New York Times", "Washington Post", "Los Angeles Times", "Wall Street Journal", "Times of India", "Hindustan Times", "Moscow Times", "Kyiv Independent",
    "Jerusalem Post", "Japan Times", "Straits Times", "China Daily", "South China Morning Post", "Arab News", "Daily Mail", "Guardian Australia", "Sky News", "Fox News",
    "Georgia", "Washington", "Jordan", "Chad", "Paris", "Rome", "Santiago", "Victoria", "Birmingham", "Cambridge", "Oxford", "Indian Ocean", "Pacific Ocean", "Atlantic Ocean", "Arctic", "Antarctica",
    "Asia", "Asian", "Asia-Pacific", "Latin America", "Central Asia", "Kazakhstan", "Uzbekistan", "Caucasus", "Armenia", "Azerbaijan", "Tbilisi", "Gulf of Mexico"];

// Kinds of "Turkey" and nationalities that are about food, not a place
const TURKEY_BIRD = /(thanksgiving|christmas|roast|roasted|bird flu|avian|poultry|stuffing|recipe|gravy|cooked|cooking|farm|farms|farmer|farmers)/i;
const FOOD_AFTER = /^\s+(food|foods|cuisine|restaurant|restaurants|dish|dishes|recipe|recipes|takeaway|takeout|cooking|noodles|tea|wine|cheese|dumplings|bakery|chef|chefs)\b/i;
const DEMONYMS = new Set(["Canadian", "Mexican", "Cuban", "Haitian", "Guatemalan", "Brazilian", "Argentine", "Argentinian", "Chilean", "Peruvian", "Colombian", "Venezuelan", "Ecuadorian", "Bolivian", "Uruguayan",
    "British", "French", "German", "Italian", "Spanish", "Ukrainian", "Russian", "Polish", "Swedish", "Norwegian", "Dutch", "Greek", "Irish", "Scottish", "Hungarian", "Romanian", "Belgian", "Swiss", "Danish", "Finnish",
    "Nigerian", "Kenyan", "Ethiopian", "Ghanaian", "Sudanese", "Somali", "Ugandan", "Tanzanian", "Zimbabwean", "Moroccan", "Algerian", "Tunisian", "Libyan", "South African", "Senegalese", "Congolese", "Rwandan",
    "Israeli", "Palestinian", "Lebanese", "Syrian", "Iraqi", "Iranian", "Emirati", "Qatari", "Kuwaiti", "Yemeni", "Turkish", "Egyptian", "Jordanian", "Saudi",
    "Pakistani", "Bangladeshi", "Sri Lankan", "Nepali", "Afghan", "Chinese", "Japanese", "Korean", "Taiwanese", "Mongolian",
    "Indonesian", "Filipino", "Vietnamese", "Malaysian", "Singaporean", "Burmese", "Cambodian", "Australian", "Kiwi", "Fijian", "Samoan", "Tongan"]);

const plain = text => String(text).normalize("NFD").replace(/[̀-ͯ]/g, "");     // "São Paulo" -> "Sao Paulo"
const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// one pattern for the whole list: longest names first, so "South Africa" wins over "Africa" and "New Mexico" over "Mexico"
const entries = [];                                           // { name, region }  region "" = ignored phrase
for (const [region, names] of Object.entries(PLACES)) for (const name of names) entries.push({ name, region });
for (const name of IGNORE) entries.push({ name, region: "" });

const lookup = new Map();
for (const entry of entries) if (!lookup.has(entry.name) || entry.region === "") lookup.set(entry.name, entry.region);   // an ignored phrase beats a place of the same spelling

const pattern = new RegExp(
    "(?<![\\p{L}\\p{N}])(" + [...lookup.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|") + ")(?![\\p{L}\\p{N}])",
    "gu"
);

// The regions a piece of text names: Set of region names; `ignored` phrases are skipped
function regionsIn(text) {
    const found = new Set();
    const clean = plain(text);
    for (const match of clean.matchAll(pattern)) {
        const name = match[1];
        const region = lookup.get(name);
        if (!region) continue;
        if (name === "Turkey" && TURKEY_BIRD.test(clean)) continue;
        if (DEMONYMS.has(name) && FOOD_AFTER.test(clean.slice(match.index + name.length))) continue;
        found.add(region);
    }
    return found;
}

// { region, basis, regions }: the region ("" when unknown), what decided it ("title" | "summary" | ""), and every region named
function classify(story) {
    const inTitle = regionsIn(story && story.title || "");
    if (inTitle.size === 1) return { region: [...inTitle][0], basis: "title", regions: [...inTitle] };
    if (inTitle.size > 1) return { region: "", basis: "", regions: [...inTitle] };            // several regions: about none of them

    const inSummary = regionsIn(story && story.summary || "");
    if (inSummary.size === 1) return { region: [...inSummary][0], basis: "summary", regions: [...inSummary] };
    return { region: "", basis: "", regions: [...inSummary] };
}

const regionOf = story => classify(story).region;

window.Nexus = window.Nexus || {};
window.Nexus.regions = { REGIONS, regionOf, classify, regionsIn, PLACES };

})();
