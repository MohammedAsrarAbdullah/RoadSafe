const db = require("../config/db");

async function getHotspotsByFrequency(
    limit = 100,
    minAccidents = 10,
    bounds = null
) {
    const query = `
    SELECT
        grid_lat,
        grid_lng,
        center_lat,
        center_lng,
        total_accidents,
        fatal,
        serious,
        slight,
        total_casualties,
        severe_percentage,
        casualties_per_accident
    FROM hotspot_summary
    WHERE total_accidents >= ?
      AND (? IS NULL OR center_lat >= ?)
      AND (? IS NULL OR center_lat <= ?)
      AND (? IS NULL OR center_lng >= ?)
      AND (? IS NULL OR center_lng <= ?)
    ORDER BY total_accidents DESC
    LIMIT ?
`;

    const [rows] = await db.query(query, [
        minAccidents,

        bounds?.minLat ?? null,
        bounds?.minLat ?? null,

        bounds?.maxLat ?? null,
        bounds?.maxLat ?? null,

        bounds?.minLng ?? null,
        bounds?.minLng ?? null,

        bounds?.maxLng ?? null,
        bounds?.maxLng ?? null,

        limit
    ]);

    return rows;
}
async function getHotspotsBySeverity(limit = 100, minAccidents = 50, bounds = null) {
    const query = `
    SELECT
        grid_lat,
        grid_lng,
        center_lat,
        center_lng,
        total_accidents,
        fatal,
        serious,
        slight,
        total_casualties,
        severe_percentage,
        casualties_per_accident
    FROM hotspot_summary
    WHERE total_accidents >= ?
      AND (? IS NULL OR center_lat >= ?)
      AND (? IS NULL OR center_lat <= ?)
      AND (? IS NULL OR center_lng >= ?)
      AND (? IS NULL OR center_lng <= ?)
    ORDER BY severe_percentage DESC, fatal DESC, serious DESC
    LIMIT ?
`;

    const [rows] = await db.query(query, [
        minAccidents,

        bounds?.minLat ?? null,
        bounds?.minLat ?? null,

        bounds?.maxLat ?? null,
        bounds?.maxLat ?? null,

        bounds?.minLng ?? null,
        bounds?.minLng ?? null,

        bounds?.maxLng ?? null,
        bounds?.maxLng ?? null,

        limit
    ]);

    return rows;
}
async function getHotspotsByCasualties(limit = 100, minAccidents = 10, bounds = null) {
    const query = `
    SELECT
        grid_lat,
        grid_lng,
        center_lat,
        center_lng,
        total_accidents,
        fatal,
        serious,
        slight,
        total_casualties,
        severe_percentage,
        casualties_per_accident
    FROM hotspot_summary
    WHERE total_accidents >= ?
      AND (? IS NULL OR center_lat >= ?)
      AND (? IS NULL OR center_lat <= ?)
      AND (? IS NULL OR center_lng >= ?)
      AND (? IS NULL OR center_lng <= ?)
    ORDER BY total_casualties DESC, fatal DESC, serious DESC
    LIMIT ?
`;

    const [rows] = await db.query(query, [
        minAccidents,

        bounds?.minLat ?? null,
        bounds?.minLat ?? null,

        bounds?.maxLat ?? null,
        bounds?.maxLat ?? null,

        bounds?.minLng ?? null,
        bounds?.minLng ?? null,

        bounds?.maxLng ?? null,
        bounds?.maxLng ?? null,

        limit
    ]);
    return rows;
}
module.exports = {
    getHotspotsByFrequency,
    getHotspotsBySeverity,
    getHotspotsByCasualties
};