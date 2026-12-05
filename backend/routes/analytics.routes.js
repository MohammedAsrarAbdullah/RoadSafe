const express = require("express");
const router = express.Router();

const {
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
} = require("../controllers/analytics.controller");
router.get("/overview", getOverview);
router.get("/severity", getSeverityDistribution);
router.get("/yearly", getYearlyTrend);
router.get("/monthly", getMonthlyTrend);
router.get("/hourly", getHourlyTrend);
router.get("/districts", getDistrictAnalysis);
router.get("/police-forces", getPoliceForceAnalysis);
router.get("/road-types", getRoadTypeAnalysis);
router.get("/speed-limits", getSpeedLimitAnalysis);
router.get("/urban-rural", getUrbanRuralAnalysis);
router.get("/junctions", getJunctionAnalysis);
router.get("/weather", getWeatherAnalysis);
router.get("/light-conditions", getLightConditionsAnalysis);
router.get("/road-surface", getRoadSurfaceAnalysis);
router.get("/investigation/:gridLat/:gridLng", getInvestigationHotspotAnalytics);
router.get("/investigation/:gridLat/:gridLng/trend", getInvestigationAccidentTrend);

module.exports = router;