// EDA dashboard, district map and comparison
const fs = require("fs");
const path = require("path");
const {query, cached, selection, HttpError} = require("../utils/sql");
const insights = require("../utils/insights");

const MIN_RECORDS = 30; // comparisons below this are flagged as unreliable
const BOUNDARY_FILE = path.join(__dirname, "../../data/district_boundaries.geojson");

const SEVERITY_SUMS = `COUNT(*) AS total,
    SUM(a.accident_severity = 'Fatal') AS fatal,
    SUM(a.accident_severity = 'Serious') AS serious,
    SUM(a.accident_severity = 'Slight') AS slight`;

const WEEKDAY = "COALESCE(a.recorded_day_of_week, WEEKDAY(a.accident_date) + 1)";

function grouped(sel, expression, alias, extra = "") {
    return query(
        `SELECT ${expression} AS ${alias}, ${SEVERITY_SUMS} FROM ${sel.from}
         WHERE ${sel.where} ${extra} GROUP BY ${alias} ORDER BY ${alias}`, sel.params);
}

async function conditionRows(sel, column) {
    const rows = await grouped(sel, `COALESCE(a.${column}, 'Not recorded')`, "value");
    return rows.sort((x, y) => y.total - x.total);
}

// Every figure describing one selection (district / year / road / junction)
function selectionStats(filter) {
    return cached(`stats:${JSON.stringify(filter)}`, async () => {
        const sel = selection(filter);
        const trendSel = selection({...filter, year: null}); // trend keeps all years
        const conditionColumns = ["weather_conditions", "light_conditions", "road_surface_conditions", "road_type", "urban_or_rural_area", "speed_limit", "junction_detail", "junction_control", "special_conditions_at_site", "carriageway_hazards"];
        const [cardRows, yearly, monthly, heatmap, ...conditionResults] = await Promise.all([
            query(`SELECT ${SEVERITY_SUMS}, SUM(a.number_of_casualties) AS casualties
                   FROM ${sel.from} WHERE ${sel.where}`, sel.params),
            grouped(trendSel, "a.accident_year", "year", "AND a.accident_year IS NOT NULL"),
            grouped(sel, "a.accident_month", "month", "AND a.accident_month IS NOT NULL"),
            query(`SELECT ${WEEKDAY} AS weekday, a.accident_hour AS hour, COUNT(*) AS total
                   FROM ${sel.from} WHERE ${sel.where} AND a.accident_hour IS NOT NULL
                     AND a.accident_date IS NOT NULL
                   GROUP BY weekday, hour`, sel.params),
            ...conditionColumns.map(column => conditionRows(sel, column))
        ]);
        const cards = Object.fromEntries(
            Object.entries(cardRows[0]).map(([k, v]) => [k, Number(v || 0)]));
        const conditions = Object.fromEntries(conditionColumns.map((column, index) => [column, conditionResults[index]]));
        return {cards, yearly, monthly, heatmap, conditions};
    });
}

function topDistricts(filter = {}) {
    const base = {...filter, district: null};
    return cached(`districts:${JSON.stringify(base)}`, () => {
        const sel = selection(base);
        return query(`SELECT a.district, ${SEVERITY_SUMS} FROM ${sel.from}
             WHERE ${sel.where} AND a.district IS NOT NULL AND a.district <> ''
             GROUP BY a.district ORDER BY total DESC`, sel.params);
    }).then(all => {
        const index = all.findIndex(r => r.district === filter.district);
        return {top: all.slice(0, 10), selected: index >= 0 ? {...all[index], rank:index+1, of:all.length} : null,
            overall: all.reduce((sum, row) => sum + row.total, 0)};
    });
}

async function eda(filter) {
    const [stats, districts] = await Promise.all([
        selectionStats(filter), topDistricts(filter)]);
    return {
        filter, ...stats, districts,
        insights: {
            yearly: insights.yearly(stats.yearly),
            monthly: insights.monthly(stats.monthly),
            districts: insights.districts(districts.top, districts.overall, districts.selected),
            severity: insights.severity(stats.cards),
            heatmap: insights.heatmap(stats.heatmap),
            weather_conditions: insights.conditions(stats.conditions.weather_conditions, "weather"),
            light_conditions: insights.conditions(stats.conditions.light_conditions, "light"),
            road_surface_conditions: insights.conditions(stats.conditions.road_surface_conditions, "road surface"),
            road_type: insights.conditions(stats.conditions.road_type, "road type"),
            urban_or_rural_area: insights.conditions(stats.conditions.urban_or_rural_area, "urban/rural area"),
            speed_limit: insights.conditions(stats.conditions.speed_limit, "speed limit"),
            junction_detail: insights.conditions(stats.conditions.junction_detail, "junction detail"),
            junction_control: insights.conditions(stats.conditions.junction_control, "junction control"),
            special_conditions_at_site: insights.conditions(stats.conditions.special_conditions_at_site, "special site condition"),
            carriageway_hazards: insights.conditions(stats.conditions.carriageway_hazards, "carriageway hazard")
        }
    };
}

function filterOptions() {
    return cached("filters", async () => {
        const fields = {
            district: "district", year: "accident_year", weather_conditions: "weather_conditions",
            road_surface_conditions: "road_surface_conditions", light_conditions: "light_conditions",
            road_type: "road_type", urban_or_rural_area: "urban_or_rural_area", speed_limit: "speed_limit",
            junction_detail: "junction_detail", junction_control: "junction_control",
            special_conditions_at_site: "special_conditions_at_site", carriageway_hazards: "carriageway_hazards"
        };
        const entries = await Promise.all(Object.entries(fields).map(async ([key, column]) => {
            const rows = await query(`SELECT DISTINCT ${column} AS value FROM accidents
                WHERE ${column} IS NOT NULL AND CAST(${column} AS CHAR) <> '' ORDER BY ${column}`);
            return [key, rows.map(row => row.value)];
        }));
        const options = Object.fromEntries(entries);
        // Stable public aliases used by page-level selectors. Keep the column
        // names too because the EDA dashboard binds filters by database field.
        options.districts = options.district || [];
        options.years = options.year || [];
        return options;
    }, 60);
}

/* ---------- Map ---------- */

// Boundary names are older/newer spellings in places; normalise before matching
const normalise = name => String(name || "").toLowerCase()
    .replace(/&/g, "and").replace(/\b(city of|the|county of)\b/g, "")
    .replace(/,.*$/, "").replace(/[^a-z]/g, "");

function loadBoundaries() {
    return cached("boundaries", async () => {
        if (!fs.existsSync(BOUNDARY_FILE) || !fs.statSync(BOUNDARY_FILE).size) {
            throw new HttpError(404, "data/district_boundaries.geojson is missing or empty.");
        }
        return JSON.parse(fs.readFileSync(BOUNDARY_FILE, "utf8"));
    }, 60);
}

async function mapData({year, mode}) {
    const [rows, geo] = await Promise.all([
        cached(`map:${year}`, () => query(
            `SELECT district, SUM(total) AS total, SUM(fatal) AS fatal, SUM(serious) AS serious,
                    SUM(slight) AS slight, SUM(exp_fatal) AS exp_fatal,
                    SUM(exp_serious) AS exp_serious, SUM(exp_slight) AS exp_slight
             FROM district_year_summary ${year ? "WHERE accident_year = ?" : ""}
             GROUP BY district`, year ? [year] : [])),
        loadBoundaries()
    ]);
    const byName = new Map(geo.features.map(f => [normalise(f.properties.name), f.properties.name]));
    const matched = new Set();
    const unmatched = [];
    const data = rows.map(r => {
        const predicted = mode === "predicted";
        const fatal = predicted ? r.exp_fatal : r.fatal;
        const serious = predicted ? r.exp_serious : r.serious;
        const slight = predicted ? r.exp_slight : r.slight;
        const boundary = byName.get(normalise(r.district)) || null;
        if (boundary) matched.add(boundary); else unmatched.push(r.district);
        return {
            district: r.district, boundary, total: r.total, fatal, serious, slight,
            severeShare: r.total ? (100 * (fatal + serious)) / r.total : 0
        };
    });
    return {
        mode, year, data, unmatched: unmatched.sort(),
        boundariesWithoutData: geo.features.length - matched.size
    };
}

async function districtDetail(district) {
    const stats = await selectionStats({district, year: null});
    if (!stats.cards.total) throw new HttpError(404, "No accidents recorded for this district.");
    const predicted = await query(
        `SELECT accident_year AS year, exp_fatal, exp_serious, exp_slight
         FROM district_year_summary WHERE district = ? ORDER BY year`, [district])
        .catch(() => []);
    return {
        district, cards: stats.cards, yearly: stats.yearly, predicted,
        insight: insights.yearly(stats.yearly)
    };
}

/* ---------- Comparison ---------- */

const top = (rows, n = 3) => {
    const total = rows.reduce((s, r) => s + r.total, 0);
    return rows.slice(0, n).map(r => ({value: r.value, total: r.total, share: insights.pct(r.total, total)}));
};

function summarise(stats, label) {
    const hours = Array.from({length: 24}, (_, hour) => ({
        hour, total: stats.heatmap.filter(c => c.hour === hour).reduce((s, c) => s + c.total, 0)
    }));
    const c = stats.cards;
    return {
        label, cards: c,
        share: {
            fatal: insights.pct(c.fatal, c.total), serious: insights.pct(c.serious, c.total),
            slight: insights.pct(c.slight, c.total)
        },
        hours,
        peakHours: [...hours].sort((a, b) => b.total - a.total).slice(0, 3).filter(h => h.total),
        conditions: {weather: stats.conditions.weather_conditions, light: stats.conditions.light_conditions, road: stats.conditions.road_surface_conditions},
        common: {
            weather: top(stats.conditions.weather_conditions), light: top(stats.conditions.light_conditions),
            road: top(stats.conditions.road_surface_conditions)
        }
    };
}

async function compare(a, b) {
    const label = s => `${s.district}${s.year ? ` (${s.year})` : s.yearFrom || s.yearTo ? ` (${s.yearFrom || "start"}–${s.yearTo || "latest"})` : ""}`;
    const [left, right] = (await Promise.all([selectionStats(a), selectionStats(b)]))
        .map((stats, i) => summarise(stats, label([a, b][i])));

    const difference = (x, y) => (x ? (100 * (y - x)) / x : null);
    const differences = ["total", "fatal", "serious", "slight", "casualties"].map(key => ({
        metric: key, a: left.cards[key], b: right.cards[key],
        percent: difference(left.cards[key], right.cards[key])
    }));

    const warnings = [left, right].filter(s => s.cards.total < MIN_RECORDS).map(s =>
        `${s.label} has only ${s.cards.total} records (fewer than ${MIN_RECORDS}). Percentages may be misleading.`);

    const summary = [];
    if (left.cards.total && right.cards.total) {
        const d = differences[0].percent;
        summary.push(`${right.label} has ${Math.abs(d).toFixed(1)}% ${d >= 0 ? "more" : "fewer"} accidents ` +
            `than ${left.label} (${insights.num(right.cards.total)} against ${insights.num(left.cards.total)}).`);
        const severeA = left.share.fatal + left.share.serious;
        const severeB = right.share.fatal + right.share.serious;
        summary.push(`Severe share is ${severeB.toFixed(1)}% against ${severeA.toFixed(1)}% ` +
            `(${severeB >= severeA ? "+" : ""}${(severeB - severeA).toFixed(1)} percentage points).`);
        if (left.peakHours[0] && right.peakHours[0]) {
            const x = left.peakHours[0].hour;
            const y = right.peakHours[0].hour;
            summary.push(x === y
                ? `Both peak at ${insights.hourLabel(x)}.`
                : `${left.label} peaks at ${insights.hourLabel(x)}; ${right.label} at ${insights.hourLabel(y)}.`);
        }
        for (const [key, name] of [["weather", "weather"], ["light", "light"], ["road", "road surface"]]) {
            const x = left.common[key][0];
            const y = right.common[key][0];
            if (x && y && x.value !== y.value) {
                summary.push(`Most common ${name} differs: “${x.value}” against “${y.value}”.`);
            }
        }
    } else {
        summary.push("One side has no records, so no comparison can be made.");
    }
    return {a: left, b: right, differences, warnings, summary};
}

module.exports = {eda, filterOptions, selectionStats, summarise, mapData, loadBoundaries, districtDetail, compare};
