const db = require("../config/db");

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

async function query(sql, params = []) {
    const [rows] = await db.query(sql, params);
    return rows;
}

// Accident data only changes on import/scoring, so heavy aggregates are cached briefly
const cache = new Map();
async function cached(key, load, minutes = 10) {
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.promise;
    const promise = load();
    cache.set(key, {promise, expires: Date.now() + minutes * 60000});
    if (cache.size > 200) cache.delete(cache.keys().next().value);
    promise.catch(() => cache.delete(key));
    return promise;
}

const LOCATION_COLUMNS = {road: "r.road_key", junction: "r.junction_key"};
const FILTER_COLUMNS = {
    weather_conditions: "a.weather_conditions",
    road_surface_conditions: "a.road_surface_conditions",
    light_conditions: "a.light_conditions",
    road_type: "a.road_type",
    urban_or_rural_area: "a.urban_or_rural_area",
    speed_limit: "a.speed_limit",
    junction_detail: "a.junction_detail",
    junction_control: "a.junction_control",
    special_conditions_at_site: "a.special_conditions_at_site",
    carriageway_hazards: "a.carriageway_hazards"
};

// Builds a parameterized accident selection. Only whitelisted column names are interpolated.
function selection(filters = {}) {
    const {district, year, yearFrom, yearTo, locationType, locationKey} = filters;
    const where = ["1 = 1"], params = [];
    let from = "accidents a";
    if (LOCATION_COLUMNS[locationType]) {
        from = "accident_risk r JOIN accidents a ON a.accident_index = r.accident_index";
        where.push(`${LOCATION_COLUMNS[locationType]} = ?`); params.push(locationKey);
    } else if (district) { where.push("a.district = ?"); params.push(district); }
    if (year) { where.push("a.accident_year = ?"); params.push(Number(year)); }
    else {
        if (yearFrom) { where.push("a.accident_year >= ?"); params.push(Number(yearFrom)); }
        if (yearTo) { where.push("a.accident_year <= ?"); params.push(Number(yearTo)); }
    }
    for (const [key, column] of Object.entries(FILTER_COLUMNS)) {
        if (filters[key] !== undefined && filters[key] !== null && filters[key] !== "") {
            where.push(`${column} = ?`); params.push(filters[key]);
        }
    }
    return {from, where: where.join(" AND "), params};
}

module.exports = {HttpError, query, cached, selection};
