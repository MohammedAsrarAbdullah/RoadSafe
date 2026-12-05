// Road and junction risk ranking (tables built by the Vercel-backed scoring job)
const {query, selection, cached, HttpError} = require("../utils/sql");
const insights = require("../utils/insights");

const FLAGS = {rising: "rising = 1", hidden: "hidden = 1", unexplained: "unexplained = 1"};

const shape = row => row && ({...row, yearly: JSON.parse(row.yearly || "[]")});

async function list({type = "road", district, flag, priority, search, page = 1, pageSize = 25}) {
    if (!["road", "junction"].includes(type)) throw new HttpError(400, "Type must be road or junction.");
    const where = ["location_type = ?"];
    const params = [type];
    if (district) {where.push("district = ?"); params.push(district);}
    if (FLAGS[flag]) where.push(FLAGS[flag]);
    if (["High", "Medium", "Low"].includes(priority)) {where.push("priority = ?"); params.push(priority);}
    if (search) {where.push("label LIKE ?"); params.push(`%${String(search).slice(0, 80).replace(/[%_\\]/g, "\\$&")}%`);}
    const order = {rising: "rising_slope DESC", hidden: "avg_score DESC", unexplained: "severe_z DESC"}[flag]
        || "risk_score DESC";
    const size = Math.min(Math.max(Number(pageSize) || 25, 1), 100);
    const current = Math.max(Number(page) || 1, 1);
    const clause = where.join(" AND ");
    const [count, rows] = await Promise.all([
        query(`SELECT COUNT(*) AS n FROM location_risk WHERE ${clause}`, params),
        query(`SELECT * FROM location_risk WHERE ${clause} ORDER BY ${order}, id LIMIT ? OFFSET ?`,
            [...params, size, (current - 1) * size])
    ]);
    return {total: count[0].n, page: current, pageSize: size, rows: rows.map(shape)};
}

async function find(type, key) {
    const [row] = await query(
        "SELECT * FROM location_risk WHERE location_type = ? AND location_key = ?", [type, key]);
    return shape(row) || null;
}

async function byId(id) {
    const [row] = await query("SELECT * FROM location_risk WHERE id = ?", [id]);
    if (!row) throw new HttpError(404, "Location not found. Rankings may have been rebuilt.");
    return shape(row);
}

// Timing analytics. Prefer location-specific Vercel-backed risk scores when
// accident_risk contains rows. This project’s current database has zero rows
// there, so fall back to historical accident counts for the location's district.
// The response always identifies which metric is being shown.
function timing(type, key, district) {
    return cached(`timing:${type}:${key}:${district || ""}`, async () => {
        const sel = selection({locationType: type, locationKey: key});
        const [riskCount] = await query(
            `SELECT COUNT(*) AS n FROM ${sel.from} WHERE ${sel.where}`, sel.params
        );

        const weekdayExpression = `CASE
            WHEN a.recorded_day_of_week BETWEEN 1 AND 7
                THEN CASE WHEN a.recorded_day_of_week = 1 THEN 7 ELSE a.recorded_day_of_week - 1 END
            ELSE WEEKDAY(a.accident_date) + 1
        END`;

        let from, where, params, metric;
        if (Number(riskCount.n) > 0) {
            from = sel.from;
            where = sel.where;
            params = sel.params;
            metric = "risk_score";
        } else if (district) {
            from = "accidents a";
            where = "a.district = ?";
            params = [district];
            metric = "accidents";
        } else {
            return {
                hours: [], days: [], months: [], worst: {hours: [], days: [], months: []},
                metric: "accidents",
                summary: "No location-level model predictions or district accident data are available."
            };
        }

        const aggregate = expression => query(
            `SELECT ${expression} AS k,
                    COUNT(*) AS accidents,
                    ${metric === "risk_score" ? "SUM(r.risk_score)" : "COUNT(*)"} AS risk
             FROM ${from}
             WHERE ${where}
             GROUP BY k
             HAVING k IS NOT NULL
             ORDER BY k`,
            params
        );

        const [hours, days, months] = await Promise.all([
            aggregate("a.accident_hour"),
            aggregate(weekdayExpression),
            aggregate("a.accident_month")
        ]);

        const worst = (rows, n) => [...rows].sort((x, y) => Number(y.risk) - Number(x.risk)).slice(0, n);
        const names = {
            hours: worst(hours, 3).map(r => insights.hourLabel(Number(r.k))),
            days: worst(days, 2).map(r => insights.DAYS[Number(r.k) - 1]),
            months: worst(months, 3).map(r => insights.MONTHS[Number(r.k) - 1])
        };

        const summary = hours.length
            ? metric === "risk_score"
                ? `Highest model risk: ${names.hours.join(", ")}; ${names.days.join(" and ")}; ${names.months.join(", ")}.`
                : `Location-level model predictions are not yet stored. Showing historical accident counts for ${district}: busiest times are ${names.hours.join(", ")}; ${names.days.join(" and ")}; ${names.months.join(", ")}.`
            : "No time information is available for this selection.";

        return {hours, days, months, worst: names, metric, summary};
    });
}

async function detail(id) {
    const location = await byId(id);
    const [count] = await query(
        "SELECT COUNT(*) AS n FROM location_risk WHERE location_type = ?", [location.location_type]);
    return {location, rankedLocations: count.n, timing: await timing(location.location_type, location.location_key, location.district)};
}

module.exports = {list, find, byId, detail, timing};
