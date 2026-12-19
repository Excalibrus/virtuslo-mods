// Tests for the Category column's data (pages/src/virtuslo.mjs), on a saved answer of the VirtuSlo
// API's /current-zones: League '26 (race 6), Stage 6 (stage 24), ZONE 2, asked at 17:31:50 UTC on
// 13 Dec, with riders' Zwift IDs replaced (101–107).
// Run: npm test (Node 20+, no packages to install).

import {test, mock} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {
    ASK_AGAIN_MS, MIN_GAP_MS, NOT_ENTERED_ORDER, POLL_MS, RETRY_MS, VirtuSloData, buildData,
    categoryHTML, categoryLabel, categoryNumber, categoryPaint, contrast, lookup, ringGradient, ringSlices,
    categoryFilterOn, categoryFilterPass, categoryKey, categoryTicksHTML, currentCategories, raceCategoryKeys,
    toggleCategory,
} from '../pages/src/virtuslo.mjs';

const answer = JSON.parse(readFileSync(new URL('./fixtures/current-zones-2026-12-13.json', import.meta.url), 'utf8'));
const race6 = answer.races[0];

const ZONE_2 = 5777190;     // Stage 6, ZONE 2's Zwift event for GELS: Diamond, Ruby … in its groups
const ZONE_2_BARS = 5777209;
const ASKED = Date.parse('2026-12-13T17:31:50Z');

const data = (body = answer) => buildData(body);

/** A fetch that answers /current-zones with `body()`; `fail()` true makes it fail. */
function fakeFetch({body = () => answer, fail = () => false} = {}) {
    const fn = async url => {
        fn.calls.push(url.replace('https://api.virtuslo.racing/api', ''));
        if (fail()) {
            throw new TypeError('Failed to fetch');
        }
        return {ok: true, status: 200, json: async () => structuredClone(body())};
    };
    fn.calls = [];
    return fn;
}

/** A clock the tests move by hand, with Node's mock timers in step. */
function clock(t, start) {
    mock.timers.enable({apis: ['setTimeout']});
    t.after(() => mock.timers.reset());
    let now = start;
    return {
        now: () => now,
        async tick(ms) {
            now += ms;
            mock.timers.tick(ms);
            await settle();
        },
    };
}

async function settle() {
    for (let i = 0; i < 20; i++) {
        await new Promise(r => setImmediate(r));
    }
}


test('a category number comes from the name\'s last word, as on the website', () => {
    assert.equal(categoryNumber('GELS - Diamond'), 1);
    assert.equal(categoryNumber('Ruby'), 2);
    assert.equal(categoryNumber('BARS - Copper'), 10);
    assert.equal(categoryNumber('GELS A'), null);
    assert.equal(categoryNumber(null), null);
});

test('the label drops the group before " - "', () => {
    assert.equal(categoryLabel('GELS - Diamond'), 'Diamond');
    assert.equal(categoryLabel('Diamond'), 'Diamond');
    assert.equal(categoryLabel('GELS A'), 'GELS A');
});

test('tag colours match the website\'s penPaint() for the dark theme (D325)', () => {
    // Values from the website's own code on branch about-race-redesign, 18 Dec.
    const expected = {
        'GELS - Diamond': ['#9ed8eb', '#457d8f'],
        'GELS - Ruby': ['#bc3d3d', '#bc3d3d'],
        'GELS - Emerald': ['#217a4b', '#217a4b'],
        'GELS - Sapphire': ['#3a6bae', '#3a6bae'],
        'GELS - Amethyst': ['#8d4eb1', '#8d4eb1'],
        'GELS - Platinum': ['#e3ece9', '#707875'],
        'BARS - Gold': ['#b38936', '#986f14'],
        'BARS - Silver': ['#646b6e', '#646b6e'],
        'BARS - Bronze': ['#a36637', '#a36637'],
        'BARS - Copper': ['#bd6931', '#b36027'],
    };
    for (const p of race6.pens) {
        const {mark, deep} = categoryPaint(p.color, p.name);
        assert.deepEqual([mark, deep], expected[p.name], p.name);
        assert.ok(contrast(deep, '#ffffff') >= 4.5, `${p.name}: white number reads`);
    }
});

test('a category without a colour takes the club\'s; an unknown one is muted', () => {
    assert.deepEqual(categoryPaint(null, 'Diamond'), categoryPaint('#9ed8eb', 'Diamond'));
    assert.deepEqual(categoryPaint('not a colour', 'Pen A'), {mark: '#828a91', deep: '#828a91'});
});

test('a rider in our Zwift event gets the category of their zone in it', () => {
    const d = data();
    const diamond = lookup(d, ZONE_2, 101);
    assert.equal(diamond.entered, true);
    assert.equal(diamond.label, 'Diamond');
    assert.equal(diamond.number, 1);
    assert.equal(diamond.order, 1);
    assert.equal(lookup(d, ZONE_2, 103).label, 'Ruby');
    assert.equal(lookup(d, ZONE_2, 104).label, 'Amethyst');
    assert.equal(lookup(d, ZONE_2_BARS, 107).label, 'Gold');
});

test('a rider in another event of the stage keeps their own zone\'s category', () => {
    assert.equal(lookup(data(), ZONE_2, 107).label, 'Gold', 'Gold start, joined the GELS event');
});

test('no zone of theirs listed: "Not entered"', () => {
    assert.deepEqual(lookup(data(), ZONE_2, 999999), {entered: false, order: NOT_ENTERED_ORDER});
});

test('outside our races: nothing', () => {
    assert.equal(lookup(data(), 1234567, 101), null);
    assert.equal(lookup(null, ZONE_2, 101), null);
    assert.equal(lookup(data({from: '', to: '', races: []}), ZONE_2, 101), null, 'no race around now');
});

test('a zone whose category isn\'t listed gives no category', () => {
    const body = structuredClone(answer);
    body.races[0].pens = body.races[0].pens.filter(p => p.id !== 43);
    assert.equal(lookup(data(body), ZONE_2, 101).entered, false);
});

test('sorting: categories by number, "Not entered" after them', () => {
    const d = data();
    assert.deepEqual([101, 103, 104, 999].map(z => lookup(d, ZONE_2, z).order), [1, 2, 5, NOT_ENTERED_ORDER]);
});

test('every start is kept, for the reloads', () => {
    const {starts} = data();
    assert.equal(starts[0], Date.parse('2026-12-13T17:05:00Z'));
    assert.equal(starts.at(-1), Date.parse('2026-12-13T17:13:00Z'));
});

test('the cell: the tag, "Not entered", or empty; names are escaped', () => {
    const html = categoryHTML(lookup(data(), ZONE_2, 101));
    assert.match(html, /class="vs-tag"/);
    assert.match(html, /--pen-mark:#9ed8eb;--pen-deep:#457d8f/);
    assert.match(html, /<span class="vs-tag-num">1<\/span><span class="vs-tag-label">Diamond<\/span>/);
    assert.equal(categoryHTML({entered: false}), '<span class="vs-none">Not entered</span>');
    assert.equal(categoryHTML(null), '');
    const odd = buildData({races: [{id: 1, pens: [{id: 1, name: '<b>X</b>', color: '#123456'}], stages: []}]}).races.get(1).cats.get(1);
    assert.match(categoryHTML({entered: true, ...odd}), /&lt;b&gt;X&lt;\/b&gt;/);
    assert.match(categoryHTML({entered: true, ...odd}), /vs-tag-dot/, 'not one of the ten: a dot');
});

test('it asks only /current-zones', async () => {
    const fetchFn = fakeFetch();
    const vs = new VirtuSloData({fetchFn, now: () => ASKED});
    vs.data = await vs.load();
    assert.equal(vs.lookup(ZONE_2, 101).label, 'Diamond');
    assert.deepEqual(fetchFn.calls, ['/current-zones']);
});

test('before the starts: every 2 minutes, and once at each start', async t => {
    const c = clock(t, Date.parse('2026-12-13T17:00:00Z'));
    const fetchFn = fakeFetch();
    const vs = new VirtuSloData({fetchFn, now: c.now});
    vs.start();
    await settle();
    assert.equal(fetchFn.calls.length, 1, 'when the window opens');
    await c.tick(POLL_MS);
    assert.equal(fetchFn.calls.length, 2, '17:02');
    await c.tick(POLL_MS);
    assert.equal(fetchFn.calls.length, 3, '17:04');
    await c.tick(60 * 1000);
    assert.equal(fetchFn.calls.length, 4, '17:05, the first start');
    await c.tick(POLL_MS);
    assert.equal(fetchFn.calls.length, 5, '17:07, a start and 2 minutes');
    await c.tick(POLL_MS * 3);   // 17:09, 17:11, 17:13
    const n = fetchFn.calls.length;
    await c.tick(30 * 60 * 1000);
    assert.equal(fetchFn.calls.length, n, 'all started: no more');
    vs.stop();
});

test('after the starts: only when an event or a rider isn\'t known, at most once a minute', async t => {
    const c = clock(t, ASKED);
    const fetchFn = fakeFetch();
    const vs = new VirtuSloData({fetchFn, now: c.now});
    vs.start();
    await settle();
    assert.equal(vs.lookup(ZONE_2, 101).label, 'Diamond');
    await c.tick(10 * 60 * 1000);
    assert.equal(fetchFn.calls.length, 1, 'everyone known: no reload');

    vs.lookup(7777777, 1);   // a group ride nearby
    vs.lookup(ZONE_2, 999);  // our event, not listed
    await c.tick(0);
    assert.equal(fetchFn.calls.length, 2, 'asked at once, once for both');
    vs.lookup(7777777, 1);
    vs.lookup(8888888, 2);   // another unknown event, too soon after the last load
    await c.tick(MIN_GAP_MS - 1);
    assert.equal(fetchFn.calls.length, 2, 'not before a minute');
    await c.tick(1);
    assert.equal(fetchFn.calls.length, 3);
    vs.lookup(7777777, 1);
    vs.lookup(8888888, 2);
    await c.tick(5 * 60 * 1000);
    assert.equal(fetchFn.calls.length, 3, 'the same ones ask again only after 10 minutes');
    await c.tick(ASK_AGAIN_MS);
    vs.lookup(7777777, 1);
    await c.tick(0);
    assert.equal(fetchFn.calls.length, 4);
    vs.stop();
});

test('a late entry shows after the reload it asks for', async t => {
    const c = clock(t, ASKED);
    let body = structuredClone(answer);
    const fetchFn = fakeFetch({body: () => body});
    const vs = new VirtuSloData({fetchFn, now: c.now});
    vs.start();
    await settle();
    assert.equal(vs.lookup(ZONE_2, 108).entered, false);
    body = structuredClone(answer);
    body.races[0].stages[0].zones[0].riders.push(108);
    await c.tick(MIN_GAP_MS);
    assert.equal(vs.lookup(ZONE_2, 108).label, 'Diamond');
    vs.stop();
});

test('the first load failing: status "failed", empty cells, a retry a minute later', async t => {
    const c = clock(t, ASKED);
    let fail = true;
    const fetchFn = fakeFetch({fail: () => fail});
    const vs = new VirtuSloData({fetchFn, now: c.now});
    const statuses = [];
    vs.addEventListener('change', () => statuses.push(vs.status));
    vs.start();
    await settle();
    assert.equal(vs.status, 'failed');
    assert.equal(vs.lookup(ZONE_2, 101), null);
    fail = false;
    await c.tick(RETRY_MS - 1);
    assert.equal(fetchFn.calls.length, 1, 'not before a minute');
    await c.tick(1);
    assert.equal(vs.status, 'ready');
    assert.equal(vs.lookup(ZONE_2, 101).label, 'Diamond');
    assert.deepEqual(statuses.slice(0, 2), ['loading', 'failed']);
    vs.stop();
});

test('a later load failing keeps the last good data and tries again a minute later', async t => {
    const c = clock(t, Date.parse('2026-12-13T17:00:00Z'));
    let fail = false;
    const fetchFn = fakeFetch({fail: () => fail});
    const vs = new VirtuSloData({fetchFn, now: c.now});
    vs.start();
    await settle();
    fail = true;
    await c.tick(POLL_MS);
    assert.equal(fetchFn.calls.length, 2);
    assert.equal(vs.status, 'ready');
    assert.equal(vs.lookup(ZONE_2, 101).label, 'Diamond');
    await c.tick(RETRY_MS);
    assert.equal(fetchFn.calls.length, 3, 'retried after a minute');
    vs.stop();
});


/* The Groups window's ring */

const cell = (id, order, mark) => ({entered: true, id, order, mark, label: `Cat ${id}`});
const DIAMOND = cell(1, 1, '#9ed8eb');
const RUBY = cell(2, 2, '#9b1b22');
const many = (c, n) => Array.from({length: n}, () => c);

test('ringSlices: 10 Diamond and 4 Ruby split 71.43 / 28.57', () => {
    const slices = ringSlices([...many(DIAMOND, 10), ...many(RUBY, 4)]);
    assert.deepEqual(slices, [
        {id: 1, colour: '#9ed8eb', from: 0, to: 71.43},
        {id: 2, colour: '#9b1b22', from: 71.43, to: 100},
    ]);
    assert.equal(ringGradient(slices), 'conic-gradient(#9ed8eb 0% 71.43%, #9b1b22 71.43% 100%)');
});

test('ringSlices: riders without a category are left out', () => {
    const slices = ringSlices([DIAMOND, null, {entered: false, order: NOT_ENTERED_ORDER}, RUBY, undefined]);
    assert.deepEqual(slices.map(s => [s.id, s.from, s.to]), [[1, 0, 50], [2, 50, 100]]);
});

test('ringSlices: slices follow category order whatever the input order', () => {
    const slices = ringSlices([RUBY, DIAMOND, RUBY, DIAMOND, DIAMOND]);
    assert.deepEqual(slices.map(s => s.id), [1, 2]);
    assert.deepEqual(slices.map(s => [s.from, s.to]), [[0, 60], [60, 100]]);
});

test('ringSlices: one category is one full slice', () => {
    const slices = ringSlices(many(RUBY, 3));
    assert.deepEqual(slices, [{id: 2, colour: '#9b1b22', from: 0, to: 100}]);
    assert.equal(ringGradient(slices), 'conic-gradient(#9b1b22 0% 100%)');
});

test('ringSlices: the last slice ends at exactly 100', () => {
    const third = cell(3, 3, '#0e6e40');
    const slices = ringSlices([DIAMOND, RUBY, third]);
    assert.deepEqual(slices.map(s => [s.from, s.to]), [[0, 33.33], [33.33, 66.67], [66.67, 100]]);
});

test('ringSlices and ringGradient: nothing entered gives no ring', () => {
    assert.deepEqual(ringSlices([]), []);
    assert.deepEqual(ringSlices([null, {entered: false, order: NOT_ENTERED_ORDER}]), []);
    assert.deepEqual(ringSlices(undefined), []);
    assert.equal(ringGradient([]), null);
    assert.equal(ringGradient(ringSlices([null])), null);
});

test('the Category filter\'s ticks are the categories now, one per name, in category order', () => {
    const two = buildData({races: [
        {id: 1, pens: [{id: 11, name: 'GELS - Ruby', color: null}, {id: 12, name: 'GELS - Diamond', color: null}],
            stages: [{id: 1, zones: [{zwift_event_id: 1, pen_id: 11, riders: [5]}]}]},
        {id: 2, pens: [{id: 21, name: 'Diamond', color: null}, {id: 22, name: 'Élite', color: null}],
            stages: [{id: 2, zones: [{zwift_event_id: 2, pen_id: 22, riders: [6]}]}]},
    ]});
    assert.deepEqual(currentCategories(two).map(c => c.label), ['Diamond', 'Ruby', 'Élite']);
    assert.deepEqual(currentCategories(two).map(c => c.key), ['diamond', 'ruby', 'elite']);
    assert.deepEqual([...raceCategoryKeys(two, 1)].sort(), ['diamond', 'ruby']);
    assert.deepEqual([...raceCategoryKeys(two, 2)].sort(), ['diamond', 'elite']);
    assert.equal(raceCategoryKeys(two, 99).size, 0);
    assert.equal(categoryKey('Élite '), 'elite');
    assert.deepEqual(currentCategories(null), []);
});

test('the Category filter applies only with a tick the watched rider\'s race has, or "Not entered"', () => {
    const keys = new Set(['diamond', 'ruby']);
    assert.equal(categoryFilterOn({}, keys), false);
    assert.equal(categoryFilterOn({vsCats: ['elite']}, keys), false, 'ticked for another race');
    assert.equal(categoryFilterOn({vsCats: ['elite', 'ruby']}, keys), true);
    assert.equal(categoryFilterOn({vsCatNone: true}, keys), true);
    assert.equal(categoryFilterOn({vsCats: 'ruby'}, keys), false, 'a broken setting is no tick');
});

test('the Category filter keeps ticked categories, and "Not entered" only when ticked', () => {
    const d = data();
    const ticks = {vsCats: ['diamond', 'ruby']};
    assert.equal(categoryFilterPass(lookup(d, ZONE_2, 101), ticks), true, 'Diamond');
    assert.equal(categoryFilterPass(lookup(d, ZONE_2, 103), ticks), true, 'Ruby');
    assert.equal(categoryFilterPass(lookup(d, ZONE_2, 104), ticks), false, 'Amethyst, not ticked');
    assert.equal(categoryFilterPass(lookup(d, ZONE_2, 999), ticks), false, 'not entered');
    assert.equal(categoryFilterPass(lookup(d, ZONE_2, 999), {vsCatNone: true}), true);
    assert.equal(categoryFilterPass(null, {vsCats: ['diamond'], vsCatNone: true}), false, 'no category at all');
});

test('ticking keeps names ticked for other races; the settings page shows a tick per category or a note', () => {
    assert.deepEqual(toggleCategory({vsCats: ['elite']}, 'ruby', true), {vsCats: ['elite', 'ruby']});
    assert.deepEqual(toggleCategory({vsCats: ['elite', 'ruby']}, 'ruby', false), {vsCats: ['elite']});
    assert.deepEqual(toggleCategory({}, '', true), {vsCatNone: true});
    const cats = currentCategories(data());
    const html = categoryTicksHTML(cats, {vsCats: ['ruby'], vsCatNone: true}, 'ready');
    assert.equal((html.match(/type="checkbox"/g) ?? []).length, cats.length + 1);
    assert.match(html, /data-vs-cat="ruby" checked\/> Ruby/);
    assert.match(html, /data-vs-cat="diamond"\/> Diamond/);
    assert.match(html, /data-vs-cat="" checked\/> Not entered/);
    assert.match(categoryTicksHTML([], {vsCats: ['ruby']}, 'ready'), /No VirtuSlo race on Zwift now/);
    assert.doesNotMatch(categoryTicksHTML([], {vsCats: ['ruby']}, 'ready'), /checkbox/);
    assert.match(categoryTicksHTML([], {}, 'failed'), /not loaded, retrying/);
    assert.match(categoryTicksHTML([], {}, 'loading'), /Loading/);
});
