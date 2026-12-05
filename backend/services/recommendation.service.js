// Evidence-led recommendations derived from accident records in MySQL.
// No local model is loaded or called. The deployed Vercel model remains the
// only prediction model used by RoadSafe AI; these are descriptive risk signals.
const {query, HttpError} = require("../utils/sql");
const investigations = require("./investigation.service");

function target(investigation) {
    if (!investigation.location_type || investigation.location_type === "district")
        return {type: "district", key: investigation.location_key || investigation.district};
    return {type: investigation.location_type, key: investigation.location_key};
}
function list(id) {
    return query(`SELECT * FROM safety_suggestions WHERE investigation_id = ? ORDER BY risk_drop DESC`, [id]);
}

async function buildEvidence(type, key) {
    const where = ["1=1"], params = [];
    if (type === "district") { where.push("district = ?"); params.push(key); }
    else {
        const col = type === "road" ? "road_key" : "junction_key";
        where.push(`accident_index IN (SELECT accident_index FROM accident_risk WHERE ${col} = ?)`); params.push(key);
    }
    const base = where.join(" AND ");
    const [overall] = await query(`SELECT COUNT(*) total, SUM(accident_severity IN ('Fatal','Serious')) severe FROM accidents WHERE ${base}`, params);
    const total = Number(overall?.total || 0), baseline = total ? Number(overall.severe || 0) / total * 100 : 0;
    if (!total) throw new HttpError(404, "No accident records are available for this investigation location.");
    const dimensions = [
        ["weather_conditions", "weather", "Review weather-related warning signs, drainage and visibility controls"],
        ["road_surface_conditions", "surface", "Inspect pavement condition, skid resistance and drainage"],
        ["light_conditions", "lighting", "Review street lighting, reflectors and night-time visibility"],
        ["road_type", "roadtype", "Review road layout, lane markings and speed management"],
        ["junction_control", "junction", "Review junction control, sight lines and turning movements"],
        ["carriageway_hazards", "hazard", "Inspect and remove recurring carriageway hazards"]
    ];
    const suggestions = [];
    for (const [column, scenario, action] of dimensions) {
        const rows = await query(`SELECT COALESCE(${column}, 'Not recorded') value, COUNT(*) total,
            SUM(accident_severity IN ('Fatal','Serious')) severe FROM accidents
            WHERE ${base} GROUP BY value HAVING COUNT(*) >= 5 ORDER BY (SUM(accident_severity IN ('Fatal','Serious')) / COUNT(*)) DESC LIMIT 3`, params);
        for (const row of rows) {
            const share = Number(row.severe || 0) / Number(row.total) * 100;
            const excess = share - baseline;
            if (excess <= 0.01) continue;
            const title = `${action}: ${row.value}`;
            suggestions.push({scenario: `${scenario}:${Buffer.from(String(row.value)).toString("base64url").slice(0, 25)}`,
                title, affected_records: Number(row.total), total_records: total,
                risk_before: Number(share.toFixed(2)), risk_after: Number(baseline.toFixed(2)),
                risk_drop: Number(excess.toFixed(2)), drop_percent: Number(excess.toFixed(2)),
                evidence: `Severe-accident share was ${share.toFixed(1)}% for this recorded condition, compared with ${baseline.toFixed(1)}% across the selected location.`});
        }
    }
    return {profile: {baseline_severe_share: baseline, total_records: total}, calibrated: null,
        not_applicable: [], suggestions: suggestions.sort((a,b)=>b.risk_drop-a.risk_drop).slice(0,10)};
}

async function preview(type, key) { return buildEvidence(type, key); }
async function generate(id, user) {
    const investigation = await investigations.findEditable(id, user);
    const {type, key} = target(investigation);
    const result = await preview(type, key);
    for (const s of result.suggestions) await query(
        `INSERT INTO safety_suggestions (investigation_id, scenario, title, affected_records, total_records,
          risk_before, risk_after, risk_drop, drop_percent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE title=VALUES(title), affected_records=VALUES(affected_records),
          total_records=VALUES(total_records), risk_before=VALUES(risk_before), risk_after=VALUES(risk_after),
          risk_drop=VALUES(risk_drop), drop_percent=VALUES(drop_percent)`,
        [id,s.scenario,s.title,s.affected_records,s.total_records,s.risk_before,s.risk_after,s.risk_drop,s.drop_percent]);
    return {...result, suggestions: await list(id)};
}
async function review(suggestionId, user, decision, officerText) {
    if (!["accepted", "edited", "rejected"].includes(decision)) throw new HttpError(400, "Choose accept, edit or reject.");
    if (decision === "edited" && !officerText) throw new HttpError(400, "Write the edited suggestion.");
    const [row] = await query("SELECT investigation_id FROM safety_suggestions WHERE id = ?", [suggestionId]);
    if (!row) throw new HttpError(404, "Suggestion not found.");
    await investigations.findEditable(row.investigation_id, user);
    await query("UPDATE safety_suggestions SET decision=?, officer_text=?, reviewed_at=NOW() WHERE id=?", [decision,officerText,suggestionId]);
    return {id:suggestionId, decision, officer_text:officerText};
}
module.exports = {preview, generate, review, list, target};
