
const db = require("../config/db");

async function getOverview() {
    const query = `
        SELECT
            COUNT(*) AS total_accidents,

            SUM(accident_severity = 'Fatal')
                AS fatal_accidents,

            SUM(accident_severity = 'Serious')
                AS serious_accidents,

            SUM(accident_severity = 'Slight')
                AS slight_accidents,

            SUM(number_of_casualties)
                AS total_casualties,

            SUM(number_of_vehicles)
                AS total_vehicles,

            ROUND(
                SUM(accident_severity = 'Fatal') * 100.0 / COUNT(*),
                2
            ) AS fatal_percentage

        FROM accidents
    `;

    const [rows] = await db.execute(query);

    return rows[0];
}
async function getSeverityDistribution() {
    const query = `
        SELECT
            accident_severity AS severity,
            COUNT(*) AS total
        FROM accidents
        GROUP BY accident_severity
        ORDER BY FIELD(
            accident_severity,
            'Fatal',
            'Serious',
            'Slight'
        )
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getYearlyTrend() {
    const query = `
        SELECT
            accident_year AS year,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight
        FROM accidents
        GROUP BY accident_year
        ORDER BY accident_year ASC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getMonthlyTrend() {
    const query = `
        SELECT
            accident_month AS month,
            MONTHNAME(accident_date) AS month_name,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight
        FROM accidents
        GROUP BY accident_month, month_name
        ORDER BY accident_month ASC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getHourlyTrend() {
    const query = `
        SELECT
            accident_hour AS hour,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight
        FROM accidents
        WHERE accident_hour IS NOT NULL
        GROUP BY accident_hour
        ORDER BY accident_hour ASC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getDistrictAnalysis() {
    const query = `
        SELECT
            district,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE district IS NOT NULL
          AND district != ''
        GROUP BY district
        ORDER BY total_accidents DESC
        LIMIT 20
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getPoliceForceAnalysis() {
    const query = `
        SELECT
            police_force,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE police_force IS NOT NULL
        GROUP BY police_force
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getRoadTypeAnalysis() {
    const query = `
        SELECT
            road_type,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE road_type IS NOT NULL
        GROUP BY road_type
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getSpeedLimitAnalysis() {
    const query = `
        SELECT
            speed_limit,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE speed_limit IS NOT NULL
        GROUP BY speed_limit
        ORDER BY speed_limit ASC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getUrbanRuralAnalysis() {
    const query = `
        SELECT
            urban_or_rural_area AS urban_rural,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE urban_or_rural_area IS NOT NULL
        GROUP BY urban_or_rural_area
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);
    return rows;
}
async function getJunctionAnalysis() {
    const query = `
        SELECT
            junction_detail,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE junction_detail IS NOT NULL
        GROUP BY junction_detail
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getWeatherAnalysis() {
    const query = `
        SELECT
            weather_conditions,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE weather_conditions IS NOT NULL
        GROUP BY weather_conditions
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getLightConditionsAnalysis() {
    const query = `
        SELECT
            light_conditions,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE light_conditions IS NOT NULL
        GROUP BY light_conditions
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getRoadSurfaceAnalysis() {
    const query = `
        SELECT
            road_surface_conditions,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight,
            SUM(number_of_casualties) AS total_casualties,
            SUM(number_of_vehicles) AS total_vehicles
        FROM accidents
        WHERE road_surface_conditions IS NOT NULL
        GROUP BY road_surface_conditions
        ORDER BY total_accidents DESC
    `;

    const [rows] = await db.execute(query);

    return rows;
}
async function getInvestigationHotspotAnalytics(gridLat, gridLng) {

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
        WHERE grid_lat = ?
          AND grid_lng = ?
        LIMIT 1
    `;

    const [rows] = await db.execute(query, [
        gridLat,
        gridLng
    ]);

    return rows[0] || null;
}
async function getInvestigationAccidentTrend(gridLat, gridLng) {
    const query = `
        SELECT
            accident_year AS year,
            COUNT(*) AS total_accidents,
            SUM(accident_severity = 'Fatal') AS fatal,
            SUM(accident_severity = 'Serious') AS serious,
            SUM(accident_severity = 'Slight') AS slight
        FROM accidents
        WHERE FLOOR(latitude * 100) / 100 = ?
          AND FLOOR(longitude * 100) / 100 = ?
          AND accident_year IS NOT NULL
        GROUP BY accident_year
        ORDER BY accident_year ASC
    `;

    const [rows] = await db.execute(query, [
        gridLat,
        gridLng
    ]);

    return rows;
}
module.exports = {
    getOverview,
    getSeverityDistribution,
    getYearlyTrend,
    getMonthlyTrend,
    getHourlyTrend,
    getDistrictAnalysis,
    getPoliceForceAnalysis,
    getRoadTypeAnalysis,
    getSpeedLimitAnalysis,
    getUrbanRuralAnalysis,
    getJunctionAnalysis,
    getWeatherAnalysis,
    getLightConditionsAnalysis,
    getRoadSurfaceAnalysis,
    getInvestigationHotspotAnalytics,
    getInvestigationAccidentTrend
};
