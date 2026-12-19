/*
 * VirtuSlo Mods — the club's data: each rider's category, for Nearby and Groups.
 * Copyright (C) 2026 VirtuSlo Racing. Licensed under the GNU GPL v3 or later (see LICENSE).
 *
 * New file, not from Sauce for Zwift. It reads one public endpoint of the VirtuSlo API,
 * GET /current-zones: no sign-in, no token, nothing sent but the request itself. The answer is
 * every zone of our races starting from 3 hours ago to 3 hours ahead, with its Zwift event, its
 * category and its riders' Zwift IDs.
 *
 * How a rider gets a category, from the Zwift event Sauce says they're in:
 *   1. the event is none of ours: nothing;
 *   2. the category of the rider's zone in that event; else of their zone in another event of the
 *      same stage (they joined the wrong one); else of any zone of theirs in the race;
 *   3. no zone of theirs listed: "Not entered".
 *
 * When it asks:
 *   - when the window opens;
 *   - every 2 minutes while a listed zone hasn't started, and once more at each zone's start;
 *   - when a nearby rider is in a Zwift event it doesn't know, or in ours but not listed: at most
 *     once a minute, and for the same event or rider at most every 10 minutes;
 *   - a load that fails is tried again a minute later. Before the first one works the cells stay
 *     empty and the window says so; after it, the last good data stays until a reload works.
 */

export const API = 'https://api.virtuslo.racing/api';
export const POLL_MS = 2 * 60 * 1000;     // while a listed zone hasn't started
export const RETRY_MS = 60 * 1000;        // after a load that failed
export const MIN_GAP_MS = 60 * 1000;      // between loads asked for by an unknown event or rider
export const ASK_AGAIN_MS = 10 * 60 * 1000;   // the same unknown event or rider asks again after this
const TIMEOUT_MS = 20 * 1000;

/** The club's ten categories, fastest first: Diamond is 1, Copper 10 (the website's D216), with their admin colours. */
export const LADDER = [
    {name: 'Diamond', colour: '#9ed8eb'},
    {name: 'Ruby', colour: '#9b1b22'},
    {name: 'Emerald', colour: '#0e6e40'},
    {name: 'Sapphire', colour: '#114282'},
    {name: 'Amethyst', colour: '#6e2e8f'},
    {name: 'Platinum', colour: '#e3ece9'},
    {name: 'Gold', colour: '#b38936'},
    {name: 'Silver', colour: '#5e6568'},
    {name: 'Bronze', colour: '#a36637'},
    {name: 'Copper', colour: '#bd6931'},
];

/** Sorting: our categories by number, other categories after them, "Not entered" last. */
export const NOT_ENTERED_ORDER = 1000;

const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A category's number by its name's last word — "GELS - Diamond" is 1 — or null for any other name. */
export function categoryNumber(name) {
    const last = fold(name).trim().split(/\s+/).pop() ?? '';
    const i = LADDER.findIndex(p => fold(p.name) === last);
    return i < 0 ? null : i + 1;
}

/** The name the website shows on a race-day row: "GELS - Diamond" → "Diamond". */
export function categoryLabel(name) {
    const n = String(name ?? '').trim();
    const i = n.indexOf(' - ');
    return i < 0 ? n : n.slice(i + 3).trim() || n;
}


/* Colour, ported from the website's core/colour.ts and core/rider/pen-tier.ts (its D38, D325):
   a category's colour as a mark lightened until it shows 3:1 on the dark page, and the ground
   under its white number, that mark darkened until white reads 4.5:1. The hue is kept. */

const DARK = {bg: '#16181a', surface: '#1d2023', ink: '#f2f3f4'};
const MUTED = '#828a91';

function hex(s) {
    const h = s.replace('#', '');
    const full = h.length === 3 ? [...h].map(c => c + c).join('') : h;
    return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16) / 255);
}

function toHex(c) {
    return '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
}

const linear = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = v => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

/** WCAG contrast of two hex colours, 1–21. */
export function contrast(a, b) {
    const [x, y] = [luminance(hex(a)), luminance(hex(b))].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
}

function toOklab([r, g, b]) {
    const [lr, lg, lb] = [linear(r), linear(g), linear(b)];
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
        0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
}

function fromOklab([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map(v => Math.min(1, Math.max(0, gamma(Math.min(1, Math.max(0, v))))));
}

/** The colour at the nearest lightness, darker (-1) or lighter (+1), that reaches `ratio` on every ground; null if none does. */
function readable(colour, grounds, way, ratio) {
    const [L, a, b] = toOklab(hex(colour));
    for (let l = L; l >= 0 && l <= 1; l += way * 0.005) {
        const c = toHex(fromOklab([l, a, b]));
        if (grounds.every(g => contrast(c, g) >= ratio)) {
            return c;
        }
    }
    return null;
}

const isHex = s => typeof s === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s.trim());

/** A category's tag colours on the dark table: `mark` (edge and wash) and `deep` (under the white number). */
export function categoryPaint(colour, name) {
    const number = categoryNumber(name);
    const given = isHex(colour) ? colour.trim() : number ? LADDER[number - 1].colour : null;
    if (!given) {
        return {mark: MUTED, deep: MUTED};
    }
    const mark = readable(given, [DARK.bg, DARK.surface], 1, 3) ?? DARK.ink;
    const deep = readable(mark, ['#ffffff'], -1, 4.5) ?? mark;
    return {mark, deep};
}


/* The data, as plain functions so the tests can run them on saved API responses. */

const when = s => {
    const t = typeof s === 'string' ? Date.parse(s) : NaN;
    return Number.isNaN(t) ? null : t;
};

/**
 * The answer of /current-zones as lookups: Zwift event → {raceId, stageId}; per race its categories
 * (by id) and its riders (by Zwift ID: each of their zones' event, stage and category); every start.
 */
export function buildData(body) {
    const events = new Map();
    const races = new Map();
    const starts = [];
    for (const r of Array.isArray(body?.races) ? body.races : []) {
        if (!Number.isInteger(r?.id) || races.has(r.id)) {
            continue;
        }
        const cats = new Map();
        (Array.isArray(r.pens) ? r.pens : []).forEach((p, i) => {
            if (!Number.isInteger(p?.id)) {
                return;
            }
            const number = categoryNumber(p.name);
            cats.set(p.id, {
                id: p.id,
                label: categoryLabel(p.name),
                key: categoryKey(categoryLabel(p.name)),
                number,
                order: number ?? LADDER.length + 1 + i,
                ...categoryPaint(p.color, p.name),
            });
        });
        const riders = new Map();
        for (const st of Array.isArray(r.stages) ? r.stages : []) {
            for (const z of Array.isArray(st?.zones) ? st.zones : []) {
                const eventId = Number(z?.zwift_event_id);
                if (!Number.isInteger(eventId) || eventId <= 0) {
                    continue;
                }
                if (!events.has(eventId)) {
                    events.set(eventId, {raceId: r.id, stageId: st.id});
                }
                const at = when(z.starts_at);
                if (at != null) {
                    starts.push(at);
                }
                if (!cats.has(z.pen_id)) {
                    continue;
                }
                for (const id of Array.isArray(z.riders) ? z.riders : []) {
                    const zid = Number(id);
                    if (!Number.isInteger(zid) || zid <= 0) {
                        continue;
                    }
                    if (!riders.has(zid)) {
                        riders.set(zid, []);
                    }
                    riders.get(zid).push({eventId, stageId: st.id, penId: z.pen_id});
                }
            }
        }
        races.set(r.id, {cats, riders});
    }
    starts.sort((a, b) => a - b);
    return {events, races, starts};
}

/**
 * A rider's cell: null outside our races; {entered: false, order} when they aren't entered;
 * else {entered: true, order, ...category}.
 */
export function lookup(data, eventId, zwiftId) {
    const ev = Number(eventId);
    const at = data?.events?.get(ev);
    const race = at && data.races.get(at.raceId);
    if (!race) {
        return null;
    }
    const zones = race.riders.get(Number(zwiftId)) ?? [];
    const zone = zones.find(z => z.eventId === ev) ??
        zones.find(z => z.stageId === at.stageId) ?? zones[0];
    const cat = zone && race.cats.get(zone.penId);
    return cat ? {entered: true, ...cat} : {entered: false, order: NOT_ENTERED_ORDER};
}

/* The Category filter of Nearby's settings. Its ticks are the categories of our races on Zwift now,
   one per name: race A's "GELS - Diamond" and race B's "Diamond" share the tick "diamond". The ticked
   names are kept in the setting vsCats (an array of keys), so a name ticked once stays ticked for the
   next race that has it; vsCatNone is "Not entered". No tick that the watched rider's race has: no
   filter, so a name ticked for another race never empties the table. */

/** A category's key in the filter: its name as the website shows it, without accents or case. */
export function categoryKey(label) {
    return fold(label).trim();
}

/** The categories of every race in the data, one per key, in category order: the filter's ticks. */
export function currentCategories(data) {
    const byKey = new Map();
    for (const race of data?.races?.values() ?? []) {
        for (const c of race.cats.values()) {
            const had = byKey.get(c.key);
            if (!had || c.order < had.order) {
                byKey.set(c.key, c);
            }
        }
    }
    return [...byKey.values()].sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
}

/** The keys of the categories of the race a Zwift event belongs to; empty outside our races. */
export function raceCategoryKeys(data, eventId) {
    const at = data?.events?.get(Number(eventId));
    const race = at && data.races.get(at.raceId);
    return new Set(race ? [...race.cats.values()].map(c => c.key) : []);
}

const ticked = settings => (Array.isArray(settings?.vsCats) ? settings.vsCats : []);

/** Whether the filter applies in a race with these category keys: "Not entered" or one of its names ticked. */
export function categoryFilterOn(settings, keys) {
    return !!settings?.vsCatNone || ticked(settings).some(k => keys.has(k));
}

/** Whether a rider's cell passes the ticks: their category ticked, or "Not entered" ticked for one not entered. */
export function categoryFilterPass(cell, settings) {
    if (!cell) {
        return false;     // no category: a free rider, another event
    }
    if (!cell.entered) {
        return !!settings?.vsCatNone;
    }
    return ticked(settings).includes(cell.key);
}

/** The ticks' HTML for the settings page: a tick per category now and "Not entered", or a note. */
export function categoryTicksHTML(cats, settings, status) {
    if (!cats.length) {
        const note = status === 'failed' ? 'VirtuSlo data not loaded, retrying' :
            status === 'ready' ? 'No VirtuSlo race on Zwift now' : 'Loading…';
        return `<span class="vs-cat-note">${note}</span>`;
    }
    const on = ticked(settings);
    const tick = (key, label, checked) => `<label class="vs-cat"><input type="checkbox" data-vs-cat="${esc(key)}"` +
        `${checked ? ' checked' : ''}/> ${esc(label)}</label>`;
    return cats.map(c => tick(c.key, c.label, on.includes(c.key))).join('') +
        tick('', 'Not entered', !!settings?.vsCatNone);
}

/** The settings after a tick changed: the key added to or taken from vsCats, others kept; '' is "Not entered". */
export function toggleCategory(settings, key, checked) {
    if (key === '') {
        return {vsCatNone: !!checked};
    }
    const rest = ticked(settings).filter(k => k !== key);
    return {vsCats: checked ? [...rest, key] : rest};
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

/** The cell's HTML: the category tag, "Not entered", or nothing. */
export function categoryHTML(cell) {
    if (!cell) {
        return '';
    }
    if (!cell.entered) {
        return '<span class="vs-none">Not entered</span>';
    }
    const num = cell.number ? `<span class="vs-tag-num">${cell.number}</span>` :
        '<span class="vs-tag-num vs-tag-dot"></span>';
    return `<span class="vs-tag" style="--pen-mark:${cell.mark};--pen-deep:${cell.deep}" ` +
        `title="${esc(cell.label)}">${num}<span class="vs-tag-label">${esc(cell.label)}</span></span>`;
}


/* Loading, with timers. `fetch` and the clock come in from outside so the tests can give their own. */

export class VirtuSloData extends EventTarget {
    constructor({fetchFn = globalThis.fetch.bind(globalThis), now = () => Date.now(), api = API} = {}) {
        super();
        this.fetchFn = fetchFn;
        this.now = now;
        this.api = api;
        this.data = null;          // {events, races, starts} after the first load that works
        this.status = 'idle';      // idle | loading | ready | failed
        this._timer = null;
        this._loading = false;
        this._failed = false;      // the last load failed
        this._loadedAt = null;     // when the last load started
        this._neededAt = null;     // a load asked for by an unknown event or rider
        this._asked = new Map();   // event or rider → when it last asked
        this._stopped = true;
    }

    start() {
        this._stopped = false;
        this._run();
    }

    stop() {
        this._stopped = true;
        clearTimeout(this._timer);
        this._timer = null;
    }

    /** The cell for a rider; asks for a load when the event or the rider isn't known yet. */
    lookup(eventId, zwiftId) {
        if (!this.data || !eventId) {
            return null;
        }
        const cell = lookup(this.data, eventId, zwiftId);
        if (cell == null) {
            this._need(`event ${eventId}`);
        } else if (!cell.entered) {
            this._need(`rider ${zwiftId} in ${eventId}`);
        }
        return cell;
    }

    /** Loads /current-zones once; throws when it fails. */
    async load() {
        const resp = await this.fetchFn(this.api + '/current-zones', {signal: AbortSignal.timeout(TIMEOUT_MS)});
        if (!resp.ok) {
            throw new Error(`/current-zones: ${resp.status}`);
        }
        return buildData(await resp.json());
    }

    async _run() {
        clearTimeout(this._timer);
        this._timer = null;
        if (this._loading) {
            return;
        }
        this._loading = true;
        const started = this.now();
        this._loadedAt = started;
        if (this._neededAt != null && this._neededAt <= started) {
            this._neededAt = null;
        }
        this._set(this.data ? this.status : 'loading');
        try {
            this.data = await this.load();
            this._failed = false;
            this._set('ready');
        } catch (e) {
            console.warn('VirtuSlo data not loaded:', e);
            this._failed = true;
            if (!this.data) {
                this._set('failed');
            }
        } finally {
            this._loading = false;
        }
        this._plan();
    }

    /** When the next load is due, if one is. */
    _next() {
        const now = this.now();
        const due = [];
        if (this._failed) {
            due.push(this._loadedAt + RETRY_MS);
        } else {
            const ahead = (this.data?.starts ?? []).filter(t => t > this._loadedAt);
            if (ahead.length) {
                due.push(this._loadedAt + POLL_MS, ahead[0]);
            }
        }
        if (this._neededAt != null) {
            due.push(this._neededAt);
        }
        return due.length ? Math.max(now, Math.min(...due)) : null;
    }

    _plan() {
        clearTimeout(this._timer);
        this._timer = null;
        if (this._stopped || this._loading) {
            return;
        }
        const at = this._next();
        if (at != null) {
            this._timer = setTimeout(() => this._run(), at - this.now());
        }
    }

    _need(key) {
        const now = this.now();
        if ((this._asked.get(key) ?? -Infinity) > now - ASK_AGAIN_MS) {
            return;
        }
        if (this._asked.size > 1000) {
            for (const [k, t] of this._asked) {
                if (t <= now - ASK_AGAIN_MS) {
                    this._asked.delete(k);
                }
            }
        }
        this._asked.set(key, now);
        const at = Math.max(now, (this._loadedAt ?? -Infinity) + MIN_GAP_MS);
        if (this._neededAt == null || at < this._neededAt) {
            this._neededAt = at;
            this._plan();
        }
    }

    _set(status) {
        this.status = status;
        this.dispatchEvent(new Event('change'));
    }
}


/* The Groups window's ring: our categories in a group, instead of Zwift's pens. */

const round2 = v => Math.round(v * 100) / 100;

/**
 * The slices of a group's ring from riders' cells (what lookup() gives). Only entered riders count,
 * by category; riders without a category are left out, so the ring splits 100 % between our
 * categories. Slices run in category order (Diamond first); from and to are percents, the last
 * to exactly 100. No entered riders: an empty list.
 */
export function ringSlices(cells) {
    const cats = new Map();
    let total = 0;
    for (const cell of cells ?? []) {
        if (!cell?.entered) {
            continue;
        }
        const c = cats.get(cell.id) ?? {id: cell.id, colour: cell.mark, order: cell.order, count: 0};
        c.count++;
        cats.set(cell.id, c);
        total++;
    }
    const sorted = [...cats.values()].sort((a, b) => a.order - b.order);
    const slices = [];
    let seen = 0;
    let from = 0;
    for (const [i, c] of sorted.entries()) {
        seen += c.count;
        const to = i === sorted.length - 1 ? 100 : round2(seen / total * 100);
        slices.push({id: c.id, colour: c.colour, from, to});
        from = to;
    }
    return slices;
}

/** A CSS conic-gradient of the slices, or null when there are none. */
export function ringGradient(slices) {
    if (!slices?.length) {
        return null;
    }
    return `conic-gradient(${slices.map(s => `${s.colour} ${s.from}% ${s.to}%`).join(', ')})`;
}
