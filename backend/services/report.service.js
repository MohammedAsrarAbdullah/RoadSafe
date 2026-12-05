// Collects everything a report needs. Submitted and approved reports use the stored snapshot.
const {query} = require("../utils/sql");
const insights = require("../utils/insights");
const investigations = require("./investigation.service");
const dashboard = require("./dashboard.service");
const ranking = require("./ranking.service");
const recommendations = require("./recommendation.service");

async function build(id, user) {
    const investigation = await investigations.find(id, user);
    const {type, key} = recommendations.target(investigation);
    const filter = type === "district"
        ? {district: key, year: null}
        : {locationType: type, locationKey: key, year: null};

    const stats = await dashboard.selectionStats(filter);
    const summary = dashboard.summarise(stats, investigation.location_label || investigation.district);
    const location = type === "district" ? null : await ranking.find(type, key).catch(() => null);
    const timing = await ranking.timing(type, key).catch(() => null);

    // Districts are not ranked themselves, so list their highest-risk roads and junctions
    const topLocations = type === "district"
        ? await query(
            `SELECT location_type, label, accidents, risk_score, priority FROM location_risk
             WHERE district = ? ORDER BY risk_score DESC LIMIT 10`, [key]).catch(() => [])
        : [];

    return {
        generated_at: new Date().toISOString(),
        investigation,
        target: {type, key},
        stats: {
            cards: stats.cards, share: summary.share, yearly: stats.yearly,
            hours: summary.hours, common: summary.common
        },
        insights: {
            trend: insights.yearly(stats.yearly),
            severity: insights.severity(stats.cards),
            time: insights.heatmap(stats.heatmap),
            danger: timing ? timing.summary : null
        },
        location, topLocations,
        suggestions: await recommendations.list(id),
        photos: await investigations.photos(id)
    };
}

async function get(id, user) {
    const investigation = await investigations.find(id, user);
    if (["submitted", "approved"].includes(investigation.status)) {
        const [row] = await query("SELECT report_snapshot FROM investigations WHERE id = ?", [id]);
        if (row.report_snapshot) {
            // Figures stay frozen; status and approval details are current
            return {...JSON.parse(row.report_snapshot), investigation, frozen: true};
        }
    }
    return {...(await build(id, user)), frozen: false};
}

module.exports = {build, get};
