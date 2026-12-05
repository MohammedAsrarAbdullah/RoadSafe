const {HttpError} = require("../utils/sql");

function positiveInt(value, name = "id") {
    const n = Number(value);
    if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Invalid ${name}.`);
    return n;
}

// Optional district / year filters from the query string
function readFilters(source = {}) {
    const filters = {};
    if (typeof source.district === "string" && source.district.trim()) filters.district = source.district.trim().slice(0, 120);
    for (const key of ["year", "yearFrom", "yearTo"]) {
        if (source[key] !== undefined && source[key] !== "") {
            const year = Number(source[key]);
            if (!Number.isInteger(year) || year < 1900 || year > 2100) throw new HttpError(400, `Invalid ${key}.`);
            filters[key] = year;
        }
    }
    if (filters.yearFrom && filters.yearTo && filters.yearFrom > filters.yearTo) throw new HttpError(400, "Start year cannot be after end year.");
    const allowed = ["weather_conditions", "road_surface_conditions", "light_conditions", "road_type", "urban_or_rural_area", "speed_limit", "junction_detail", "junction_control", "special_conditions_at_site", "carriageway_hazards"];
    for (const key of allowed) if (typeof source[key] === "string" && source[key].trim()) filters[key] = source[key].trim().slice(0, 120);
    return filters;
}

function text(value, name, max = 5000) {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") throw new HttpError(400, `${name} must be text.`);
    if (value.length > max) throw new HttpError(400, `${name} is too long (limit ${max} characters).`);
    return value.trim() || null;
}

function date(value, name) {
    if (!value) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
        throw new HttpError(400, `${name} must be a date (YYYY-MM-DD).`);
    }
    return value;
}

module.exports = {positiveInt, readFilters, text, date};
